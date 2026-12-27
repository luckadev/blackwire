import { strict as assert } from 'node:assert'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { connect } from 'node:net'
import { createInterface } from 'node:readline'
import { once } from 'node:events'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { chromium } from 'playwright'
import { build } from 'esbuild'

const lab = process.env.BW_RENDER_LAB
const binary = join(lab,'receiver','Blackwire.exe')
const events = async () => readFile(join(lab,'receiver','events.txt'),'utf8').catch(() => '')
const snapshot = () => ask('snapshot')
let app, pipe, lines, edge, sender, phase, errors = 0

function step(name) {
  phase = name
  console.log(name)
}

async function ask(op,message) {
  pipe.write(JSON.stringify({op,message})+'\n')
  const response = await lines.next()
  assert.ok(!response.done)
  const result = JSON.parse(response.value)
  assert.ok(!result?.failure)
  return result
}
async function open() {
  const id = randomUUID()
  app = spawn(binary,['--smoke-test'],{stdio:'ignore',env:{
    ...process.env, WEBVIEW2_USER_DATA_FOLDER:join(lab,'profile'),BW_RENDER_PIPE:id
  }})
  for (let i=0;i<140;i++) {
    assert.equal(app.exitCode,null)
    const host = await events()
    if (host.includes('ready') || host.includes('init-') || host.includes('host-')) break
    await wait(250)
  }
  assert.ok((await events()).includes('ready'))
  pipe = connect('\\\\.\\pipe\\bw-render-'+id)
  await once(pipe,'connect')
  lines = createInterface({input:pipe,crlfDelay:Infinity})[Symbol.asyncIterator]()
  assert.equal((await ask('status')).secure,true)
  step('Open independent Edge publisher')
  edge = await chromium.launch({channel:'msedge',headless:true})
  sender = await edge.newPage()
  sender.setDefaultTimeout(12000)
  sender.on('pageerror',() => { errors++ })
  await sender.setContent('<button>Publish</button>')
  const bundled = await build({
    entryPoints:['qa/windows-voice-render/publisher.mjs'], bundle:true, write:false,
    format:'iife',globalName:'videoFixture',target:'chrome100'
  })
  await sender.addScriptTag({content:bundled.outputFiles[0].text})
  await sender.evaluate(() => window.videoFixture.publish())
  await sender.click('button')
  await sender.waitForFunction(() => !!window.publisher)
}

async function measure(source, silence=false) {
  let start
  for (let i=0;i<90;i++) {
    await wait(250)
    const s = await snapshot()
    assert.equal(s.errors + errors,0)
    if (!s.played || s.ready < 2 || s.paused || s.muted || !s.samples || !s.duration || s.source !== source) continue
    if (source!=='none' && (!s.frames || !s.visual)) continue
    assert.ok(s.separate && s.audio === 1 && s.tracks === 1)
    if (!start) start = s
    const duration = s.duration-start.duration
    const diff = {
      playerMs:Math.round(1000*(s.time-start.time)),samples:s.samples-start.samples,
      packets:s.packets-start.packets,bytes:s.bytes-start.bytes,
      rms:Math.sqrt((s.energy-start.energy)/duration),frames:s.frames-start.frames
    }
    if (duration < 2.2 || diff.playerMs < 350 || !(diff.samples>0 && diff.bytes>0 && diff.packets>0)) continue
    if (source!=='none' && !(diff.frames > 0 && s.videoBytes > start.videoBytes)) continue
    console.log('Windows receive',JSON.stringify(diff))
    assert.ok(silence ? diff.rms < 0.0001 : diff.rms > 0.001)
    return
  }
  throw Error('Playback timeout')
}

async function connectMedia(mode) {
  assert.ok(await ask(mode))
  for (let i=0;i<80 && (await ask('status')).mode==='joining';i++) await wait(80)
  assert.equal((await ask('status')).mode,mode)
  const [hello] = await ask('drain')
  assert.equal(hello.type,'hello')
  const session = {mode:mode==='watch'?'live':'voice',source:'none',session:randomUUID(),target:hello.session,exchange:randomUUID()}
  const deliver = message => ask('receive',{...session,...message})
  const description = await sender.evaluate(duplex => window.publisher.offer(duplex),mode==='voice')
  await deliver({type:'description',description,videoControl:mode==='watch',videoRate:mode==='watch',canLimitVideo:mode==='watch'})
  for (let i=0;i<100;i++) {
    const messages = await ask('drain')
    if (messages.length) await sender.evaluate(m => window.publisher.accept(m),messages)
    if (['connected','completed'].includes((await snapshot()).ice)) break
    await wait(180)
  }
  await ask('play')
  return deliver
}

