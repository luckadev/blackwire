import { pendingShare } from './capture-stop.mjs'
import {beforeCapture,cameraQuality,displayQuality} from './quality.mjs'
import { strict as assert } from 'node:assert'
import {checkMeter, checkSwitch} from './devices.mjs'
import { checkCameras, guardViewer, failCamera } from './cameras.mjs'
import { setTimeout as delay } from 'node:timers/promises'

// Two authenticated Playwright pages, alone in the same room. Page a may present.
// A disposable CI browser supplies synthetic camera, microphone and display inputs.
// These checks require real browser RTP counters. They do not verify human perception.
const root = '.bw-media'
const peer = root + ' [data-peer]'
const timeout = 52000

function control(page, name) {
  return page.locator(root + ' [data-action="' + name + '"]')
}

async function enter(page, mode) {
  await page.locator(root + ' [data-join="' + mode + '"]').click({ timeout: 12000 })
  await page.locator(root + '[data-mode="' + mode + '"]').waitFor({ timeout: 15000 })
}

async function leave(page) {
  if (page.isClosed()) return
  const exit = control(page, 'leave')
  if (await exit.count()) await exit.click({ timeout: 5000 })
  await page.locator(root + '[data-mode="idle"]').waitFor({ timeout: 5000 })
}

async function progress(page, source, previous = 0) {
  const result = await page.waitForFunction(({ peer, source, previous }) => {
    const endpoint = document.querySelector(peer)
    if (endpoint?.dataset.state !== 'connected') return false
    const video = endpoint.querySelector('video')
    const data = endpoint.querySelector('output')?.dataset
    const player = endpoint.querySelector('audio')
    if (!video || video.dataset.source !== source || !data || !player || player.paused) return false
    if (!video.muted || video.srcObject?.getAudioTracks().length) return false
    if (source !== 'none' && (video.paused || video.readyState < 2)) return false
    const audio = Number(data.audioBytes)
    const samples = Number(data.samples)
    const frames = Number(data.frames)
    const videoBytes = Number(data.videoBytes)
    const sent = Number(data.sent)
    if (!(audio > 0 && samples > 0)) return false
    if (source !== 'none' && !(videoBytes > 0 && frames > previous && video.videoWidth > 0)) return false
    return { audio, samples, frames, videoBytes, sent }
  }, { peer, source, previous }, { timeout, polling: 250 })
  try {
    return await result.jsonValue()
  } finally {
    await result.dispose()
  }
}

// The preference and its receipt cross the authenticated signaling service.
// Check actual counters independently of the label and the detached player.
async function checkCadence(page, mode, limited) {
  const state=limited?'limited':'normal'
  await page.locator(peer+' [data-rate='+state+']').waitFor({timeout:12000})
  await delay(1400)
  const read=()=>page.evaluate(async()=>({time:performance.now(),...await window.videoCounters()}))
  const start=await read()
  const rms=await level(page,3.7)
  const end=await read()
  const fps=1000*(end.frames-start.frames)/(end.time-start.time)
  console.log('Receiver rate',JSON.stringify({mode,state,fps,rms,bytes:end.bytes-start.bytes}))
  assert.ok(rms>0.001 && end.bytes>start.bytes)
  assert.ok(limited ? fps>0 && fps<=13 : fps>15)
  const counter=await progress(page,'camera')
  if (mode==='watch') assert.equal(counter.sent,0)
}

async function checkReceivePause(page, mode) {
  const toggle = control(page,'receive-video')
  const pane = page.locator(peer)
  const counters = () => page.evaluate(() => window.videoCounters())
  const rate = control(page,'limit-video')
  await rate.click()
  await checkCadence(page,mode,true)
  await toggle.click()
  await pane.locator('[data-receive=paused]').waitFor({timeout:12000})
  assert.ok(await pane.locator('video').evaluate(v => v.hidden && v.paused && !v.srcObject))
  await level(page,1.4)
  const before = await counters()
  assert.ok(before?.bytes > 0 && before.frames > 0)
  const voice = await level(page,2)
  assert.ok(voice > 0.001)
  const after = await counters()
  assert.deepEqual(after,before)
  await toggle.click()
  await pane.locator('[data-receive=active]').waitFor({timeout:12000})
  const resumed = await progress(page,'camera',before.frames)
  assert.ok(resumed.videoBytes > before.bytes)
  if (mode === 'watch') assert.equal(resumed.sent,0)
  await playback([page],['camera'])
  await checkCadence(page,mode,true)
  await rate.click()
  await checkCadence(page,mode,false)
  console.log('Authenticated receive pause',JSON.stringify({mode,before,after,voice,resumed}))
}

