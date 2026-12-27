package io.github.luckadev.blackwire;
import android.app.Activity;
import android.os.Bundle;
import android.content.pm.PackageManager;

public class MainActivity extends Activity {
    @Override protected void onCreate(Bundle state){
        super.onCreate(state);
        if (!android.os.Build.HARDWARE.startsWith("ranchu") ||
             !getPackageName().endsWith(".avdprobe.test")) { finish(); return; }
        android.widget.TextView label = new android.widget.TextView(this);
        label.setText("Android emulator only. Measure the level of a synthetic input for two seconds.");
        setContentView(label);
        requestPermissions(new String[]{"android.permission.RECORD_AUDIO"}, 10);
    }
    @Override public void onRequestPermissionsResult(int code, String[] names, int[] grants) {
        super.onRequestPermissionsResult(code, names, grants);
        if (code!=10 || grants.length!=1 || grants[0]!=PackageManager.PERMISSION_GRANTED) { finish(); return; }
        new Thread(() -> {
                android.media.AudioManager mgr = getSystemService(android.media.AudioManager.class);
                android.util.Log.i("BWMic", "System mute " + mgr.isMicrophoneMute());
                for (int input : new int[]{1, 7}) {
                    android.media.AudioRecord recorder = null;
                    try {
                        recorder = new android.media.AudioRecord(input, 48000, 16, 2, 96000);
                        recorder.startRecording();
                        long n = 0;
                        double sum = 0;
                        short[] data = new short[960];
                        for (int k=0;k<45;k++) {
                            int count = recorder.read(data, 0, data.length);
                            if (count <= 0) break;
                            for(int i=0;i<count;i++) sum += (double)data[i]*data[i];
                            n += count;
                        }
                        android.util.Log.i("BWMic", "Input "+input+" samples "+n+" rms "+Math.sqrt(sum/Math.max(1,n))/32768);
                    } catch(Exception e) {
                        android.util.Log.i("BWMic", "Probe error "+e.getClass().getSimpleName());
                    } finally { if(recorder!=null) recorder.release(); }
                }

                android.util.Log.i("BWMic","Complete");
                runOnUiThread(() -> finish());
            }).start();
    }
}
