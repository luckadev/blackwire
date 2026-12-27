import { strict as assert } from 'node:assert'

const preview = '#media video[aria-label="Prévia local"]'
const selector = '#media select[data-device=videoinput]'
const button = action => '#media [data-action="' + action + '"]'

async function selectOther(page) {
  const select = page.locator(selector)
  await select.waitFor({ timeout:6000 })
  const index = await select.evaluate(el => el.selectedIndex === 0 ? el.options.length-1 : 0)
  await select.selectOption({ index })
  await page.locator(button('switch-camera')).click()
}

// All capture inputs are synthetic. Keep IDs and track references inside the
// disposable browser, return only lifecycle facts and aggregate RTP counters.
export async function checkCameras(a,b,{ progress, level, press }) {
  const cameras = await a.evaluate(async () =>
    (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && d.deviceId).length)
  assert.ok(cameras > 1, 'Expected multiple Chromium camera fixtures')
  console.log('Chromium reports multiple synthetic cameras', cameras)
  const picker = a.locator(selector)
  await picker.waitFor({ timeout:6000 })
  assert.ok(await picker.locator('option').count() > 1)
  const desktop = a.viewportSize()
  await a.setViewportSize({width:390,height:844})
  assert.ok(await a.locator('#media').evaluate(el => el.scrollWidth <= el.clientWidth+1))
  await a.setViewportSize(desktop)
  await press(a, 'mic', true)
  await a.locator(preview).evaluate(el => {
    window.oldCamera = el.srcObject.getVideoTracks()[0]
    window.oldCameraId = window.oldCamera.getSettings().deviceId
  })
  const initial = await a.evaluate(() => window.iceProbe().history.length)
  await selectOther(a)
  await a.waitForFunction(css => {
    const track = document.querySelector(css)?.srcObject?.getVideoTracks()[0]
    return track && track.enabled && track.readyState === 'live' &&
      window.oldCamera.readyState === 'ended' && window.sendsCamera(track) &&
      window.oldCameraId && track.getSettings().deviceId !== window.oldCameraId
  }, preview, { timeout:10000 })
  const first = await progress(b,'camera')
  await level(b,0.8)
  const muted = await level(b,1.5)
  const last = await progress(b,'camera',first.frames+4)
  assert.ok(last.videoBytes > first.videoBytes)
  assert.equal(await a.evaluate(() => window.iceProbe().history.length), initial)
  assert.equal(await a.locator(button('mic')).getAttribute('aria-pressed'),'true')
  assert.ok(await a.evaluate(() => window.micTrackStates().at(-1)[1] === false))
  await press(a,'mic',false)
  const audible = await level(b,1.5)
  assert.ok(audible > 0.0001 && muted < audible*0.05)
  console.log('Camera changed on same WebRTC pair, old track ended, remote decode and mute verified',
    {frames:last.frames-first.frames, bytes:last.videoBytes-first.videoBytes, muted, audible})

  // Inject refusal and late completion only at the permission boundary.
  await a.evaluate(css => {
    const devices = navigator.mediaDevices
    const native = devices.getUserMedia.bind(devices)
    window.savedCapture = native
    window.oldCamera = document.querySelector(css).srcObject.getVideoTracks()[0]
    devices.getUserMedia = async options => {
      window.deniedAfterRelease = options.audio === false && !!options.video.deviceId.exact &&
        window.oldCamera.readyState === 'ended'
      throw new DOMException('Denied in test','NotAllowedError')
    }
  },preview)
  await selectOther(a)
  await a.waitForFunction(css => window.deniedAfterRelease && !document.querySelector(css).srcObject,preview)
  await progress(b,'none')
  assert.ok((await level(b,1.2)) > 0.0001)
  await a.evaluate(() => { navigator.mediaDevices.getUserMedia = window.savedCapture })
  await a.locator(button('camera')).click()
  await progress(b,'camera',last.frames)
  await a.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async options => {
      const stream = await window.savedCapture(options)
      window.lateCamera = stream.getVideoTracks()[0]
      await new Promise(resolve => { window.releasePermission = resolve })
      return stream
    }
  })
  await selectOther(a)
  await a.waitForFunction(() => !!window.releasePermission)
  await a.locator(button('cancel-camera')).click()
  await a.evaluate(() => {
    navigator.mediaDevices.getUserMedia = window.savedCapture
    window.releasePermission()
  })
  await a.waitForFunction(css => window.lateCamera.readyState === 'ended' &&
    !window.sendsCamera(window.lateCamera) && !document.querySelector(css).srcObject,preview)
  await progress(b,'none')
  assert.ok((await level(b,1.2)) > 0.0001)
  console.log('Camera refusal and cancellation: no fallback capture, late track ended, voice active')
}
