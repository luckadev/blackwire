import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { createMedia } from '../apps/web/media.js'

// Controller-only fixtures. No media devices, peer connections, network or real users.
// Browser RTP checks run independently in tests/media.mjs.
function fixture(t) {
  const element = () => ({
    classList: { add() {} }, dataset: {}, append() {}, replaceChildren() {},
    addEventListener() {}, setAttribute() {}
  })
  const browser = { isSecureContext: true, addEventListener() {}, RTCPeerConnection: class {
    constructor() { throw new Error('Resume must not create a peer on its own') }
  } }
  const events = []
  const previousWindow = globalThis.window
  const previousDocument = globalThis.document
  globalThis.window = browser
  globalThis.document = { createElement: element }
  const root = element()
  const client = createMedia({
    root, userId: 'local', label: () => '', notify: () => {},
    async send(to, payload) {
      events.push(payload)
      if (payload.resumed && root.denied) throw Object.assign(new Error('Denied'), { code: '42501' })
    }
  })
  t.after(async () => {
    await client.destroy()
    globalThis.window = previousWindow
    globalThis.document = previousDocument
  })
  return { client, root, events }
}

test('resume never joins implicitly, shares an in-flight hello and cannot revive an ended call', async t => {
  const { client, events, root } = fixture(t)
  assert.equal(await client.resume(), false)
  await client.join('watch')
  assert.deepEqual(await Promise.all([client.resume(), client.resume()]), [true, true])
  assert.equal(events.length, 2)
  assert.equal(events[1].session, events[0].session)
  assert.equal(events[1].resumed, true)
  assert.equal(events[1].source, 'none')
  await client.leave()
  assert.equal(await client.resume(), false)
  assert.equal(root.dataset.mode, 'idle')
  assert.deepEqual(events.map(e => e.type), ['hello', 'hello', 'bye'])
})

test('a suspended client cannot refresh a lease at the expiry boundary', async t => {
  const { client, root, events } = fixture(t)
  let now = 1000
  t.mock.method(Date, 'now', () => now)
  await client.join('watch')
  now += 90000
  assert.equal(await client.resume(), false)
  assert.equal(root.dataset.mode, 'idle')
  assert.deepEqual(events.map(e => e.type), ['hello', 'bye'])
})

test('a membership denial closes the session on first refusal', async t => {
  const { client, root, events } = fixture(t)
  await client.join('watch')
  root.denied = true
  assert.equal(await client.resume(), false)
  assert.equal(root.dataset.mode, 'idle')
  assert.equal(await client.resume(), false)
  assert.deepEqual(events.map(e => e.type), ['hello', 'hello', 'bye'])
})
