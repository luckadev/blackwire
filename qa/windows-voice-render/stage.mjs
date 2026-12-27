import { strict as assert } from 'node:assert'
import { appendFile, copyFile, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { build } from 'esbuild'

assert.equal(process.platform, 'win32')
assert.equal(process.env.RUNNER_ENVIRONMENT, 'github-hosted')
assert.equal(process.env.GITHUB_REPOSITORY, 'luckadev/blackwire')
const lab = await mkdtemp(join(process.env.RUNNER_TEMP, 'bw-receiver-'))
const desktop = join(lab, 'apps', 'desktop')
const dist = join(lab, 'dist')
await mkdir(desktop, {recursive:true})
await mkdir(dist)
await copyFile('apps/desktop/Blackwire.csproj', join(desktop, 'Blackwire.csproj'))

// Observe only booleans in a copy of the host. Leave its permission policy unchanged.
const host = await readFile('apps/desktop/Program.cs','utf8')
const observer = `
            var state = Path.Combine(AppContext.BaseDirectory, "events.txt");
            core.IsDocumentPlayingAudioChanged += (_, _) =>
                File.AppendAllText(state, core.IsDocumentPlayingAudio && !core.IsMuted ? "playing\\n" : "quiet\\n");
            core.PermissionRequested += (_, _) => File.AppendAllText(state, "permission\\n");
            core.ScreenCaptureStarting += (_, _) => File.AppendAllText(state, "screen\\n");`
const anchor = 'var core = view.CoreWebView2;'
assert.equal(host.split(anchor).length,2)
await writeFile(join(desktop, 'Program.cs'),host.replace(anchor,anchor+observer))

// No backend, account, STUN service or public distribution bundle in this test.
const source = await readFile('apps/web/media.js','utf8')
const stun = "[{ urls: 'stun:stun.cloudflare.com:3478' }]"
assert.equal(source.split(stun).length,2)
await build({
  entryPoints:['qa/windows-voice-render/receiver.js'],
  outfile:join(dist,'receiver.js'), bundle:true, target:'chrome100',
  plugins:[{name:'local-only',setup(b) {
    b.onLoad({filter:/[\\/]apps[\\/]web[\\/]media\.js$/},() => ({
      contents:source.replace(stun,'[]'),loader:'js'
    }))
  }}]
})
const bundle = await readFile(join(dist,'receiver.js'),'utf8')
assert.ok(bundle.includes('iceServers: []') && !/stun:|turn:|supabase\.co/.test(bundle))
await writeFile(join(dist,'index.html'),`<!doctype html><html lang="pt-BR">
<meta charset="utf-8"><meta http-equiv="Content-Security-Policy"
content="default-src 'none'; script-src 'self'; media-src 'self' blob:">
<title>Teste local de recepção</title><main id="media"></main><script src="receiver.js"></script></html>`)
await appendFile(process.env.GITHUB_ENV,'BW_RENDER_LAB='+lab+'\n')
