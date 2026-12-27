import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { readFileSync, readlinkSync } from 'node:fs'

// Scope CPU accounting to the emulator launched by this test and aggregate
// all threads of that QEMU process. Missing accounting must not mask media.
function emulatorCpu() {
  try {
    const root = process.env.BW_LAB_EMULATOR_ROOT
    if (!/^[1-9][0-9]*$/.test(root)) return null
    const pending = [root], matches = []
    for (let i=0; i<pending.length && i<32; i++) {
      const pid = pending[i]
      try {
        if (/\/qemu-system-x86_64(?:-headless)?$/.test(readlinkSync('/proc/'+pid+'/exe'))) {
          matches.push(pid)
          continue
        }
        const children = readFileSync('/proc/'+pid+'/task/'+pid+'/children','utf8')
        pending.push(...(children.match(/[0-9]+/g) || []))
      } catch { /* An ephemeral helper may have exited already. */ }
    }
    if (matches.length !== 1) return null
    const hz = Number(execFileSync('getconf',['CLK_TCK'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}))
    if (!Number.isFinite(hz) || hz<=0) return null
    const sample = () => {
      const stat = readFileSync('/proc/'+matches[0]+'/stat','utf8')
      // Start at field 3 to skip the process name. Fields 14 and 15 count
      // user and system ticks. Field 22 protects against process replacement.
      const fields = stat.slice(stat.lastIndexOf(') ')+2).trim().split(/\s+/)
      return {started:fields[19],ticks:Number(fields[11])+Number(fields[12])}
    }
    const first = sample()
    return () => {
      try {
        const last = sample(), ticks = last.ticks-first.ticks
        if (!first.started || first.started!==last.started || !Number.isFinite(ticks) || ticks<0) return null
        return Math.round(1000*ticks/hz)
      } catch { return null }
    }
  } catch { return null }
}

