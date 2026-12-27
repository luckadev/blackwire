import assert from 'node:assert/strict'

export async function verifyRate({page,peer,control,measure}){
  const pane=peer('b','a')
  const rate=pane.locator('[data-action=limit-video]')
  const pause=control('b','a')
  const confirmed=state=>pane.locator('[data-rate='+state+']').waitFor()
  const expectRate=async (label,limited)=>{
    const actual=await measure(label,true)
    for(const [key,[decoded,encoded]] of Object.entries(actual)){
      assert.ok(decoded>0 && encoded>0)
      if(limited && key==='ab')assert.ok(decoded<=13,'A to B decode still above the requested ceiling')
      else if(key==='ac'||key==='ab')assert.ok(decoded>15,'A did not return full video to '+key)
      if(limited && key==='ba')assert.ok(encoded<=13,'A still encodes above the cap for B')
      else if(key==='ca'||key==='ba')assert.ok(encoded>15,'A has not restored normal cadence')
    }
  }
  await expectRate('Initial',false)
  assert.ok(await rate.isVisible(),'No individual frame rate control in a three-way call')
  assert.equal(await peer('c','a').locator('[data-action=limit-video]').isVisible(),false)
  assert.equal(await peer('b','c').locator('[data-action=limit-video]').isVisible(),false)
  await page.evaluate(()=>{
    const video=key=>window.paths[key].getSenders().find(s=>s.track?.kind==='video')
    if(video('ba').track!==video('ca').track)throw Error('Not a shared camera')
    window.rateSource=video('ba').track
    window.sourceFps=window.rateSource.getSettings().frameRate
  })
  await rate.click()
  await confirmed('limited')
  assert.equal(await rate.getAttribute('aria-pressed'),'true')
  assert.equal(await peer('a','b').locator('[data-action=limit-video]').isVisible(),false)
  assert.ok((await rate.getAttribute('aria-label')).includes(await rate.textContent()))
  await page.evaluate(async()=>{
    const {id,to,msg}=window.lastRate
    if(id!=='b'||to!=='a'||!msg.videoRateRequest.low)throw Error('Not a directed limit')
    const stale={...msg,videoRateRequest:{revision:91,low:false}}
    for(const extra of [{exchange:'old'},{session:'old'},{target:'old'},{videoRateRequest:{revision:1,low:false}},
      {videoView:{pause:true,revision:81}},{videoRateRequest:{revision:97,low:'yes'}}]){
      await window.calls.a.receive('b',{...stale,...extra})
    }
  })
  await expectRate('B limits A',true)
  await pause.click()
  await pane.locator('[data-receive=paused]').waitFor()
  await rate.click()
  await confirmed('normal')
  const stopped=await measure('Restore cadence while paused')
  assert.deepEqual(stopped.ab.slice(0,2),[0,0])
  assert.deepEqual(stopped.ba.slice(2),[0,0])
  await rate.click()
  await confirmed('limited')
  await pause.click()
  await pane.locator('[data-receive=active]').waitFor()
  await expectRate('Resume with limit',true)
  await rate.click()
  await confirmed('normal')
  await expectRate('Normal again',false)
  assert.ok(await page.evaluate(()=>['ba','ca'].every(k=>{
    const s=window.paths[k].getSenders().find(s=>s.track===window.rateSource)
    return s&&s.track.enabled&&s.track.getSettings().frameRate===window.sourceFps
  })))
  // A missing confirmation must not interfere with local pause or claim success.
  await page.evaluate(()=>{window.dropRateReceipt=true})
  await rate.click()
  await confirmed('pending')
  await pause.click()
  await pane.locator('[data-receive=paused]').waitFor()
  await confirmed('retry')
  await page.evaluate(()=>{window.dropRateReceipt=false})
  await pane.locator('[data-action=retry-rate]').click()
  await confirmed('limited')
  assert.equal(await pause.getAttribute('aria-pressed'),'true')
  const underCap=await measure('Retry cadence while paused')
  assert.deepEqual(underCap.ab.slice(0,2),[0,0])
  await rate.click()
  await confirmed('normal')
  await pause.click()
  await pane.locator('[data-receive=active]').waitFor()
  // A browser may reject a specific rate even with a working setter.
  await page.evaluate(()=>{
    const sender=window.paths.ba.getSenders().find(s=>s.track?.kind==='video')
    const original=sender.setParameters.bind(sender)
    sender.setParameters=p=>p.encodings.some(e=>e.maxFramerate===12)?
      Promise.reject(new DOMException('Unsupported','NotSupportedError')):original(p)
    window.restoreSetter=()=>{delete sender.setParameters}
  })
  await rate.click()
  await confirmed('retry')
  await pause.click()
  await pane.locator('[data-receive=paused]').waitFor()
  await rate.click()
  await confirmed('normal')
  await pause.click()
  await pane.locator('[data-receive=active]').waitFor()
  await page.evaluate(()=>{window.restoreSetter();window.requests=[]})
}
