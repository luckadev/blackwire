import test from 'node:test'
import assert from 'node:assert/strict'
import { voiceWindow } from '../apps/web/media.js'

const report=(overrides={},id='local-report-id')=>({
  type:'inbound-rtp',kind:'audio',id, timestamp:2400, totalSamplesReceived:5000,concealedSamples:135,
  jitterBufferDelay:120,jitterBufferEmittedCount:5000,...overrides
})
const read=(observe,...rows)=>observe(new Map(rows.map(r=>[r.id,r])))
function prime(){
  const observe=voiceWindow()
  const first=report({timestamp:400,totalSamplesReceived:4000,concealedSamples:110,
    jitterBufferDelay:100,jitterBufferEmittedCount:4000})
  assert.equal(read(observe,first),'')
  return observe
}

test('voice diagnostics show interval concealment and mean jitter buffer delay in ms',()=>{
  const text=read(prime(),report(),report({kind:'video'},'video-id'),
    report({type:'remote-inbound-rtp'},'remote-id'))
  assert.equal(text,'Amostras de voz substituídas 2,5% · Buffer de voz 20 ms')
  assert.equal(read(prime(),report({concealedSamples:110,jitterBufferDelay:100})),
    'Amostras de voz substituídas 0% · Buffer de voz 0 ms')
  assert.equal(read(prime(),report({totalSamplesReceived:104000,concealedSamples:111})),
    'Amostras de voz substituídas <0,1% · Buffer de voz 20 ms')
})

test('never bridge reports, resets, missing data, stale windows or ambiguous audio',()=>{
  for(const changes of [{timestamp:400},{timestamp:399},{timestamp:8500},{timestamp:undefined},
    {totalSamplesReceived:4000,jitterBufferEmittedCount:4000},
    {concealedSamples:1,jitterBufferDelay:2},{concealedSamples:1111,jitterBufferDelay:NaN},
    {concealedSamples:null,jitterBufferEmittedCount:undefined}]){
    assert.equal(read(prime(),report(changes)),'')
  }
  assert.equal(read(prime(),report({},'other')),'')
  const observe=prime()
  assert.equal(read(observe,report(),report({},'other')),'')
  assert.equal(read(observe,report()),'')
  assert.equal(read(observe),'')
  assert.equal(read(observe,report({timestamp:4100,totalSamplesReceived:6000})),'')
})

test('optional WebRTC counters may be absent independently',()=>{
  assert.equal(read(prime(),report({concealedSamples:undefined})),'Buffer de voz 20 ms')
  assert.equal(read(prime(),report({jitterBufferEmittedCount:undefined})),'Amostras de voz substituídas 2,5%')
})
