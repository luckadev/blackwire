// In the disposable lab only, feed an Android drawing surface with two
// colors. This path never requests a display or starts MediaProjection.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const env=process.env
assert.equal(env.GITHUB_ACTIONS,'true')
assert.equal(env.RUNNER_ENVIRONMENT,'github-hosted')
assert.equal(env.GITHUB_REPOSITORY,'luckadev/blackwire')
assert.ok(process.cwd().startsWith(env.RUNNER_TEMP+'/bw-lab.'))
assert.ok(readFileSync('apps/android/build.sh','utf8').includes('package+=.medialab.test'))
function patch(name, edits){
  const path='apps/android/'+name+'.java'
  let file=readFileSync(path,'utf8')
  for(const [match,change] of edits){
    assert.equal(file.split(match).length,2)
    file=file.replace(match,change)
  }
  writeFileSync(path,file)
}

patch('ScreenBridge',[
  ['.setNegativeButton("Cancelar"',`
                        .setNeutralButton("Testar cores", (d, which) -> {
                            dialog = null;
                            running = true;
                            stopButton.setVisibility(View.VISIBLE);
                            ProjectionService.pattern(activity, this);
                        })
                        .setNegativeButton("Cancelar"`]
])

patch('ProjectionService',[
  ['    static void stop(Listener listener)',`
    static void pattern(Activity activity, Listener listener) {
        if (!activity.getPackageName().endsWith(".medialab.test") || current != null)
            throw new IllegalStateException();
        Session s = new Session(null, listener, new Rect(0, 0, 358, 640));
        current = s;
        s.testContext = activity;
        s.pump = new FramePump(358, 640, s);
        s.arm();
        for (int i=0; i<=16; i++) s.main.postDelayed(() -> s.paint(0xffff0000), 300L*i);
        // The final change arrives during the previous pacing interval.
        // After this frame the surface produces no further callbacks.
        s.main.postDelayed(() -> s.paint(0xff0000ff), 4830L);
    }

    static void stop(Listener listener)`],
  ['        boolean locked() {',`
        Context testContext;
        void paint(int color) {
            if (current != this) return;
            android.view.Surface output = pump.surface();
            android.graphics.Canvas canvas = output.lockCanvas(null);
            try { canvas.drawColor(color); }
            finally { output.unlockCanvasAndPost(canvas); }
        }

        boolean locked() {
            Context context = service == null ? testContext : service;`],
  ['service.getSystemService(PowerManager.class)','context.getSystemService(PowerManager.class)'],
  ['service.getSystemService(KeyguardManager.class)','context.getSystemService(KeyguardManager.class)']
])
