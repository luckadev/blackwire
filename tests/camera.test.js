import test from 'node:test'
import assert from 'node:assert/strict'
import { cameraConstraints, nextFacing, selectedCamera, swapVideo } from '../apps/web/camera.js'

const track = (settings={}) => ({
  enabled:true, readyState:'live', getSettings:() => settings, stop() { this.readyState='ended' }
})
const call = () => ({
  mode:'video', video:track(), audio:{enabled:false}, muted:true,
  abort:new AbortController(), peers:new Map()
})
function add(c,id,replaceTrack,initialVideo) {
  c.peers.set(id,{initialVideo,senders:{video:{replaceTrack}}})
}

test('exact front/rear or device constraints only, never accept silent substitution', () => {
  const base = {frameRate:{ideal:24}}
  for (const facingMode of ['user','environment']) {
    const other = nextFacing(facingMode)
    assert.equal(other, facingMode === 'user' ? 'environment' : 'user')
    const choice = {facingMode:other}
    assert.deepEqual(cameraConstraints(base,choice), {...base,facingMode:{exact:other}})
    assert.equal(selectedCamera(track({facingMode}),choice),false)
    assert.equal(selectedCamera(track(choice),choice),true)
  }
  assert.equal(nextFacing(undefined),null)
  assert.throws(() => cameraConstraints(base,{}))
  assert.deepEqual(cameraConstraints(base,{deviceId:'B'}), {...base,deviceId:{exact:'B'}})
  assert.equal(selectedCamera(track({deviceId:'A'}),{deviceId:'B'}),false)
  assert.equal(selectedCamera(track({deviceId:'B'}),{deviceId:'B'}),true)
  assert.equal(selectedCamera(track(),{deviceId:'B'}),false)
})

test('old lens stops first and the replacement is gated on all concurrent senders', async () => {
  const c = call(), old = c.video, next = track()
  let finish
  const busy = new Promise(resolve => { finish = resolve })
  const recipients = []
  for (const i of [1,2]) add(c,i,async t => {
    assert.equal(old.readyState,'ended')
    assert.equal(t,next)
    assert.equal(t.enabled,false)
    recipients.push(i)
  },i===2 ? busy : null)
  const commit = swapVideo(c,next)
  assert.equal(old.readyState,'ended')
  assert.equal(next.enabled,false)
  assert.deepEqual(recipients,[1])
  finish()
  assert.equal(await commit,true)
  assert.deepEqual(recipients,[1,2])
  assert.equal(next.enabled,true)
  assert.equal(c.audio.enabled,false)
  assert.equal(c.muted,true)
})

test('failed peer cannot leak the new image, disconnected peer does not interrupt others', async () => {
  for (const removed of [false,true]) {
    const c = call(), next = track()
    add(c,1,async t => assert.equal(t.enabled,false))
    add(c,2,async () => {
      if (removed) c.peers.delete(2)
      throw new Error('sender unavailable')
    })
    assert.equal(await swapVideo(c,next),removed)
    assert.equal(next.readyState,removed ? 'live' : 'ended')
    assert.equal(next.enabled,removed)
  }
})

test('leave stops pending capture immediately, even while a sender has not settled', async () => {
  const c = call(), next = track()
  let finish
  add(c,1,() => new Promise(resolve => { finish=resolve }))
  const commit = swapVideo(c,next)
  c.abort.abort()
  assert.equal(next.readyState,'ended')
  finish()
  assert.equal(await commit,false)
  assert.equal(next.enabled,false)
})

test('a viewer never receives a capture track or attaches one to a sender', async () => {
  const c = call(), next = track()
  c.mode='watch'
  c.video=null
  assert.equal(await swapVideo(c,next),false)
  assert.equal(next.readyState,'ended')
  assert.equal(c.video,null)
})
