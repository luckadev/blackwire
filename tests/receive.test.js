import test from 'node:test'
import assert from 'node:assert/strict'
import { pauseEncoding } from '../apps/web/receive.js'

function fixture() {
  let params = {encodings:[{rid:'low',active:false},{rid:'high',active:true,maxBitrate:480000}]}
  const video = {
    track:Object.freeze({enabled:true}),
    getParameters:() => structuredClone(params),
    setParameters:async next => { params = structuredClone(next) }
  }
  return {senders:{video,audio:Object.freeze({})}}
}

test('duplicate pauses preserve the original encoding mask, limits and source', async () => {
  const peer = fixture()
  const video = peer.senders.video
  const start = video.getParameters()
  const source = video.track
  assert.ok(await pauseEncoding(peer,true))
  assert.ok(await pauseEncoding(peer,true))
  assert.deepEqual(video.getParameters().encodings.map(e=>e.active),[false,false])
  assert.ok(await pauseEncoding(peer,false))
  assert.deepEqual(video.getParameters(),start)
  assert.equal(video.track,source)
  assert.equal(peer.beforePause,null)
})

test('resume cannot enable a different encoding, reorder layers or start capture', async () => {
  const peer = fixture()
  const video = peer.senders.video
  assert.ok(await pauseEncoding(peer,true))
  video.track = null
  const changed = video.getParameters()
  changed.encodings.reverse()
  await video.setParameters(changed)
  assert.equal(await pauseEncoding(peer,false),false)
  assert.deepEqual(video.getParameters(),changed)
  assert.equal(video.track,null)
})

test('unsupported, rejected or ignored encoding changes are never confirmed', async () => {
  for (const video of [undefined,{}, {getParameters:()=>({encodings:[]}),setParameters:async()=>{}}]) {
    assert.equal(await pauseEncoding({senders:{video}},true),false)
  }
  const peer = fixture()
  const video = peer.senders.video
  video.setParameters = async () => { throw Error('unavailable') }
  assert.equal(await pauseEncoding(peer,true),false)
  video.setParameters = async () => {}
  assert.equal(await pauseEncoding(peer,true),false)
})
