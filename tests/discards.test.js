import test from 'node:test'
import assert from 'node:assert/strict'
import {voiceWindow} from '../apps/web/media.js'

const reading = (timestamp, packetsDiscarded, id='voice') => [
  {type:'inbound-rtp',kind:'audio',id,timestamp,packetsDiscarded,packetsLost:19},
  {type:'inbound-rtp',kind:'video',id:'movie',timestamp,packetsDiscarded:2*timestamp}
]

test('report received voice packets discarded in this interval separately from loss and video',()=>{
  const measure=voiceWindow()
  assert.equal(measure(reading(0,80)),'')
  assert.equal(measure(reading(2000,83)),'Pacotes de voz descartados no intervalo 3')
  assert.equal(measure(reading(4000,83)),'Pacotes de voz descartados no intervalo 0')
})

test('discard readings require two recent integer counts for the same stream',()=>{
  for(const invalid of [undefined,null,-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1]){
    const measure=voiceWindow()
    measure(reading(0,0))
    assert.equal(measure(reading(1,invalid)),'')
    assert.equal(measure(reading(2,7)),'')
  }
  const measure=voiceWindow()
  measure(reading(0,5))
  for(const row of [reading(1,1),reading(2,4,'new'),reading(10002,8,'new'),reading(10002,9,'new')]){
    assert.equal(measure(row),'')
  }
  assert.equal(measure(reading(10500,10,'new')),'Pacotes de voz descartados no intervalo 1')
})
