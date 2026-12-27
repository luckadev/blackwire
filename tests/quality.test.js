import test from 'node:test'
import assert from 'node:assert/strict'
import { videoConstraints, tuneTrack, captureLabel } from '../apps/web/quality.js'

test('balanced preserves existing preferences and invalid modes cannot widen capture',()=>{
  assert.deepEqual(videoConstraints('camera','balanced'),{width:{ideal:960},height:{ideal:540},frameRate:{ideal:24}})
  assert.deepEqual(videoConstraints('screen','balanced'),{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:15,max:30}})
  for(const mode of ['__proto__','toString','unknown'])assert.throws(()=>videoConstraints('camera',mode))
  assert.throws(()=>videoConstraints('audio','balanced'))
})

test('all profiles use valid screen requests and isolated capture objects',()=>{
  for (const source of ['camera','screen']) for (const key of ['data','economy','balanced','detail','motion']){
    const opts=videoConstraints(source,key)
    assert.deepEqual(Object.keys(opts).sort(),['frameRate','height','width'])
    for(const value of Object.values(opts)){
      assert.ok(value.ideal>0 && (value.max==null||value.ideal<=value.max))
      assert.ok(Object.keys(value).every(k=>['ideal','max'].includes(k)))
    }
    opts.width.ideal=0
    assert.ok(videoConstraints(source,key).width.ideal>0)
  }
  const economy=videoConstraints('camera','economy')
  assert.deepEqual([economy.width.max,economy.height.max,economy.frameRate.max],[480,270,12])
})

test('tuning the same track retains source choice, rejects stale completion and never stops capture',async()=>{
  let received, settle, current=true
  const track={readyState:'live',getConstraints:()=>({facingMode:{exact:'environment'},frameRate:{ideal:4}}),
    applyConstraints:opts=>{received=opts;return new Promise(resolve=>{settle=resolve})}}
  const pending=tuneTrack(track,'camera','motion',()=>current)
  assert.deepEqual(received.facingMode,{exact:'environment'})
  assert.equal(received.frameRate.ideal,30)
  current=false
  settle()
  assert.equal(await pending,'stale')
  current=true
  track.applyConstraints=async()=>{throw new DOMException('test','OverconstrainedError')}
  assert.equal(await tuneTrack(track,'camera','economy',()=>current),'rejected')
  track.applyConstraints=async()=>{}
  assert.equal(await tuneTrack(track,'camera','economy',()=>current),'ok')
  track.readyState='ended'
  assert.equal(await tuneTrack(track,'camera','motion',()=>current),'stale')
})

test('local status shows actual dimensions without device details or fake precision',()=>{
  assert.equal(captureLabel({width:270,height:480,frameRate:11.97,deviceId:'private',groupId:'private'}),
    '270 × 480 · 12 fps')
  assert.equal(captureLabel({deviceId:'private',frameRate:NaN,width:0}),'')
  assert.equal(captureLabel({width:640,height:360}),'640 × 360')
})