// Playwright serializes this function into each page. Keep all stats references,
// identifiers and absolute times inside that page. No media is sampled or saved.
async function measure({receive,send,attached}) {
  const pc = window.labPeer()
  const audio = document.querySelector('[data-peer] audio')
  const video = document.querySelector('[data-peer] video')
  if (!pc || !audio || !video) throw Error('Expected one connected player pair')

  const number = Number.isFinite
  const round = x => number(x) ? Math.round(x * 1000) / 1000 : null
  const ratio = (x,y) => number(x) && number(y) && y > 0 ? x / y : null
  const ms = x => number(x) ? round(x * 1000) : null
  const start = performance.now()
  // Sampled histograms, not per-frame traces. No device or stream identifiers.
  const sizes = {settings:{},source:{},sent:{},received:{},element:{},callbacks:{},preview:{}}
  function size(key,width,height,fps) {
    const value = width > 0 && height > 0 ? width+'x'+height+(number(fps) ? '@'+round(fps) : '') : 'unknown'
    sizes[key][value] = (sizes[key][value] ?? 0)+1
  }
  const transitions = {waiting:0,playing:0,stalled:0,pause:0}
  const observer = new AbortController()
  for (const event of Object.keys(transitions)) {
    audio.addEventListener(event, () => { transitions[event]++ }, {signal:observer.signal})
  }

  // Callbacks can be skipped under load. Only an adjacent pair of frame
  // numbers provides an unambiguous interval between consecutive submissions.
  const compositor = {
    supported:receive && typeof video.requestVideoFrameCallback === 'function',
    callbacks:0,submittedDelta:null,skippedCallbacks:null,
    maxCallbackGapMs:null,maxSubmissionGapMs:null,maxAdjacentGapMs:null,
    maxCallbackLagMs:null,firstCallbackMs:null,tailMs:null
  }
  const max = (key,value) => {
    if (number(value)) compositor[key] = round(Math.max(compositor[key] ?? -Infinity,value))
  }
  let handle, last
  function frame(now,m) {
    compositor.callbacks++
    size('callbacks',m.width,m.height)
    if (!last) compositor.firstCallbackMs = round(now-start)
    else {
      max('maxCallbackGapMs',now-last.now)
      const step = m.presentedFrames-last.frames
      const gap = m.presentationTime-last.submitted
      max('maxSubmissionGapMs',gap)
      if (step === 1) max('maxAdjacentGapMs',gap)
      if (number(step) && step >= 0) {
        compositor.submittedDelta = (compositor.submittedDelta ?? 0)+step
        compositor.skippedCallbacks = (compositor.skippedCallbacks ?? 0)+Math.max(0,step-1)
      }
    }
    max('maxCallbackLagMs',now-m.presentationTime)
    last = {now,frames:m.presentedFrames,submitted:m.presentationTime}
    handle = video.requestVideoFrameCallback(frame)
  }
  if (compositor.supported) handle = video.requestVideoFrameCallback(frame)

  async function snapshot() {
    const now = performance.now()
    const clock = audio.currentTime
    const playing = !audio.paused && !audio.muted && audio.readyState >= 2
    const videoSender = pc.getSenders().find(s => s.track?.kind === 'video')
    if (send && videoSender !== window.labSender) throw Error('Camera sender changed')
    const sender = videoSender?.track
    if (pc !== window.directionPeer || pc !== window.labPeer()) throw Error('Peer changed')
    if (!send) {
      if (sender || (window.labCamera && window.labCamera.readyState !== 'ended')) throw Error('Other camera still running')
    } else if (!sender || sender !== window.labCamera || sender.readyState !== 'live' || !sender.enabled) {
      throw Error('Expected active camera')
    }
    const local = send ? document.querySelector('video[aria-label="Prévia local"]') : null
    if (send && (!local || !local.muted || local.srcObject !== (attached ? window.labPreview : null) ||
      window.labPreview?.getVideoTracks()[0] !== sender ||
      (attached && (local.paused || local.readyState < 2 || !local.videoWidth)))) {
      throw Error('Local preview state changed')
    }
    if (send) {
      const {width,height,frameRate} = sender.getSettings()
      size('settings',width,height,frameRate)
      if (attached) size('preview',local.videoWidth,local.videoHeight)
    }
    const previewClock = send && attached ? local.currentTime : null
    const previewFrames = send && attached ? local.getVideoPlaybackQuality?.().totalVideoFrames : null
    const videoReady = !video.hidden && !video.paused && video.readyState >= 2 && video.videoWidth > 0
    if (receive ? !videoReady : !video.hidden) throw Error('Unexpected video display state')
    const report = await pc.getStats()
    const cost = performance.now()-now
    const rows = [...report.values()]
    const inbound = kind => rows.find(r => r.type === 'inbound-rtp' && r.kind === kind)
    const a = inbound('audio'), v = inbound('video')
    if (!a || (receive && !v)) throw Error('Missing inbound audio or video')
    const playoutRows = rows.filter(r => r.type === 'media-playout' && r.kind === 'audio')
    const playout = a.playoutId ? report.get(a.playoutId) :
      playoutRows.length === 1 ? playoutRows[0] : undefined
    const out = rows.find(r => r.type === 'outbound-rtp' && r.kind === 'video')
    const tx = rows.find(r => r.type === 'outbound-rtp' && r.kind === 'audio')
    const camera = report.get(out?.mediaSourceId)
    const microphone = report.get(tx?.mediaSourceId)
    if (send) {
      size('source',camera?.width,camera?.height)
      size('sent',out?.frameWidth,out?.frameHeight)
    }
    if (receive) {
      size('received',v?.frameWidth,v?.frameHeight)
      size('element',video.videoWidth,video.videoHeight)
    }
    return {now,clock,playing,videoReady,cost,a,v,playout,out,camera,microphone,previewFrames,previewClock}
  }

  // Never bridge a stats object replacement or a counter reset. A missing
  // optional member or an empty denominator yields null instead of zero.
  function between(x,y) {
    function counters(key) {
      const a = x[key], b = y[key]
      return field => {
        if (!a || !b || a.id !== b.id || !number(a[field]) || !number(b[field])) return null
        const d = b[field]-a[field]
        return d >= 0 ? d : null
      }
    }
    const a = counters('a'), v = counters('v'), p = counters('playout')
    const out = counters('out'), camera = counters('camera'), microphone = counters('microphone')
    // Late arrivals can decrease the net loss count. Discards are separate.
    const netLoss = x.a.id === y.a.id && number(x.a.packetsLost) && number(y.a.packetsLost)
      ? y.a.packetsLost-x.a.packetsLost : null
    const jitterMs = read => ms(ratio(read('jitterBufferDelay'),read('jitterBufferEmittedCount')))
    const elapsed = y.now-x.now
    const clock = 1000*(y.clock-x.clock)
    const energy = a('totalAudioEnergy'), duration = a('totalSamplesDuration')
    const avgEnergy = ratio(energy,duration)
    const synthesized = p('synthesizedSamplesDuration')
    const concealed = a('concealedSamples'), samples = a('totalSamplesReceived')
    return {
      endMs:round(y.now-start),wallMs:round(elapsed),clockMs:round(clock),
      driftMs:round(clock-elapsed),audioStatsMs:round(a('timestamp')),videoStatsMs:round(v('timestamp')),
      statsCallMs:round(y.cost),playing:y.playing,videoReady:y.videoReady,
      audioPackets:a('packetsReceived'),energy,receivedMs:ms(duration),
      discarded:a('packetsDiscarded'),netLoss,micMs:ms(microphone('totalSamplesDuration')),
      captured:camera('frames'),
      rms:avgEnergy === null ? null : Math.sqrt(avgEnergy),
      samples,concealed,concealedRatio:ratio(concealed,samples),
      concealments:a('concealmentEvents'),inserted:a('insertedSamplesForDeceleration'),
      removed:a('removedSamplesForAcceleration'),audioJitterBufferMs:jitterMs(a),
      playoutMs:ms(p('totalSamplesDuration')),synthesizedMs:ms(synthesized),
      synthesizedEvents:p('synthesizedSamplesEvents'),
      previewMs:number(x.previewClock) && number(y.previewClock) ? ms(y.previewClock-x.previewClock) : null,
      previewFrames:number(x.previewFrames) && y.previewFrames >= x.previewFrames ? y.previewFrames-x.previewFrames : null,
      encoded:out('framesEncoded'),sentFrames:out('framesSent'),encodeMs:ms(out('totalEncodeTime')),
      videoBytes:v('bytesReceived'),videoPackets:v('packetsReceived'),decoded:v('framesDecoded'),dropped:v('framesDropped'),
      freezes:v('freezeCount'),frozenMs:ms(v('totalFreezesDuration')),videoJitterBufferMs:jitterMs(v)
    }
  }

  try {
    const first = await snapshot()
    let prior = first, count = 0, maxCost = first.cost, maxInterval = 0
    let largeDrifts = 0, unchangedClocks = 0
    const worst = [],discardDeltas = [],bursts = []
    do {
      await new Promise(resolve => setTimeout(resolve,400))
      const current = await snapshot()
      const diff = between(prior,current)
      count++
      maxCost = Math.max(maxCost,current.cost)
      maxInterval = Math.max(maxInterval,diff.wallMs)
      if (Math.abs(diff.driftMs) >= 1000) largeDrifts++
      if (diff.clockMs === 0) unchangedClocks++
      discardDeltas.push(diff.discarded)
      if (diff.discarded > 0) {
        const {endMs,wallMs,clockMs,discarded,netLoss,audioPackets,playoutMs,audioJitterBufferMs} = diff
        bursts.push({endMs,wallMs,clockMs,discarded,netLoss,audioPackets,playoutMs,audioJitterBufferMs})
      }
      worst.push(diff)
      worst.sort((a,b) => Math.abs(b.driftMs)-Math.abs(a.driftMs))
      if (worst.length > 2) worst.pop()
      prior = current
    } while (prior.now-first.now < 12000)
    if (last) compositor.tailMs = round(performance.now()-last.now)
    return {
      receive,send,localPreview:send ? attached : null,pageElapsedMs:round(performance.now()-start),
      total:between(first,prior),worst,intervals:count,largeDrifts,unchangedClocks,
      sizes,discardDeltas,bursts,
      resolution:receive ? [video.videoWidth,video.videoHeight] : null,
      maxIntervalMs:maxInterval,maxStatsCallMs:round(maxCost),transitions,compositor
    }
  } finally {
    observer.abort()
    if (handle !== undefined) video.cancelVideoFrameCallback?.(handle)
  }
}