// RTP can arrive while the media element never reaches playing. Observe the
// actual remote player, not the local preview or only the WebRTC receiver.
async function observePlayer(page) {
  await page.evaluate(() => {
    const started = new WeakSet()
    document.addEventListener('playing', event => {
      if (event.target.matches?.('#media [data-peer] audio')) started.add(event.target)
    }, true)
    window.remotePlayer = () => {
      const pane = document.querySelector('#media [data-peer]')
      const v = pane?.querySelector('audio')
      if (!v?.srcObject) return null
      return {
        source:pane.querySelector('video').dataset.source, ready:v.readyState, paused:v.paused, muted:v.muted,
        playing:started.has(v), time:v.currentTime,
        samples:Number(pane.querySelector('output')?.dataset.samples || 0),
        tracks:v.srcObject.getTracks().map(t => [t.kind,t.muted,t.readyState])
      }
    }
  })
}

async function playback(pages, sources) {
  const read = () => Promise.all(pages.map(p => p.evaluate(() => window.remotePlayer())))
  const first = await read()
  assert.ok(first.every(p => p?.samples > 0))
  const deadline = performance.now() + 12000
  let now
  do {
    await delay(200)
    now = await read()
    if (now.every((p,i) => p?.source === sources[i] && p.ready >= 2 && !p.paused && !p.muted &&
        p.playing && p.tracks.length === 1 && p.tracks[0][0] === 'audio' && p.time > first[i].time+0.35 && p.samples > first[i].samples)) {
      console.log('Remote playback advancing',JSON.stringify(now))
      return
    }
  } while (performance.now() < deadline)
  console.log('Remote playback stalled',JSON.stringify({first,now}))
  assert.fail('Inbound RTP did not result in active remote playback on both clients')
}

// An OS or browser can pause a previously playing stream without a rejected
// play() promise. Use the native player, never simulate its counters or events.
async function pauseAndResume(page,source) {
  const player=page.locator(peer+' audio')
  const resume=control(page,'play')
  assert.equal(await resume.isVisible(),false)
  const name=await page.locator(peer+' strong').first().textContent()
  const video=page.locator(peer+' video')
  if(source==='camera')await video.evaluate(v=>v.pause())
  const before=await player.evaluate(audio=>{
    window.pausedRemoteStream=audio.srcObject
    audio.pause()
    return window.remotePlayer().samples
  })
  await page.waitForFunction(samples=>window.remotePlayer()?.samples>samples,before,{timeout:8000})
  assert.ok(await player.evaluate(v=>v.paused))
  assert.ok(await resume.isVisible(),'Received RTP with a paused player, but the participant has no control to resume')
  await press(page,'deafen',true)
  const action=source==='camera'?'Ativar reprodução':'Retomar áudio'
  assert.equal(await resume.getAttribute('aria-label'),action+' de '+name)
  await resume.focus()
  await resume.press('Enter')
  await page.waitForFunction(()=>!window.remotePlayer()?.paused,null,{timeout:5000})
  assert.ok(await player.evaluate(v=>v.muted&&v.srcObject===window.pausedRemoteStream))
  await resume.waitFor({state:'hidden',timeout:5000})
  const volume=page.locator(peer+' input[type=range]')
  assert.ok(await volume.evaluate(el=>el===document.activeElement))
  if(source==='camera'){
    assert.ok(await video.evaluate(v=>!v.paused&&v.muted))
    await video.evaluate(v=>v.pause())
    await resume.waitFor({state:'visible',timeout:4000})
    assert.equal(await resume.getAttribute('aria-label'),'Retomar vídeo de '+name)
    await resume.click()
    await resume.waitFor({state:'hidden',timeout:5000})
    assert.ok(await video.evaluate(v=>!v.paused&&v.muted))
    assert.ok(await player.evaluate(v=>!v.paused&&v.muted))
    console.log('Keyboard recovery, focus, paused video and independent audio verified')
  }
  await press(page,'deafen',false)
  await playback([page],[source])
  assert.ok(await player.evaluate(v=>v.srcObject===window.pausedRemoteStream))
  console.log('Manual playback recovery kept the active stream and honored deafen for',source)
}

async function press(page, action, expected) {
  const button = control(page, action)
  await button.click()
  assert.equal(await button.getAttribute('aria-pressed'), String(expected))
}

