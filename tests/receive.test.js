import test from 'node:test'
import assert from 'node:assert/strict'
import { limitRate } from '../apps/web/rate.js'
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

test('a rate preference preserves inactive layers, lower ceilings, scale, bitrate and the original absence of a ceiling',async()=>{
  const peer=fixture()
  const sender=peer.senders.video
  const layers=sender.getParameters()
  layers.encodings[0].maxFramerate=5
  layers.encodings[1].scaleResolutionDownBy=1.5
  layers.encodings.push({rid:'third',active:true,maxFramerate:24})
  await sender.setParameters(layers)
  const original=sender.getParameters()
  assert.ok(await limitRate(peer,true))
  assert.ok(await limitRate(peer,true))
  assert.deepEqual(sender.getParameters().encodings.map(e=>e.maxFramerate),[5,12,12])
  assert.deepEqual(sender.getParameters().encodings.map(e=>e.active),[false,true,true])
  assert.ok(await pauseEncoding(peer,true))
  assert.ok(await limitRate(peer,false))
  assert.deepEqual(sender.getParameters().encodings.map(e=>e.active),[false,false,false])
  assert.ok(await pauseEncoding(peer,false))
  assert.deepEqual(sender.getParameters(),original)
  assert.equal(peer.rateBase,null)
})

test('failed or stale adjustments do not acknowledge a limit or start a new sender',async()=>{
  const peer=fixture()
  const sender=peer.senders.video
  const set=sender.setParameters
  assert.equal(await limitRate(peer,1),false)
  assert.equal(await limitRate({senders:{}},true),false)
  sender.setParameters=async()=>{}
  assert.equal(await limitRate(peer,true),false)
  sender.setParameters=async()=>{throw Error('unsupported')}
  assert.equal(await limitRate(peer,true),false)
  sender.setParameters=set
  assert.ok(await pauseEncoding(peer,true))
  assert.ok(await pauseEncoding(peer,false))
  assert.ok(await limitRate(peer,true))
  const changed=sender.getParameters()
  changed.encodings.reverse()
  await set(changed)
  assert.equal(await limitRate(peer,false),false)
  assert.deepEqual(sender.getParameters(),changed)
  peer.senders.video=fixture().senders.video
  assert.equal(await limitRate(peer,false),false)
  assert.ok(peer.senders.video.getParameters().encodings.every(e=>e.maxFramerate===undefined))
})
