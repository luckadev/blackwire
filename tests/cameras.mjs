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

// Pause only the first sender detachment. The browser still performs the real
// replacement, and the existing audio path must survive the cancellation.
async function cancelDuringRelease(a,b,{progress,level}) {
  await a.locator(button('camera')).click()
  await progress(b,'camera')
  await a.evaluate(css => {
    const track=document.querySelector(css).srcObject.getVideoTracks()[0]
    const devices=navigator.mediaDevices
    const capture=devices.getUserMedia
    const replace=RTCRtpSender.prototype.replaceTrack
    const pending=window.detachProbe={track,requests:0}
    devices.getUserMedia=async () => {
      pending.requests++
      throw new DOMException('Unexpected capture after cancel','NotAllowedError')
    }
    RTCRtpSender.prototype.replaceTrack=async function(next) {
      if (this.track===track && next===null) {
        await new Promise(resolve => { pending.resume=resolve })
      }
      return replace.call(this,next)
    }
    pending.restore=() => {
      pending.resume?.()
      devices.getUserMedia=capture
      RTCRtpSender.prototype.replaceTrack=replace
      delete window.detachProbe
    }
  },preview)
  try {
    await selectOther(a)
    await a.waitForFunction(() => !!window.detachProbe.resume)
    assert.ok(await a.evaluate(() => window.detachProbe.track.readyState==='ended'))
    const cancel=a.locator(button('cancel-camera'))
    assert.ok(await cancel.isVisible(), 'Camera switch must be cancellable while replaceTrack(null) is pending')
    assert.ok(await a.locator(preview).isHidden())
    await cancel.click()
    assert.ok(await cancel.isHidden())
    assert.ok(await a.locator(button('camera')).isDisabled())
    await a.evaluate(() => window.detachProbe.resume())
    await a.waitForFunction(css => !document.querySelector(css).disabled,button('camera'))
    await progress(b,'none')
    assert.ok((await level(b,1.2))>0.0001)
    assert.ok(await a.evaluate(css => !document.querySelector(css).srcObject &&
      !window.sendsCamera(window.detachProbe.track),preview))
    assert.equal(await a.evaluate(() => window.detachProbe.requests),0)
    console.log('Cancelled pending camera release, sender detached, zero capture requests, voice continued')
  } finally {
    await a.evaluate(() => window.detachProbe.restore())
  }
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
  await cancelDuringRelease(a,b,{progress,level})
}

// An unexpected viewer capture attempt must fail the test even with fake devices.
export async function guardViewer(page) {
  await page.evaluate(() => {
    const devices = navigator.mediaDevices
    const camera = devices.getUserMedia, display = devices.getDisplayMedia
    let attempts = 0
    const refuse = async () => { attempts++; throw new DOMException('Viewer','NotAllowedError') }
    devices.getUserMedia = refuse
    devices.getDisplayMedia = refuse
    window.endViewerGuard = () => {
      devices.getUserMedia = camera
      devices.getDisplayMedia = display
      return attempts
    }
  })
}

// Fail a real live sender after the old camera was released. The application
// must stop both tracks and exit the call instead of sending a partial result.
export async function failCamera(a,b) {
  await a.evaluate(() => {
    const native = RTCRtpSender.prototype.replaceTrack
    RTCRtpSender.prototype.replaceTrack = function (track) {
      if (track?.kind === 'video') {
        window.rejectedCamera = track
        window.wasDisabled = !track.enabled
        RTCRtpSender.prototype.replaceTrack = native
        return new Promise((resolve,reject) => {
          window.failSender = () => reject(new DOMException('Cannot replace in test','InvalidModificationError'))
        })
      }
      return native.call(this,track)
    }
  })
  await selectOther(a)
  await a.waitForFunction(() => !!window.failSender)
  assert.equal(await a.locator(button('cancel-camera')).isVisible(),false)
  assert.ok(await a.locator(button('leave')).isVisible())
  await a.evaluate(() => window.failSender())
  await a.locator('#media[data-mode=idle]').waitFor({timeout:10000})
  assert.ok(await a.evaluate(() => window.wasDisabled && window.rejectedCamera.readyState === 'ended' &&
    window.micTrackStates().at(-1)[0] === 'ended' && window.iceProbe().active.length === 0))
  assert.equal(await b.evaluate(() => window.endViewerGuard()),0)
  console.log('Camera sender failure ended live safely, viewer made zero capture requests')
}