// https://www.w3.org/TR/webrtc-stats/#dom-rtcinboundrtpstreamstats-totalaudioenergy
// Integrate over received sample time. A stalled stream must never count as mute.
async function level(page, seconds = 2.2) {
  // Await stats explicitly. The predicate of waitForFunction can return a truthy
  // pending Promise before that promise resolves to a useful measurement.
  const snapshot = () => page.evaluate(() => window.inboundAudio())
  const start = await snapshot()
  assert.ok(start, 'Missing remote audio energy or duration')
  const deadline = performance.now() + 12000
  do {
    await delay(150)
    const end = await snapshot()
    if (!end) continue
    const energy = end.energy - start.energy
    const duration = end.duration - start.duration
    assert.ok(Number.isFinite(energy) && energy >= 0 && duration >= 0,
      'Invalid or reset inbound counter ' + JSON.stringify({start,end}))
    if (duration >= seconds) return Math.sqrt(energy / duration)
  } while (performance.now() < deadline)
  throw new Error('No progress in inbound sample time')
}

// Keep signaling online throughout a prolonged loss of the selected media path.
// The app must replace the failed pair by itself. No calls to leave/join,
// RTCPeerConnection.close, restartIce, SDP setters or application test hooks.
async function longInterruption(pages, configure) {
  const probe = () => Promise.all(pages.map(p => p.evaluate(() => window.iceProbe())))
  const audio = () => Promise.all(pages.map(p => p.evaluate(() => window.inboundAudio(true))))
  const initial = await probe()
  const generation = initial.map(r => r.history.length)
  const connected = r => r.active.length === 1 && r.active[0].connection === 'connected' &&
    ['connected','completed'].includes(r.active[0].ice)
  const negotiated = (r, i) => r.history.length > generation[i] && r.active.length === 1 &&
    r.active[0].signaling === 'stable' && ['offer','answer'].includes(r.active[0].local) &&
    ['offer','answer'].includes(r.active[0].remote) && r.active[0].local !== r.active[0].remote
  assert.ok(initial.every(connected), 'No established pair before extended loss')
  const [publisher,viewer] = pages
  const limit = control(viewer,'limit-video')
  await limit.click()
  const limited = viewer.locator(peer+'[data-state=connected] [data-rate=limited]')
  await limited.waitFor({timeout:12000})
  const pause = control(viewer,'receive-video')
  const confirmed = viewer.locator(peer+'[data-state=connected] [data-receive=paused]')
  await pause.click()
  await confirmed.waitFor({timeout:12000})
  // Keep the two local mixes distinct across real ICE replacement.
  const volume = p => p.locator(peer+' input[type=range]')
  await volume(pages[0]).press('Home')
  await volume(pages[1]).press('Home')
  for (let i=0;i<5;i++) await volume(pages[1]).press('ArrowRight')
  const start = performance.now()
  const elapsed = () => Math.round(performance.now() - start)
  let interruptedAt, negotiatedAt
  try {
    await configure(100)
    await delay(1400)
    const stopped = await audio()
    await delay(4000)
    const stalled = await audio()
    for (const [i,s] of stopped.entries()) {
      assert.ok(s?.bytes > 0 && s?.packets > 0, 'Missing initial RTP')
      assert.equal(stalled[i]?.bytes, s.bytes, 'Extended loss did not stop payload')
      assert.equal(stalled[i]?.packets, s.packets, 'Extended loss did not stop packets')
    }
    while (elapsed() < 65000) {
      const observed = await probe()
      const old = observed.map((r,i) => r.history[generation[i]-1])
      if (!interruptedAt && old.every(trace => trace.ice.some(state => ['disconnected','failed'].includes(state)))) {
        interruptedAt = elapsed()
        console.log('Both original ICE paths interrupted, ms and states', interruptedAt, old.map(t => t.ice))
      }
      if (observed.every(negotiated)) {
        negotiatedAt = elapsed()
        const roles = observed.map(r => r.active[0].local).sort()
        assert.deepEqual(roles, ['answer','offer'])
        console.log('Automatic replacement negotiated during loss, ms and roles', negotiatedAt, roles)
        break
      }
      await delay(250)
    }
    for (const p of pages) assert.equal(await p.locator('#network').getAttribute('data-ok'), 'true')
    if (!interruptedAt || !negotiatedAt) console.log('Extended loss diagnostics', JSON.stringify(await probe()))
    assert.ok(interruptedAt, 'Original ICE transports did not disconnect')
    assert.ok(negotiatedAt, 'No new offer and answer during prolonged interruption')
  } finally {
    await configure(0)
  }
  const restoredAt = elapsed()
  // Check the first counters on the new transport, not a later delta. The
  // reverse direction must already have recovered without another click.
  await Promise.all([progress(publisher,'camera'),confirmed.waitFor({timeout}),limited.waitFor({timeout})])
  const readyWithPauseMs = elapsed() - restoredAt
  assert.ok(await viewer.locator(peer+' video').evaluate(v=>v.hidden && v.paused && !v.srcObject))
  assert.ok(await level(viewer,1.4)>0.001)
  const output = await publisher.evaluate(()=>window.videoOutput())
  assert.ok(output && output.bytes===0 && output.frames===0)
  console.log('Replacement encoder paused during authenticated recovery',JSON.stringify({readyWithPauseMs,output}))
  await pause.click()
  await viewer.locator(peer+' [data-receive=active]').waitFor({timeout:12000})
  const first = await Promise.all(pages.map(p => progress(p, 'camera')))
  const receiveMs = elapsed() - restoredAt
  await checkCadence(viewer,'recovered',true)
  await limit.click()
  await viewer.locator(peer+' [data-rate=normal]').waitFor({timeout:12000})
  const beforeMix = await audio()
  await delay(1300)
  const afterMix = await audio()
  for (const [i,p] of pages.entries()) {
    const expected = [0,0.25][i]
    assert.equal(Number(await volume(p).inputValue()),expected)
    assert.equal(await p.locator(peer+' audio').evaluate(el=>el.volume),expected)
    const packets = afterMix[i].packets - beforeMix[i].packets
    const energy = afterMix[i].energy - beforeMix[i].energy
    const duration = afterMix[i].duration - beforeMix[i].duration
    console.log('After peer replacement and before raising volume',{expected,packets,energy,duration})
    assert.ok(packets>0)
    await volume(p).press('End')
    assert.equal(await p.locator(peer+' audio').evaluate(el=>el.volume),1)
  }
  // Require positive audio energy at both receivers after the listener restores volume.
  const levels = await Promise.all(pages.map(p => level(p)))
  const last = await Promise.all(pages.map((p,i) => progress(p, 'camera', first[i].frames)))
  const restored = await probe()
  assert.ok(restored.every(connected) && restored.every(negotiated))
  for (const [i,r] of restored.entries()) {
    assert.ok(r.history.at(-1).ice.includes('checking'), 'No ICE checks on replacement pair')
    assert.ok(levels[i] > 0.0001, 'Expected non-silent sound after raising volume on receiver '+i)
    assert.ok(last[i].samples > first[i].samples && last[i].audio > first[i].audio)
    assert.ok(last[i].videoBytes > first[i].videoBytes && last[i].frames > first[i].frames)
  }
  console.log('Extended loss recovery on both receivers', JSON.stringify({
    lossMs: restoredAt, readyWithPauseMs, receiveMs, levels,
    paths: restored.map((r,i) => ({
      replacements: r.history.length - generation[i], ice: r.history.at(-1).ice,
      frames: last[i].frames - first[i].frames, samples: last[i].samples - first[i].samples
    }))
  }))
  return last
}

