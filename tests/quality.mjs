import {strict as assert} from 'node:assert'

const box = '#media details.bw-quality'
const preview = '#media video[aria-label="Prévia local"]'
const toggle = '#media [data-action=preview]'
const source = (p,type) => p.locator(box+' select[data-quality='+type+']')
const read = p => p.locator(preview).evaluate(el=>{
  const t=el.srcObject?.getVideoTracks()[0]
  if(!t)return null
  const {width,height,frameRate}=t.getSettings()
  return {width,height,frameRate,live:t.readyState==='live'&&t.enabled}
})

async function choose(p,type,value){
  const list=source(p,type)
  await list.selectOption(value)
  await p.waitForFunction(({box,type})=>{
    const item=document.querySelector(box+' select[data-quality='+type+']')
    return !!item&&!item.disabled&&!item.hasAttribute('aria-busy')
  },{box,type},{timeout:8000})
  assert.equal(await list.inputValue(),value)
}

export async function beforeCapture(p) {
  await p.locator(box+' summary').click()
  const initial=p.viewportSize()
  for(const width of [320,390,768,1280]){
    await p.setViewportSize({width,height:844})
    assert.ok(await p.locator('#media').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    assert.ok(await p.locator(box).evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  }
  await p.setViewportSize(initial)
  await choose(p,'camera','economy')
  await choose(p,'screen','data')
  assert.ok(await p.evaluate(()=>window.micTrackStates().every(([state])=>state==='ended')))
  await p.locator(box+' summary').click()
}

export async function cameraQuality(a,b,{progress,level,press}){
  const first=await read(a)
  assert.ok(first.live&&first.width<=480&&first.height<=270&&first.frameRate<=12)
  const generation=await a.evaluate(css=>{
    window.testLens=document.querySelector(css).srcObject.getVideoTracks()[0]
    return window.iceProbe().history.length
  },preview)
  const prior=await progress(b,'camera')
  await a.click(toggle)
  assert.ok(await a.locator(preview).evaluate(el=>el.hidden&&!el.srcObject))
  assert.ok(await a.locator('#media strong[data-source=camera]').evaluate(el=>el.innerText.includes('Câmera ligada')))
  assert.ok(await a.evaluate(()=>window.sendsCamera(window.testLens)&&window.testLens.enabled))
  const after=await progress(b,'camera',prior.frames+3)
  assert.ok(after.videoBytes>prior.videoBytes&&await level(b,1.1)>0.0001)
  await a.click(toggle)
  await a.waitForFunction(css=>document.querySelector(css).videoWidth>0,preview)
  await a.click(box+' summary')
  assert.equal(await source(a,'camera').inputValue(),'economy')
  await press(a,'mic',true)
  await choose(a,'camera','data')
  const low=await read(a)
  assert.ok(low.live&&low.width<=320&&low.height<=180&&low.frameRate<=10)
  assert.ok(await a.locator(box+' .bw-capture').first().evaluate(el=>el.textContent.includes('Captura atual')))
  await b.waitForFunction(()=>{
    const v=document.querySelector('#media [data-peer] video')
    return !v.paused&&v.videoWidth>0&&v.videoWidth<=320&&v.videoHeight<=180
  },null,{timeout:14000})
  const small=await progress(b,'camera',after.frames+4)
  assert.ok(small.videoBytes>after.videoBytes)
  assert.equal(await a.locator('[data-action=mic]').getAttribute('aria-pressed'),'true')
  await press(a,'mic',false)
  assert.ok(await level(b,1.3)>0.0001)

  // Real applyConstraints above. Inject one refusal and ensure an unchanged selection and path.
  await a.evaluate(()=>{
    const t=window.testLens
    const native=t.applyConstraints
    t.applyConstraints=async()=>{t.applyConstraints=native;throw new DOMException('Test','OverconstrainedError')}
  })
  await source(a,'camera').selectOption('detail')
  await a.locator(box+' [role=status]').filter({hasText:'recusou'}).waitFor()
  assert.equal(await source(a,'camera').inputValue(),'data')
  await choose(a,'camera','balanced')
  assert.ok(await a.evaluate(css=>{
    const t=document.querySelector(css).srcObject.getVideoTracks()[0]
    return window.testLens===t&&window.sendsCamera(t)
  },preview))
  assert.equal(await a.evaluate(()=>window.iceProbe().history.length),generation)
  await a.click(box+' summary')
  console.log('Camera profiles, hidden preview, remote downscale and same track after refusal',first,low)
}

export async function displayQuality(a,b,first,{progress,level}){
  const low=await read(a)
  assert.ok(low.live&&low.width<=640&&low.height<=360&&low.frameRate<=5)
  assert.ok(await a.locator(toggle).isHidden())
  await a.click(box+' summary')
  await a.evaluate(css=>{
    const t=window.testDisplay=document.querySelector(css).srcObject.getVideoTracks()[0]
    if(!t||!t.enabled)throw Error('Missing display')
  },preview)
  await choose(a,'screen','balanced')
  const next=await progress(b,'screen',first.frames+2)
  assert.ok(next.videoBytes>first.videoBytes&&await level(b,1.2)>0.0001)
  assert.ok(await a.evaluate(css=>window.testDisplay===document.querySelector(css).srcObject.getVideoTracks()[0],preview))

  // The Stop control must remain usable even if the system is still applying a quality change.
  await a.evaluate(()=>{
    window.testDisplay.applyConstraints=()=>new Promise(resolve=>{window.releaseAdjustment=resolve})
  })
  await source(a,'screen').selectOption('economy')
  await a.waitForFunction(()=>!!window.releaseAdjustment)
  await a.click('[data-action=screen]')
  await a.waitForFunction(css=>window.testDisplay.readyState==='ended'&&!document.querySelector(css).srcObject,preview)
  await a.evaluate(()=>window.releaseAdjustment())
  await progress(b,'none')
  await b.waitForFunction(()=>{
    const v=document.querySelector('#media [data-peer] video')
    return v&&v.hidden&&!v.getClientRects().length&&v.paused&&v.readyState===0&&
      !v.srcObject&&v!==document.fullscreenElement&&v!==document.pictureInPictureElement
  },null,{timeout:6000,polling:100})
  assert.equal(await source(a,'screen').inputValue(),'balanced')
  console.log('Display profile and late completion after immediate stop',low)
}
