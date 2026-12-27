import {strict as assert} from 'node:assert'

const preview = '#media video[aria-label="Prévia local"]'
const button = which => '#media [data-action="'+which+'"]'

// The browser acquires its virtual display on the original gesture. Hold only
// delivery to the client, not the browser's activation or consent checks.
export async function pendingShare(a,b,{progress,level}) {
  const camera=button('camera'),screen=button('screen')
  const initial=await progress(b,'camera')
  const generation=await a.evaluate(css=>{
    const devices=navigator.mediaDevices
    const original=devices.getDisplayMedia
    const state=window.shareTest={camera:document.querySelector(css).srcObject.getVideoTracks()[0]}
    devices.getDisplayMedia=async options=>{
      const display=await original.call(devices,options)
      devices.getDisplayMedia=original
      state.track=display.getVideoTracks()[0]
      await new Promise(resolve=>{state.release=resolve})
      return display
    }
    return window.iceProbe().history.length
  },preview)
  try {
    await a.click(screen)
    await a.waitForFunction(()=>!!window.shareTest.release)
    await progress(b,'camera',initial.frames+3)
    assert.ok(await a.evaluate(()=>window.sendsCamera(window.shareTest.camera)))
    assert.ok(await a.locator(camera).isEnabled(),'Cannot stop a live camera during an outstanding share request')
    await a.click(camera)
    await a.waitForFunction(()=>window.shareTest.camera.readyState==='ended')
    await progress(b,'none')
    assert.ok(await level(b,1.2)>0.0001)
  } finally {
    await a.evaluate(()=>window.shareTest.release?.())
  }
  await a.waitForFunction(css=>{
    const t=window.shareTest.track
    return t.readyState==='ended'&&!window.sendsCamera(t)&&!document.querySelector(css).srcObject
  },preview)
  await progress(b,'none')
  assert.ok(await level(b,1.2)>0.0001)
  assert.equal(await a.evaluate(()=>window.iceProbe().history.length),generation)
  console.log('Camera stopped during pending screen request, late display discarded, remote voice preserved')
  await a.click(camera)
  return progress(b,'camera')
}