// Apply Chromium's WebRTC packet-loss emulation only inside the two CI browsers.
// Prove a reception stall independently of the command's return status.
async function networkLab(pages) {
  const sessions = await Promise.all(pages.map(p => p.context().newCDPSession(p)))
  await Promise.all(sessions.map(s => s.send('Network.enable')))
  const configure = loss => Promise.all(sessions.map(s => s.send('Network.emulateNetworkConditionsByRule', {
    offline:false, matchedNetworkConditions:[{
      urlPattern:'', latency:0, downloadThroughput:-1, uploadThroughput:-1, packetLoss:loss
    }]
  })))
  await configure(0)
  const stats = () => Promise.all(pages.map(p => p.evaluate(() => window.inboundAudio())))
  return async (prolonged = false) => {
    if (prolonged) {
      try {
        return await longInterruption(pages, configure)
      } finally {
        await Promise.all(sessions.map(s => s.detach()))
      }
    }
    const before = await stats()
    let stop, end
    try {
      await configure(100)
      await delay(1200)
      stop = await stats()
      await delay(2500)
      end = await stats()
      console.log('RTP loss experiment, snapshots at both receivers', {before, stop, end})
      for (const [i,p] of pages.entries()) {
        assert.equal(await p.locator('#network').getAttribute('data-ok'), 'true')
        assert.ok(stop[i]?.packets > 0 && stop[i]?.bytes > 0)
        assert.equal(end[i]?.packets, stop[i].packets, 'RTP packets did not stop')
        assert.equal(end[i]?.bytes, stop[i].bytes, 'RTP payload did not stop')
      }
    } finally {
      await configure(0)
    }
    const started = performance.now()
    const ms = await Promise.all(pages.map(async (p,i) => {
      while (performance.now() - started < 12000) {
        const now = await p.evaluate(() => window.inboundAudio())
        if (now && now.bytes > end[i].bytes && now.packets > end[i].packets) return Math.round(performance.now() - started)
        await delay(80)
      }
      throw new Error('RTP did not resume')
    }))
    const rms = await Promise.all(pages.map(p => level(p)))
    assert.ok(rms.every(n => n > 0.0001))
    console.log('New RTP after clearing loss, first observed ms and non-silent RMS', {ms,rms})
    await Promise.all(sessions.map(s => s.detach()))
  }
}