// Relay only the directed preference from the native viewer to the synthetic
// publisher. The production encoding helper runs on the actual Edge sender.
async function toggleViewer(deliver,pause) {
  assert.ok(await ask('receive-video'))
  let request
  for (let i=0;i<24 && !request;i++) {
    await wait(80)
    request = (await ask('drain')).find(m => m.type==='welcome' && m.videoView)
  }
  assert.equal(request?.videoView.pause,pause)
  const ok = await sender.evaluate(value => window.publisher.pause(value),pause)
  assert.equal(ok,true)
  await deliver({type:'welcome',source:'screen',videoReceipt:{...request.videoView,ok}})
}

async function changeCadence(deliver,low) {
  assert.ok(await ask('limit-video'))
  let request
  for(let i=0;i<24&&!request;i++) {
    await wait(80)
    request = (await ask('drain')).find(m => m.type==='welcome' && m.videoRateRequest)
  }
  assert.equal(request?.videoRateRequest.low,low)
  const ok=await sender.evaluate(value=>window.publisher.limit(value),low)
  assert.equal(ok,true)
  await deliver({type:'welcome',source:'screen',videoRateReceipt:{...request.videoRateRequest,ok}})
}

async function rateWindow(stage,low) {
  await wait(1300)
  const before=await snapshot()
  const start=performance.now()
  await measure('screen')
  await wait(1700)
  const after=await snapshot()
  const fps=(after.frames-before.frames)*1000/(performance.now()-start)
  console.log('Receiver rate',JSON.stringify({stage,fps,audioSamples:after.samples-before.samples}))
  assert.ok(after.samePeer&&after.sameTrack&&after.visual&&after.samples>before.samples)
  assert.equal(after.rate,low?'limited':'normal')
  assert.ok(low ? fps>0&&fps<=13 : fps>15)
}

async function viewerPreference(deliver) {
  step('Suspend only the incoming synthetic display in WebView2 and keep voice playing')
  await deliver({type:'hello',source:'screen'})
  await measure('screen')
  await rateWindow('initial',false)
  await changeCadence(deliver,true)
  await rateWindow('limited',true)
  await toggleViewer(deliver,true)
  await wait(1800)
  const start = await snapshot()
  assert.ok(start.videoBytes>0 && start.frames>0)
  await measure('none')
  const stop = await snapshot()
  assert.ok(stop.cleared && stop.samePeer && !stop.paused && !stop.full)
  assert.equal(stop.receive,'paused')
  assert.equal(stop.videoBytes,start.videoBytes)
  assert.equal(stop.frames,start.frames)
  await toggleViewer(deliver,false)
  await measure('screen')
  const resumed = await snapshot()
  assert.ok(resumed.samePeer && resumed.sameTrack && resumed.videoBytes>stop.videoBytes)
  assert.equal(resumed.receive,'active')
  await rateWindow('resumed with cap',true)
  await changeCadence(deliver,false)
  await rateWindow('restored',false)
  console.log('WebView2 receive pause',JSON.stringify({before:start.videoBytes,after:stop.videoBytes,
    resumed:resumed.videoBytes,audioSamples:stop.samples-start.samples,frames:resumed.frames-stop.frames}))
}

async function requireVoice() {
  let first
  for (let i=0;i<70;i++) {
    await wait(150)
    const now = await sender.evaluate(() => window.publisher.received())
    assert.equal(now.videoBytes,0)
    if (i === 20 || i === 55) console.log('Voice diagnostics',JSON.stringify({input:(await snapshot()).screen,output:now}))
    if (!now.samples || !now.seconds || !Number.isFinite(now.energy)) continue
    if (!first && (now.paused || now.ready < 2 || !now.energy)) continue
    first ??= now
    const seconds = now.seconds - first.seconds
    if (seconds < 1) continue
    const samples = now.samples - first.samples
    const rms = Math.sqrt((now.energy-first.energy)/seconds)
    const playerMs = Math.round((now.time - first.time)*1000)
    const bytes = now.bytes - first.bytes
    console.log('Edge received synthetic WebView2 voice',JSON.stringify({samples,playerMs,bytes,rms,level:now.level,videoBytes:now.videoBytes}))
    assert.ok(samples > 0 && playerMs > 350 && bytes > 0 && rms > 0.001 && !now.paused)
    return
  }
  throw Error('No inbound voice')
}

