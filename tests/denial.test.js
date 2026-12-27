import test from 'node:test'
import assert from 'node:assert/strict'
import {emptyVideo} from '../qa/android-call/denial.mjs'

// Counters from one Android WebView to Chromium during a voice-only call.
// The 279 bytes were reported exclusively under headerBytes{Sent,Received}.
const observed = {bytes:0, headers:279, packets:1, processed:0, frames:0, keyframes:0, retransmitted:0}

test('a negotiated video path may be idle or carry only RTP headers and padding', () => {
  assert.ok(emptyVideo({...observed, headers:0, packets:0}))
  assert.ok(emptyVideo(observed))
  assert.ok(emptyVideo({...observed, retransmitted:undefined}))
})

test('one payload byte or one frame fails even with zero reported packets', () => {
  for (const counter of ['bytes','processed','frames','keyframes','retransmitted']) {
    assert.equal(emptyVideo({...observed,[counter]:1}), false)
    assert.equal(emptyVideo({...observed,headers:0,packets:0,[counter]:1}), false)
  }
})

test('missing and inconsistent video counters do not prove a clear path', () => {
  for (const counter of ['bytes','processed','frames','keyframes','packets','headers']) {
    for (const bad of [undefined, null, -1, NaN, 0.5]) {
      assert.equal(emptyVideo({...observed,[counter]:bad}), false)
    }
  }
  assert.equal(emptyVideo({...observed,headers:11}), false)
  assert.equal(emptyVideo({...observed,packets:0}), false)
  assert.equal(emptyVideo({...observed,headers:12,packets:2}), false)
})
