import {strict as assert} from 'node:assert'

const preview = '#media video[aria-label="Prévia local"]'
const button = which => '#media [data-action="'+which+'"]'

async function delayPermission(page,method) {
  return page.evaluate(({css,method})=>{
    const devices=navigator.mediaDevices
    const original=devices[method]
    const state=window.shareTest={camera:document.querySelector(css).srcObject?.getVideoTracks()[0]}
    devices[method]=async options=>{
      devices[method]=original
      const stream=await original.call(devices,options)
      state.track=stream.getVideoTracks()[0]
      await new Promise(resolve=>{state.release=resolve})
      return stream
    }
    return window.iceProbe().history.length
  },{css:preview,method})
}

// The browser acquires its virtual display on the original gesture. Hold only
// delivery to the client, not the browser's activation or consent checks.
export async function pendingShare(a,b,{progress,level}) {
  const camera=button('camera'),screen=button('screen')
  const initial=await progress(b,'camera')
  const generation=await delayPermission(a,'getDisplayMedia')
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
  // Hold completion of one real replacement after the sender accepts its
  // disabled track. Neither user cancellation nor a lost source may enable it.
  for (const reason of ['stop','ended']) {
    await a.evaluate(()=>{
      const state=window.attachTest={}
      const proto=RTCRtpSender.prototype
      const original=proto.replaceTrack
      proto.replaceTrack=async function(track) {
        if (track?.kind!=='video') return original.call(this,track)
        proto.replaceTrack=original
        await original.call(this,track)
        state.track=track
        state.enabled=track.enabled
        await new Promise(resolve=>{state.resume=resolve})
      }
    })
    try {
      await a.click(screen)
      await a.waitForFunction(()=>!!window.attachTest.resume)
      assert.equal(await a.evaluate(()=>window.attachTest.enabled),false)
      if (reason==='stop') await a.click(screen)
      else await a.evaluate(()=>{
        const t=window.attachTest.track
        t.stop()
        t.dispatchEvent(new Event('ended'))
      })
      assert.equal(await a.evaluate(()=>window.attachTest.track.readyState),'ended')
      assert.ok(await level(b,1.2)>0.0001)
    } finally {
      await a.evaluate(()=>window.attachTest.resume?.())
    }
    await a.waitForFunction(css=>!document.querySelector(css).disabled,screen)
    assert.equal(await a.evaluate(()=>window.sendsCamera(window.attachTest.track)),false)
    await progress(b,'none')
    assert.ok(await level(b,1.2)>0.0001)
    console.log('Display detached during replacement, voice preserved',reason)
  }

  // Cancel the first video request in a voice call, then retry normally.
  await delayPermission(a,'getUserMedia')
  await a.click(camera)
  await a.waitForFunction(()=>!!window.shareTest.release)
  await a.click(camera)
  await a.evaluate(()=>window.shareTest.release())
  await a.waitForFunction(()=>window.shareTest.track.readyState==='ended'&&!window.sendsCamera(window.shareTest.track))
  await progress(b,'none')
  await a.click(camera)
  const retry=await progress(b,'camera')
  await delayPermission(a,'getDisplayMedia')
  await a.click(screen)
  await a.waitForFunction(()=>!!window.shareTest.release)
  await a.click(screen)
  await a.evaluate(()=>window.shareTest.release())
  await a.waitForFunction(()=>window.shareTest.track.readyState==='ended'&&window.sendsCamera(window.shareTest.camera))
  assert.equal(await a.evaluate(()=>window.iceProbe().history.length),generation)
  console.log('Late camera dropped, retry succeeded, display-only cancellation kept camera and ICE')
  return progress(b,'camera',retry.frames+3)
}
