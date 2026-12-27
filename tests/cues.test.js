import test from 'node:test'
import assert from 'node:assert/strict'
import { createCues } from '../apps/web/cues.js'

function fixture() {
  const contexts = [], starts = [], saved = new Map(), listeners = new Map()
  let now = 0
  class AudioContext {
    state = 'running'
    sampleRate = 48000
    destination = {}
    constructor() { contexts.push(this) }
    close() { this.state = 'closed' }
    resume() { this.state = 'running' }
    createBuffer(channels, length, rate) {
      const data = new Float32Array(length)
      return { channels, rate, getChannelData: () => data }
    }
    createBufferSource() {
      return {
        connect(node) { this.node = node },
        start() { starts.push(this) },
        stop() { this.stopped = true },
        disconnect() { this.disconnected = true }
      }
    }
    createGain() {
      return { gain: {}, connect(node) { this.node = node }, disconnect() {} }
    }
  }
  const document = {
    addEventListener(type, fn) { listeners.set(type, fn) },
    removeEventListener(type, fn) { if (listeners.get(type) === fn) listeners.delete(type) },
    createElement(tag) {
      return {
        tag, children: [], ownerDocument: document,
        setAttribute(name, value) { this[name] = value },
        addEventListener(type, fn) { this['on' + type] = fn },
        append(...items) { this.children.push(...items) }
      }
    }
  }
  const host = {
    AudioContext, document, performance: { now: () => now },
    localStorage: { getItem: key => saved.get(key), setItem: (key,value) => saved.set(key,value) }
  }
  const cues = createCues(host)
  cues.account('a')
  const gesture = (type = 'pointerup', isTrusted = true) => listeners.get(type)?.({isTrusted})
  const advance = (ms = 3000) => { now += ms }
  function panel() {
    const root = document.createElement('div')
    cues.settings(root)
    function flatten(el) { return [el,...(el.children || []).flatMap(flatten)] }
    return flatten(root).filter(el => el.tag === 'input')
  }
  return { contexts, starts, host, saved, listeners, cues, gesture, advance, panel }
}

test('eight different bounded mono impulses go only to local output after a gesture', () => {
  const { cues, starts, contexts, gesture, advance } = fixture()
  gesture('pointerup', false)
  assert.equal(cues.play('message'), false)
  assert.equal(contexts.length, 0)
  gesture()
  const fingerprints = new Set()
  for (const name of ['message','invite','voice','video','live','watch','connected','leave']) {
    assert.equal(cues.play(name), true)
    const source = starts.at(-1)
    assert.equal(source.node.node, contexts[0].destination)
    const { buffer } = source
    assert.equal(buffer.channels, 1)
    const data = buffer.getChannelData(0)
    assert.ok(data.length / buffer.rate <= .25)
    assert.equal(Math.abs(data[0]), 0)
    assert.ok(Math.abs(data.at(-1)) < 1e-5)
    const peak = Math.max(...data.map(Math.abs)) * source.node.gain.value
    assert.ok(peak > .01 && peak < .15)
    fingerprints.add(data[240])
    source.onended()
    advance()
  }
  assert.equal(fingerprints.size, 8)
  assert.equal(contexts.length, 1)
  assert.equal(cues.play('constructor'), false)
})

test('suppress bursts, repeats and late playback from suspended contexts', () => {
  const { cues, contexts, gesture, starts, advance } = fixture()
  gesture('keydown')
  assert.equal(cues.play('message'), true)
  assert.equal(cues.play('invite'), false)
  advance(400)
  assert.equal(cues.play('message'), false)
  advance()
  contexts[0].state = 'suspended'
  assert.equal(cues.play('live'), false)
  gesture()
  assert.equal(starts.length, 1)
  assert.equal(cues.play('watch'), true)
  cues.reset()
  assert.equal(starts.at(-1).stopped, true)
  assert.equal(contexts[0].state, 'closed')
  assert.equal(cues.play('leave'), false)
})

test('mute immediately, preserve volume, isolate accounts and ignore old settings', () => {
  const { cues, contexts, gesture, starts, panel, advance, listeners } = fixture()
  gesture()
  const inputs = panel()
  const mute = inputs.find(el => el.type === 'checkbox')
  const volume = inputs.find(el => el.type === 'range')
  volume.value = '15'
  volume.oninput()
  assert.equal(cues.play('voice'), true)
  mute.checked = true
  mute.onchange()
  assert.equal(starts[0].stopped, true)
  advance()
  assert.equal(cues.play('message'), false)
  cues.account('b')
  assert.equal(contexts[0].state, 'closed')
  gesture()
  mute.onchange()
  assert.equal(cues.play('message'), true)
  cues.account('a')
  gesture()
  assert.equal(cues.play('video'), false)
  assert.equal(String(panel().find(el => el.type === 'range').value), '15')
  cues.reset()
  assert.equal(listeners.size, 0)
})

test('no exceptions if Web Audio or persistent storage is unavailable', () => {
  const { host, cues, gesture, panel } = fixture()
  delete host.AudioContext
  Object.defineProperty(host, 'localStorage', { get() { throw Error('disabled') } })
  cues.account('other')
  gesture()
  const mute = panel().find(el => el.type === 'checkbox')
  mute.checked = true
  mute.onchange()
  assert.equal(cues.play('watch'), false)
  cues.reset()
})

test('independent group switches and zero volume also gate playback', () => {
  const { cues, panel, gesture, advance } = fixture()
  gesture('click')
  const [,messages,calls,volume] = panel()
  messages.checked = false
  messages.onchange()
  assert.equal(cues.play('invite'), false)
  assert.equal(cues.play('live'), true)
  advance()
  calls.checked = false
  calls.onchange()
  assert.equal(cues.play('connected'), false)
  messages.checked = true
  messages.onchange()
  assert.equal(cues.play('message'), true)
  advance()
  volume.value = '0'
  volume.oninput()
  assert.equal(cues.play('invite'), false)
})
