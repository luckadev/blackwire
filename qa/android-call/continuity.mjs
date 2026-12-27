import { strict as assert } from 'node:assert'

// Playwright serializes this function into each page. Keep all stats references,
// identifiers and absolute times inside that page. No media is sampled or saved.
async function measure() {
  const pc = window.labPeer()
  const audio = document.querySelector('[data-peer] audio')
  const video = document.querySelector('[data-peer] video')
  if (!pc || !audio || !video) throw Error('Expected one connected player pair')

  const number = Number.isFinite
  const round = x => number(x) ? Math.round(x * 1000) / 1000 : null
  const ratio = (x,y) => number(x) && number(y) && y > 0 ? x / y : null
  const ms = x => number(x) ? round(x * 1000) : null
  const start = performance.now()
  // Keep only sizes and frequencies. No raw settings or frame data leave the page.
  const dimensions = {capture:{},received:{},element:{},presented:{}}
  function addSize(key,width,height) {
    if (!number(width) || !number(height) || width<=0 || height<=0) return
    const size = width+'x'+height
    dimensions[key][size]=(dimensions[key][size] || 0)+1
  }
  const sender = pc.getSenders().find(s=>s.track?.kind==='video')
  const {frameRate} = sender?.track?.getSettings?.() || {}
  const transitions = {waiting:0,playing:0,stalled:0,pause:0}
  const observer = new AbortController()
  for (const event of Object.keys(transitions)) {
    audio.addEventListener(event, () => { transitions[event]++ }, {signal:observer.signal})
  }

  // Callbacks can be skipped under load. Only an adjacent pair of frame
  // numbers provides an unambiguous interval between consecutive submissions.
  const compositor = {
    supported:typeof video.requestVideoFrameCallback === 'function',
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
    addSize('presented',m.width,m.height)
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
    const videoReady = !video.paused && video.readyState >= 2 && video.videoWidth > 0
    const report = await pc.getStats()
    const cost = performance.now()-now
    const rows = [...report.values()]
    const inbound = kind => rows.find(r => r.type === 'inbound-rtp' && r.kind === kind)
    const a = inbound('audio'), v = inbound('video')
    if (!a || !v) throw Error('Missing inbound audio or video')
    const settings = sender?.track?.getSettings?.() || {}
    addSize('capture',settings.width,settings.height)
    addSize('received',v.frameWidth,v.frameHeight)
    addSize('element',video.videoWidth,video.videoHeight)
    const playoutRows = rows.filter(r => r.type === 'media-playout' && r.kind === 'audio')
    const playout = a.playoutId ? report.get(a.playoutId) :
      playoutRows.length === 1 ? playoutRows[0] : undefined
    return {now,clock,playing,videoReady,cost,a,v,playout}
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
      rms:avgEnergy === null ? null : Math.sqrt(avgEnergy),
      samples,concealed,concealedRatio:ratio(concealed,samples),
      concealments:a('concealmentEvents'),inserted:a('insertedSamplesForDeceleration'),
      removed:a('removedSamplesForAcceleration'),audioJitterBufferMs:jitterMs(a),
      playoutMs:ms(p('totalSamplesDuration')),synthesizedMs:ms(synthesized),
      synthesizedEvents:p('synthesizedSamplesEvents'),
      videoPackets:v('packetsReceived'),videoBytes:v('bytesReceived'),framesReceived:v('framesReceived'),decoded:v('framesDecoded'),dropped:v('framesDropped'),
      freezes:v('freezeCount'),frozenMs:ms(v('totalFreezesDuration')),videoJitterBufferMs:jitterMs(v)
    }
  }

  try {
    const first = await snapshot()
    let prior = first, count = 0, maxCost = first.cost, maxInterval = 0
    const worst = []
    do {
      await new Promise(resolve => setTimeout(resolve,400))
      const current = await snapshot()
      const diff = between(prior,current)
      count++
      maxCost = Math.max(maxCost,current.cost)
      maxInterval = Math.max(maxInterval,diff.wallMs)
      worst.push(diff)
      worst.sort((a,b) => Math.abs(b.driftMs)-Math.abs(a.driftMs))
      if (worst.length > 2) worst.pop()
      prior = current
    } while (prior.now-first.now < 12000)
    if (last) compositor.tailMs = round(performance.now()-last.now)
    return {
      total:between(first,prior),dimensions,captureFps:round(frameRate),worst,intervals:count,
      maxIntervalMs:maxInterval,maxStatsCallMs:round(maxCost),transitions,compositor
    }
  } finally {
    observer.abort()
    if (handle !== undefined) video.cancelVideoFrameCallback?.(handle)
  }
}

export async function observeContinuity(pages) {
  assert.equal(pages.length,2)
  const results = await Promise.all(pages.map(page => page.evaluate(measure)))
  for (const [index,result] of results.entries()) {
    console.log('Post-switch continuity',index === 0 ? 'Chromium' : 'Android',JSON.stringify(result))
  }
  for (const {total,compositor,dimensions} of results) {
    assert.ok(Object.keys(dimensions.element).length>0)
    assert.ok(total.wallMs >= 12000 && total.clockMs > 1400 && total.playing && total.videoReady)
    assert.ok(total.audioPackets > 0 && total.videoPackets > 0)
    if (total.samples !== null) assert.ok(total.samples > 0)
    if (total.rms !== null) assert.ok(total.rms > 0.001)
    if (total.decoded !== null) assert.ok(total.decoded > 0)
    if (compositor.supported) assert.ok(compositor.callbacks >= 4)
  }
  return results
}