export async function observeContinuity(pages,receiver,attached) {
  assert.equal(pages.length,2)
  assert.equal(receiver,0)
  assert.equal(typeof attached,'boolean')
  // Runner time includes both Playwright transfers. Page time includes the
  // final stats call, whereas total.wallMs spans the two sample instants.
  const readCpu = emulatorCpu()
  const results = await Promise.all(pages.map(async (page,index) => {
    const start = performance.now()
    const result = await page.evaluate(measure,{receive:index === receiver,send:index !== receiver,attached})
    result.runnerElapsedMs = Math.round(1000*(performance.now()-start))/1000
    if (index === 1) result.emulatorCpuMs = readCpu?.() ?? null
    return result
  }))
  for (const [index,result] of results.entries()) {
    console.log('Directional continuity',index === 0 ? 'Chromium' : 'Android',JSON.stringify(result))
  }
  assert.equal(results.filter(r => r.receive).length,1)
  assert.equal(results.filter(r => r.send).length,1)
  for (const {total,compositor,receive} of results) {
    assert.ok(total.wallMs >= 12000 && total.clockMs > 1400 && total.playing)
    assert.ok(total.audioPackets > 0)
    if (total.samples !== null) assert.ok(total.samples > 0)
    if (total.rms !== null) assert.ok(total.rms > 0.001)
    if (receive) {
      assert.ok(total.videoReady && total.videoPackets > 0 && total.videoBytes > 0 && total.decoded > 0)
      if (compositor.supported) assert.ok(compositor.callbacks >= 4)
    } else {
      assert.equal(total.videoReady,false)
      if (attached) assert.ok(total.previewMs > 0)
      else assert.equal(total.previewMs,null)
      if (total.decoded !== null) assert.equal(total.decoded,0)
      if (total.videoBytes !== null) assert.equal(total.videoBytes,0)
    }
  }
  return results
}
