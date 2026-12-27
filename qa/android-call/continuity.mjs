import { strict as assert } from 'node:assert'

// Playwright serializes this function into each page. Keep all stats references,
// identifiers and absolute times inside that page. No media is sampled or saved.
async function measure(receive) {
  const pc = window.labPeer()
  const audio = document.querySelector('[data-peer] audio')
  const video = document.querySelector('[data-peer] video')
  if (!pc || !audio || !video) throw Error('Expected one connected player pair')

  const number = Number.isFinite
  const round = x => number(x) ? Math.round(x * 1000) / 1000 : null
  const ratio = (x,y) => number(x) && number(y) && y > 0 ? x / y : null
  const ms = x => number(x) ? round(x * 1000) : null
  const start = performance.now()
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
    const sender = pc.getSenders().find(s => s.track?.kind === 'video')?.track
    if (pc !== window.directionPeer || pc !== window.labPeer()) throw Error('Peer changed')
    if (receive) {
      if (sender || (window.labCamera && window.labCamera.readyState !== 'ended')) throw Error('Other camera still running')
    } else if (!sender || sender !== window.labCamera || sender.readyState !== 'live' || !sender.enabled) {
      throw Error('Expected active camera')
    }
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
    // Associate each source with its sender. Never emit report IDs or SDP.
    function outbound(kind) {
      const tracks = rows.filter(r => r.type === 'outbound-rtp' && r.kind === kind)
      return tracks.length === 1 ? tracks[0] : undefined
    }
    const tx = outbound('audio'), encoder = receive ? undefined : outbound('video')
    const microphone = report.get(tx?.mediaSourceId)
    const camera = report.get(encoder?.mediaSourceId)
    return {now,clock,playing,videoReady,cost,a,v,playout,tx,encoder,microphone,camera}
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
    const tx = counters('tx'), encoder = counters('encoder')
    const microphone = counters('microphone'), camera = counters('camera')
    const emitted = a('jitterBufferEmittedCount')
    const played = p('totalSamplesDuration')
    // Unlike monotonic packet counters, packetsLost may decrease on late arrival.
    const netLoss = x.a.id === y.a.id && number(x.a.packetsLost) && number(y.a.packetsLost)
      ? y.a.packetsLost-x.a.packetsLost : null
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
      emitted,netLoss,discarded:a('packetsDiscarded'),
      targetMs:ms(ratio(a('jitterBufferTargetDelay'),emitted)),
      minimumMs:ms(ratio(a('jitterBufferMinimumDelay'),emitted)),
      playoutMs:ms(played),synthesizedMs:ms(synthesized),
      clockMinusPlayoutMs:number(played) ? round(clock-1000*played) : null,
      playoutDelayMs:ms(ratio(p('totalPlayoutDelay'),p('totalSamplesCount'))),
      playoutStatsMs:round(p('timestamp')),
      microphoneMs:ms(microphone('totalSamplesDuration')),sentAudio:tx('packetsSent'),
      captured:camera('frames'),encoded:encoder('framesEncoded'),
      encodePerFrameMs:ms(ratio(encoder('totalEncodeTime'),encoder('framesEncoded'))),
      synthesizedEvents:p('synthesizedSamplesEvents'),
      videoBytes:v('bytesReceived'),videoPackets:v('packetsReceived'),decoded:v('framesDecoded'),dropped:v('framesDropped'),
      freezes:v('freezeCount'),frozenMs:ms(v('totalFreezesDuration')),videoJitterBufferMs:jitterMs(v)
    }
  }

  try {
    const first = await snapshot()
    let prior = first, count = 0, maxCost = first.cost, maxInterval = 0
    let largeDrifts = 0, unchangedClocks = 0
    const worst = [], sequence = []
    do {
      await new Promise(resolve => setTimeout(resolve,400))
      const current = await snapshot()
      const diff = between(prior,current)
      count++
      maxCost = Math.max(maxCost,current.cost)
      maxInterval = Math.max(maxInterval,diff.wallMs)
      if (Math.abs(diff.driftMs) >= 1000) largeDrifts++
      if (diff.clockMs === 0) unchangedClocks++
      sequence.push(diff)
      worst.push(diff)
      worst.sort((a,b) => Math.abs(b.driftMs)-Math.abs(a.driftMs))
      if (worst.length > 2) worst.pop()
      prior = current
    } while (prior.now-first.now < 12000)
    if (last) compositor.tailMs = round(performance.now()-last.now)
    // Keep two neighbors on either side of the largest drift. Include the
    // largest discard burst if it occurred outside that short interval.
    const peak = sequence.indexOf(worst[0])
    const burst = sequence.reduce((best,d) => (d.discarded ?? 0) > (best?.discarded ?? 0) ? d : best, null)
    const vicinity = sequence.filter((d,i) => Math.abs(i-peak) <= 2 || d === burst)
    return {
      vicinity,receive,total:between(first,prior),worst,intervals:count,largeDrifts,unchangedClocks,
      resolution:receive ? [video.videoWidth,video.videoHeight] : null,
      maxIntervalMs:maxInterval,maxStatsCallMs:round(maxCost),transitions,compositor
    }
  } finally {
    observer.abort()
    if (handle !== undefined) video.cancelVideoFrameCallback?.(handle)
  }
}

export async function observeContinuity(pages,receiver) {
  assert.equal(pages.length,2)
  const results = await Promise.all(pages.map((page,index) => page.evaluate(measure,index === receiver)))
  for (const [index,result] of results.entries()) {
    const {vicinity,...summary} = result
    for (const interval of vicinity) {
      console.log('Playout interval',index === 0 ? 'Chromium' : 'Android',JSON.stringify(interval))
    }
    console.log('Directional continuity',index === 0 ? 'Chromium' : 'Android',JSON.stringify(summary))
  }
  assert.equal(results.filter(r => r.receive).length,1)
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
      if (total.decoded !== null) assert.equal(total.decoded,0)
      if (total.videoBytes !== null) assert.equal(total.videoBytes,0)
    }
  }
  return results
}
