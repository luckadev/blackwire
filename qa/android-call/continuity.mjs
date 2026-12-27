import { strict as assert } from 'node:assert'

// Playwright serializes this function into each page. Keep all stats references,
// identifiers and absolute times inside that page. No media is sampled or saved.
async function measure() {
  const pc = window.labPeer()
  const audio = document.querySelector('[data-peer] audio')
  if (!pc || !audio) throw Error('Expected a connected audio player')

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

  async function snapshot() {
    const now = performance.now()
    const clock = audio.currentTime
    const playing = !audio.paused && !audio.muted && audio.readyState >= 2
    if (pc.getSenders().some(s => s.track?.kind === 'video')) throw Error('Unexpected video sender')
    const report = await pc.getStats()
    const cost = performance.now()-now
    const rows = [...report.values()]
    const inbound = kind => rows.find(r => r.type === 'inbound-rtp' && r.kind === kind)
    const a = inbound('audio'), v = inbound('video')
    if (!a || v?.framesDecoded > 0 || v?.bytesReceived > 0) throw Error('Expected only incoming audio')
    const playoutRows = rows.filter(r => r.type === 'media-playout' && r.kind === 'audio')
    const playout = a.playoutId ? report.get(a.playoutId) :
      playoutRows.length === 1 ? playoutRows[0] : undefined
    return {now,clock,playing,cost,a,playout}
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
    const a = counters('a'), p = counters('playout')
    const jitterMs = read => ms(ratio(read('jitterBufferDelay'),read('jitterBufferEmittedCount')))
    const elapsed = y.now-x.now
    const clock = 1000*(y.clock-x.clock)
    const energy = a('totalAudioEnergy'), duration = a('totalSamplesDuration')
    const avgEnergy = ratio(energy,duration)
    const synthesized = p('synthesizedSamplesDuration')
    const concealed = a('concealedSamples'), samples = a('totalSamplesReceived')
    return {
      endMs:round(y.now-start),wallMs:round(elapsed),clockMs:round(clock),
      driftMs:round(clock-elapsed),audioStatsMs:round(a('timestamp')),
      statsCallMs:round(y.cost),playing:y.playing,
      audioPackets:a('packetsReceived'),energy,receivedMs:ms(duration),
      rms:avgEnergy === null ? null : Math.sqrt(avgEnergy),
      samples,concealed,concealedRatio:ratio(concealed,samples),
      concealments:a('concealmentEvents'),inserted:a('insertedSamplesForDeceleration'),
      removed:a('removedSamplesForAcceleration'),audioJitterBufferMs:jitterMs(a),
      playoutMs:ms(p('totalSamplesDuration')),synthesizedMs:ms(synthesized),
      synthesizedEvents:p('synthesizedSamplesEvents')
    }
  }

  try {
    const first = await snapshot()
    let prior = first, count = 0, maxCost = first.cost, maxInterval = 0
    let largeDrifts = 0, unchangedClocks = 0
    const worst = []
    do {
      await new Promise(resolve => setTimeout(resolve,400))
      const current = await snapshot()
      const diff = between(prior,current)
      count++
      maxCost = Math.max(maxCost,current.cost)
      maxInterval = Math.max(maxInterval,diff.wallMs)
      if (Math.abs(diff.driftMs) >= 1000) largeDrifts++
      if (diff.clockMs === 0) unchangedClocks++
      worst.push(diff)
      worst.sort((a,b) => Math.abs(b.driftMs)-Math.abs(a.driftMs))
      if (worst.length > 2) worst.pop()
      prior = current
    } while (prior.now-first.now < 12000)
    return {
      total:between(first,prior),worst,intervals:count,largeDrifts,unchangedClocks,
      maxIntervalMs:maxInterval,maxStatsCallMs:round(maxCost),transitions
    }
  } finally {
    observer.abort()
  }
}

export async function observeContinuity(pages) {
  assert.equal(pages.length,2)
  const results = await Promise.all(pages.map(page => page.evaluate(measure)))
  for (const [index,result] of results.entries()) {
    console.log('Voice continuity',index === 0 ? 'Chromium' : 'Android',JSON.stringify(result))
  }
  for (const {total} of results) {
    assert.ok(total.wallMs >= 12000 && total.clockMs > 1400 && total.playing)
    assert.ok(total.audioPackets > 0)
    if (total.samples !== null) assert.ok(total.samples > 0)
    if (total.rms !== null) assert.ok(total.rms > 0.001)
  }
  return results
}