async function denyScreen() {
  step('Join voice with synthetic input after closing the receive-only session')
  assert.equal((await snapshot()).screen.microphones,0)
  await ask('drain')
  await sender.evaluate(() => { delete window.publisher })
  await sender.click('button')
  await sender.waitForFunction(() => !!window.publisher)
  await connectMedia('voice')
  await sender.evaluate(() => window.publisher.listen())
  await requireVoice()
  for (let attempt = 1;attempt <= 2;attempt++) {
    step('Require native screen denial and continued voice ' + attempt)
    assert.ok(await ask('screen'))
    for (let i=0;i<70;i++) {
      if ((await snapshot()).screen.notices === attempt) break
      await wait(100)
    }
    const {screen,mode,errors:localErrors} = await snapshot()
    assert.equal(mode,'voice')
    assert.equal(localErrors + errors,0)
    assert.equal(screen.microphones,1)
    for (const key of ['gestures','requests','denied','notices']) assert.equal(screen[key],attempt)
    assert.ok(screen.informed && screen.ready && !screen.preview && screen.voice==='live' && screen.enabled)
    const log = await events()
    assert.doesNotMatch(log,/permission/)
    assert.equal(log.split('screen-denied').length-1,attempt)
    console.log('Trusted input, native cancellation, NotAllowedError, visible notice and enabled retry',attempt)
    await requireVoice()
  }
  assert.ok(await ask('leave'))
  const end = await snapshot()
  assert.equal(end.mode,'idle')
  assert.equal(end.ice,'closed')
  assert.equal(end.screen.voice,'ended')
  assert.equal(await sender.evaluate(() => window.publisher.close()),'closed')
  assert.doesNotMatch(await events(),/permission/)
  console.log('PASS: Two native screen denials, uninterrupted synthetic voice, no video sent, clean exit.')
}

async function test() {
  assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted')
  assert.equal(process.platform,'win32')
  step('Open disposable WebView2 and independent Edge publisher')
  await open()
  step('Start viewer and offer audio with an empty video transceiver')
  const deliver = await connectMedia('watch')
  step('Require active audio playback before any video frame')
  await measure('none')
  assert.equal((await snapshot()).frames,0)
  step('Mute only the synthetic sender')
  await sender.evaluate(() => window.publisher.mute(true))
  await wait(1600)
  await measure('none',true)
  step('Restore signal without restarting the peer')
  await sender.evaluate(() => window.publisher.mute(false))
  await wait(750)
  await measure('none')
  step('Add and remove a canvas stream while voice continues')
  await sender.evaluate(() => window.publisher.video(true))
  await deliver({type:'hello',source:'camera'})
  await measure('camera')
  step('Show the remote canvas full screen in WebView2')
  assert.ok(await ask('fullscreen'))
  for (let i=0;i<40 && !(await snapshot()).full;i++) await wait(100)
  assert.equal((await snapshot()).full,true)
  step('Stop the sender and require an empty remote player with ongoing voice')
  await sender.evaluate(() => window.publisher.video(false))
  await deliver({type:'hello',source:'none'})
  await measure('none')
  const stopped = await snapshot()
  console.log('WebView2 after video stop: full screen, clear, sound playing',stopped.full,stopped.cleared,!stopped.paused)
  assert.ok(stopped.cleared && !stopped.full && !stopped.paused)
  step('Resume video on the original receiver')
  await sender.evaluate(() => window.publisher.video(true))
  await deliver({type:'hello',source:'camera'})
  await measure('camera')
  assert.ok((await snapshot()).sameTrack)
  await viewerPreference(deliver)
  await sender.evaluate(() => window.publisher.video(false))
  await deliver({type:'hello',source:'none'})
  await measure('none')
  assert.ok((await snapshot()).cleared)
  step('Check native playback, receiver mute control and shutdown')
  assert.ok((await events()).includes('playing'))
  assert.ok(await ask('deafen'))
  assert.equal((await snapshot()).muted,true)
  assert.ok(await ask('deafen'))
  assert.equal((await snapshot()).muted,false)
  assert.ok(await ask('leave'))
  assert.equal((await ask('status')).mode,'idle')
  assert.equal((await snapshot()).ice,'closed')
  assert.equal((await snapshot()).tracks,undefined)
  assert.equal(await sender.evaluate(() => window.publisher.close()),'closed')
  assert.equal(errors,0)
  assert.doesNotMatch(await events(),/permission|screen/)
  console.log('PASS: Native WebView2 signaled playback. No sensor prompts. Both peers closed.')
  await denyScreen()
}

const deadline = setTimeout(() => {
  console.error('Windows test timed out at',phase)
  app?.kill()
  process.exit(1)
},150000)
try {
  await test()
} catch (err) {
  console.error('Failed phase',phase,'type',err.name,'page errors',errors,'locations',err.stack?.match(/run\.mjs:\d+/g))
  console.error('Native events',(await events()).trim().split('\n').slice(0,12))
  if (lines && !pipe.destroyed) console.error('Receiver',await snapshot().catch(() => null))
  if (sender) console.error('Publisher',await sender.evaluate(() => window.publisher?.state()).catch(() => null))
  process.exitCode = 1
} finally {
  await edge?.close().catch(() => {})
  pipe?.destroy()
  app?.kill()
  clearTimeout(deadline)
}
