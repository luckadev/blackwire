import assert from 'node:assert/strict'

// Each local signal has a distinct, intentionally fixed duration in ms.
const durations = { message:95, invite:185, voice:155, video:115, live:220, watch:175, connected:80, leave:165 }

export async function observeCues(page) {
  await page.addInitScript(expected => {
    if (window !== window.top || window.__bwCues) return
    const measurements = []
    window.__bwCues = measurements
    // Preserve native playback. Track only connections, never microphone or RTP samples.
    const edges = new WeakMap()
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function(...args) {
      const result = Reflect.apply(connect, this, args)
      if (this instanceof AudioBufferSourceNode || this instanceof GainNode) {
        edges.set(this, edges.has(this) ? null : args[0])
      }
      return result
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function(...args) {
      const result = Reflect.apply(start, this, args)
      const gain = edges.get(this)
      const buffer = this.buffer
      if (!(gain instanceof GainNode) || !buffer || buffer.numberOfChannels !== 1) return result
      const ms = Math.round(buffer.duration * 1000)
      if (!expected.includes(ms)) return result
      // Only the app's short synthesized buffers. Keep scalar measurements only.
      const pcm = buffer.getChannelData(0)
      let peak = 0, energy = 0
      for (let i = 0; i < pcm.length; i++) {
        peak = Math.max(peak, Math.abs(pcm[i]))
        energy += pcm[i] ** 2
      }
      const sample = {
        ms, peak, rms: Math.sqrt(energy / pcm.length),
        gain: gain.gain.value, local: edges.get(gain) === this.context.destination,
        state: this.context.state, ended: false
      }
      measurements.push(sample)
      this.addEventListener('ended', () => { sample.ended = true }, { once: true })
      return result
    }
  }, Object.values(durations))
}

export async function assertCue(page, event) {
  assert.ok(Object.hasOwn(durations, event), 'Unknown sound event ' + event)
  const ms = durations[event]
  // addInitScript reinstalls the probe after reload. Consume each event once.
  const handle = await page.waitForFunction(duration => {
    const records = window.__bwCues
    const index = records?.findIndex(item => item.ms === duration && item.ended)
    return index >= 0 && records.splice(index, 1)[0]
  }, ms, { timeout: 6000, polling: 40 }).catch(async cause => {
    const observed = await page.evaluate(() => window.__bwCues?.map(item => item.ms) ?? [])
    throw new Error('Missing ' + event + ' cue (' + ms + ' ms), observed ms [' + observed + ']', { cause })
  })
  const result = await handle.jsonValue()
  await handle.dispose()
  assert.equal(result.ms, ms, event)
  assert.equal(result.state, 'running', event)
  assert.equal(result.local, true, event)
  assert.ok(result.gain > 0 && result.gain <= .301, event + ' destination gain')
  assert.ok(result.peak <= 1 && result.peak * result.gain > .001, event + ' peak')
  assert.ok(result.rms * result.gain > .0001, event + ' energy')
  console.log('Local Web Audio verified', event, result.ms, 'ms')
}