export async function verifyMedia({ a, b }) {
  try {
    await checkMeter(a)
    assert.equal(await a.locator('#media [data-quality=camera]').count(),1,
      'Missing pre-call quality choice before opening the camera')
    await beforeCapture(a)
    await Promise.all([a,b].map(observePlayer))
    const interrupt = await networkLab([a,b])
    const started = performance.now()
    const mode=a.locator('#media [data-voice=mode]')
    await mode.selectOption('muted')
    await enter(a, 'voice')
    await enter(b, 'voice')
    const voice = await Promise.all([progress(a, 'none'), progress(b, 'none')])
    assert.ok(voice.every(r => r.sent > 0 && r.frames === 0))
    console.log('Voice RTP in both directions, synthetic input', voice,
      'elapsed ms including startup and stats interval', Math.round(performance.now() - started))

    const entry=await b.evaluate(()=>window.inboundAudio())
    assert.ok(entry?.duration>0 && Math.sqrt(entry.energy/entry.duration)<0.001)
    assert.equal(await control(a,'mic').getAttribute('aria-pressed'),'true')
    await press(a,'mic',false)
    console.log('Muted voice entry through room signaling, first cumulative receiver counters',entry)
    await playback([a,b],['none','none'])
    // Chromium exposes both optional measures. Wait for two observations from
    // the same inbound audio stream, without requesting any extra media.
    for (const page of [a,b]) {
      await page.locator(peer+' output').filter({
        hasText:/Amostras de voz substituídas [<0-9,]+% · Buffer de voz [0-9]+ ms/
      }).waitFor({timeout:12000})
      if (await page.evaluate(async()=>Number.isSafeInteger((await window.inboundAudio())?.discards))) {
        await page.locator(peer+' output').filter({
          hasText:/[0-9]+ pacotes? de voz descartados? no intervalo/
        }).waitFor({timeout:12000})
        console.log('Audio receiver reported interval packet discards separately from loss')
      }
    }
    console.log('Both peers displayed interval voice metrics during audio-only playback')
    await pauseAndResume(b,'none')
    const baseline = await Promise.all([level(a), level(b)])
    assert.ok(baseline.every(n => n > 0.0001), 'Synthetic input must have measurable remote energy on both sides')
    await interrupt()
    await press(a, 'mic', true)
    await checkSwitch(a)
    // Allow queued packets and the decoder tail to clear before sampling.
    await level(b, 0.8)
    const muted = await level(b)
    await press(a, 'mic', false)
    const restored = await level(b)
    console.log('Synthetic audio RMS at receivers, remote mute and unmute', {baseline, muted, restored})
    assert.ok(muted < Math.min(baseline[1], restored) * 0.05, 'Audio must be attenuated by at least 95% on mute')
    assert.ok(restored > 0.0001, 'Expected non-silent audio after unmute')

    // The browser offline switch interrupts the app network, not necessarily UDP.
    // Verify signaling UI recovery plus new, non-silent audio after that window.
    await b.context().setOffline(true)
    try {
      await b.locator('#network[data-ok=false]').waitFor({timeout: 8000})
    } finally {
      await b.context().setOffline(false)
    }
    await b.locator('#network[data-ok=true]').waitFor({timeout: 22000})
    assert.ok((await level(a)) > 0.0001)
    console.log('Audio active after application offline/online transition')

    await press(b, 'deafen', true)
    assert.ok(await b.locator(peer + ' audio').evaluate(el => el.muted))
    await press(b, 'deafen', false)
    assert.equal(await b.locator(peer + ' audio').evaluate(el => el.muted), false)
    await press(a, 'ptt', true)
    await control(a, 'hold').focus()
    await a.keyboard.down('Space')
    try {
      assert.equal(await control(a, 'hold').textContent(), 'Microfone aberto')
    } finally {
      await a.keyboard.up('Space')
    }
    assert.equal(await control(a, 'hold').textContent(), 'Segure para falar')
    await press(a, 'ptt', false)

    // Exercise track replacement inside an established voice session.
    await control(a, 'camera').click()
    const upgraded = await progress(b, 'camera')
    console.log('Voice upgraded to camera, remote decode', upgraded)
    await playback([a,b],['none','camera'])
    await cameraQuality(a,b,{progress,level,press})
    await checkCameras(a,b,{progress,level,press})
    await progress(b, 'none')
    await playback([a,b],['none','none'])
    await leave(b)
    await a.locator(peer).waitFor({ state: 'detached', timeout: 12000 })
    await leave(a)

    // Reverse the order of entry. Both sides must receive audio and video.
    const interruptVideo = await networkLab([a,b])
    assert.equal(await mode.inputValue(),'muted')
    await mode.selectOption('ptt')
    await a.locator('#media [data-voice=key]').selectOption('F9')
    await enter(b, 'video')
    await enter(a, 'video')
    const cams = await Promise.all([progress(a, 'camera'), progress(b, 'camera')])
    console.log('Bidirectional video RTP, synthetic cameras', cams)

    const quiet=await b.evaluate(()=>window.inboundAudio())
    assert.ok(quiet?.duration>0 && Math.sqrt(quiet.energy/quiet.duration)<baseline[1]*0.05)
    await a.bringToFront()
    await control(a,'mic').focus()
    await a.keyboard.down('F9')
    try { assert.ok(await level(b)>baseline[1]*0.1) }
    finally { await a.keyboard.up('F9') }
    await level(b,0.8)
    assert.ok(await level(b)<baseline[1]*0.05)
    await press(a,'ptt',false)
    console.log('Video joined with PTT. Remote energy rose on F9 and fell after keyup')
    await checkReceivePause(b,'video')
    await interruptVideo(true)
    await a.bringToFront()
    const resumedVideo = await pendingShare(a,b,{progress,level})
    await a.bringToFront()
    await control(a, 'screen').click()
    await a.locator(root + ' strong[data-source="screen"]').waitFor({ timeout: 15000 })
    const first = await progress(b, 'screen', resumedVideo.frames)
    const next = await progress(b, 'screen', first.frames)
    assert.ok(next.videoBytes > first.videoBytes)
    console.log('Display capture fixture, decoded frames after source change', next.frames - first.frames)
    await displayQuality(a,b,next,{progress,level})
    assert.equal(await a.locator(root + ' .bw-peer:not([data-peer]) video').evaluate(el => el.srcObject === null), true)
    await Promise.all([leave(a), leave(b)])

    await mode.selectOption('')
    // Give the 165 ms departure sound its own playback window before the viewer joins.
    await delay(275)
    await guardViewer(b)
    await enter(b, 'watch')
    assert.equal(await b.locator('[data-quality]').count(),0)
    assert.equal(await control(b,'preview').count(),0)
    assert.equal(await control(b, 'mic').count(), 0)
    assert.equal(await control(b, 'test-mic').count(), 0)
    assert.equal(await b.locator('#media select[data-device=audioinput]').count(),0)
    assert.equal(await control(b, 'camera').count(), 0)
    assert.equal(await b.locator('#media [data-device=videoinput]').count(), 0)
    assert.equal(await control(b, 'flip-camera').count(), 0)
    await enter(a, 'live')
    const live = await progress(b, 'camera')
    assert.equal(live.sent, 0, 'Viewer must never publish RTP')
    await a.waitForFunction(peer => {
      const data = document.querySelector(peer + ' output')?.dataset
      return !!data && Number(data.sent) > 0 && Number(data.bytes) === 0
    }, peer, { timeout, polling: 250 })
    console.log('Presenter to viewer, one-way RTP', live)
    await playback([b],['camera'])
    await pauseAndResume(b,'camera')
    await checkReceivePause(b,'watch')
    await failCamera(a,b)
    await b.locator(peer).waitFor({ state: 'detached', timeout: 12000 })
  } finally {
    await Promise.all([leave(a), leave(b)])
  }
}
