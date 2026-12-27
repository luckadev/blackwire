import test from 'node:test'
import assert from 'node:assert/strict'
import { swapInput, sendEnabled, route, lockOutput, constraints } from '../apps/web/audio.js'

function track() {
  return {readyState:'live', enabled:true, stop() { this.readyState='ended' }}
}
function call() {
  return {audio:track(), muted:false, ptt:false, holding:false, abort:new AbortController(), peers:new Map()}
}
function addPeer(c, id, replaceTrack) {
  c.peers.set(id, {senders:{audio:{replaceTrack}}})
}

test('use exact authorized input only after explicit selection', () => {
  assert.equal(constraints('').deviceId, undefined)
  assert.deepEqual(constraints('B').deviceId, {exact:'B'})
  assert.equal(constraints('B').echoCancellation, true)
})

test('a new microphone stays silent until all senders commit, including mute and push-to-talk', async () => {
  for (const state of [{muted:true}, {ptt:true}, {ptt:true,holding:true}, {}]) {
    const c = Object.assign(call(),state)
    const old = c.audio, next = track()
    let n=0
    for (const id of [1,2]) addPeer(c,id,async t => {
      assert.equal(t,next)
      assert.equal(t.enabled,false)
      assert.equal(old.readyState,'live')
      assert.equal(old.enabled,false)
      n++
    })
    assert.equal(await swapInput(c,next),'ok')
    assert.equal(n,2)
    assert.equal(old.readyState,'ended')
    assert.equal(c.audio,next)
    assert.equal(next.enabled,!state.muted && !state.ptt)
    assert.equal(c.holding,false)
  }
})
test('partial replacement restores the previous microphone or fails closed', async () => {
  for(const fatal of [false,true]) {
    const c = call(), old = c.audio, next=track()
    let first=old
    addPeer(c,1,async t=>{
      if (t===old&&fatal) throw Error()
      first=t
    })
    addPeer(c,2,async t=>{ if(t===next) throw Error() })
    assert.equal(await swapInput(c,next),fatal?'unsafe':'restored')
    assert.equal(c.audio,old)
    assert.equal(next.readyState,'ended')
    if(!fatal) assert.equal(first,old)
    assert.equal(old.enabled,!fatal)
  }
})
test('leaving during replacement closes pending capture immediately', async () => {
  const c=call(), next=track()
  let finish
  addPeer(c,1,()=>new Promise(resolve=>{finish=resolve}))
  const job=swapInput(c,next)
  await Promise.resolve()
  c.abort.abort()
  assert.equal(next.readyState,'ended')
  finish()
  assert.equal(await job,'cancelled')
  assert.equal(sendEnabled(c),false)
})
test('a late capture is discarded and cannot unmute a stale call',async()=>{
  const c=call(), next=track()
  c.abort.abort()
  assert.equal(await swapInput(c,next),'cancelled')
  assert.equal(next.readyState,'ended')
})
test('output changes preserve deafen, including while awaiting permission',async()=>{
  const c=call()
  const p={audio:{muted:false, async setSinkId(id) { assert.equal(this.muted,true); this.sinkId=id; c.deaf=true }}}
  c.peers.set(1,p)
  assert.equal(await route(c,p,'headset'),true)
  assert.equal(p.audio.muted,true)
  assert.equal(p.audio.sinkId,'headset')
})
test('a failed or disconnected output never plays through the system default',async()=>{
  const c=call(), p={audio:{muted:false, async setSinkId(){throw Error('unavailable')}}}
  c.peers.set(1,p)
  assert.equal(await route(c,p,'unavailable'),false)
  assert.equal(p.audio.muted,true)
  assert.equal(p.routed,false)
})

test('output selection waits for an older request before returning to default',async()=>{
  const c=call()
  let done
  const selected=[]
  const p={audio:{muted:false,sinkId:'',async setSinkId(id){
    selected.push(id)
    if(id) await new Promise(resolve=>{done=resolve})
    assert.equal(this.muted,true)
    this.sinkId=id
  }}}
  const first=route(c,p,'headset')
  await Promise.resolve()
  const last=route(c,p,'')
  assert.equal(p.audio.muted,true)
  done()
  assert.equal(await first,null)
  assert.equal(await last,true)
  assert.deepEqual(selected,['headset',''])
  assert.equal(p.audio.sinkId,'')
  assert.equal(p.audio.muted,false)
})
test('unplugging the selected output invalidates any pending unmute',async()=>{
  let done
  const p={audio:{muted:false,async setSinkId(id){
    await new Promise(resolve=>{done=resolve})
    this.sinkId=id
  }}}
  const task=route(call(),p,'old-device')
  await Promise.resolve()
  lockOutput(p)
  done()
  assert.equal(await task,null)
  assert.equal(p.audio.muted,true)
  assert.equal(p.routed,false)
})
