// Exercise the production module in Chromium. Only the Android endpoint of
// the channel is a test double. No display chooser, hardware or server needed.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const source = await readFile(new URL('../../apps/web/projection.js', import.meta.url), 'utf8')
const origin = 'https://appassets.androidplatform.net'
const home = origin + '/index.html'
const browser = await chromium.launch({headless:true})
try {
  const context = await browser.newContext({serviceWorkers:'block'})
  let blocked = 0, errors = 0
  await context.route('**/*', route => {
    const url = route.request().url()
    if (url === home) return route.fulfill({
      contentType:'text/html',
      headers:{'Content-Security-Policy':"default-src 'none'; script-src 'self'; img-src data:; media-src blob: mediastream:"},
      body:'<!doctype html><link rel="icon" href="data:,"><title>Projection test</title><body>'
    })
    if (url === origin + '/projection.js')
      return route.fulfill({contentType:'text/javascript', body:source})
    blocked++
    return route.abort()
  })
  const page = await context.newPage()
  page.on('pageerror', () => errors++)
  await page.goto(home)
  await page.evaluate(async () => {
    const {canProject, projectScreen, isProjected, stopVideo} = await import('/projection.js')
    function check(condition, label) {
      if (!condition) throw new Error(label)
    }
    async function within(promise, label) {
      let timer
      try {
        return await Promise.race([promise, new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Timeout: ' + label)), 6000)
        })])
      } finally { clearTimeout(timer) }
    }
    function request(signal) {
      return projectScreen(signal).then(stream => ({stream}), e => ({error:e.name}))
    }
    check(!canProject(), 'Ready before handshake')
    check((await within(request(), 'unavailable')).error === 'NotSupportedError', 'Started without port')

    const tag = 'blackwire-projection-v1'
    const fake = new MessageChannel()
    window.dispatchEvent(new MessageEvent('message', {
      data:tag, origin:location.origin, source:window, ports:[fake.port1]
    }))
    fake.port1.close()
    fake.port2.close()

    const {port1, port2:native} = new MessageChannel()
    const commands = []
    let wake
    native.onmessage = event => {
      commands.push(event.data)
      wake?.()
    }
    async function next(label) {
      if (!commands.length) await within(new Promise(resolve => { wake = resolve }), label)
      wake = null
      return commands.shift()
    }
    const ready = new Promise(resolve => window.addEventListener('blackwire-projection-ready', resolve, {once:true}))
    window.postMessage(tag, location.origin, [port1])
    native.postMessage('ready')
    await within(ready, 'handshake')
    check(canProject(), 'Port unavailable after ready')

    async function begin() {
      const abort = new AbortController()
      const result = request(abort.signal)
      const message = await next('start')
      check(/^start:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(message), 'Invalid start')
      return {abort, result, id:message.slice(6)}
    }
    async function stopped(session) {
      check(await next('stop') === 'stop:' + session.id, 'Missing stop or unexpected ACK')
    }
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    function frame(session, color, width = 80) {
      canvas.width = width
      canvas.height = 48
      ctx.fillStyle = color
      ctx.fillRect(0, 0, width, canvas.height)
      const jpeg = canvas.toDataURL('image/jpeg').split(',')[1]
      native.postMessage('frame:' + session.id + ':' + jpeg)
    }
    async function send(session, color) {
      frame(session, color)
      check(await next('ack') === 'ack:' + session.id, 'Expected one matching ACK')
    }
    async function startVideo() {
      const session = await begin()
      await send(session, 'red')
      const {stream} = await within(session.result, 'first frame')
      const track = stream?.getVideoTracks()[0]
      check(track?.readyState === 'live' && stream.getTracks().length === 1 && isProjected(track), 'Invalid video track')
      let ended = 0
      track.addEventListener('ended', () => ended++)
      return {...session, track, stream, ended:() => ended}
    }

    for (const [action, name] of [
      ['denied','NotAllowedError'], ['error','NotReadableError'],
      ['abort','AbortError'], ['oversize','NotReadableError'], ['invalid','NotReadableError']
    ]) {
      const session = await begin()
      if (action === 'abort') session.abort.abort()
      else if (action === 'oversize') frame(session, 'red', 641)
      else if (action === 'invalid') native.postMessage('frame:' + session.id + ':AAAA')
      else native.postMessage(action + ':' + session.id)
      check((await within(session.result, action)).error === name, 'Unexpected outcome: ' + action)
      await stopped(session)
      frame(session, 'blue') // Late frames must not be acknowledged or revive this request.
    }

    const active = await startVideo()
    check((await within(request(), 'concurrent')).error === 'InvalidStateError', 'Parallel request accepted')
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    document.body.append(video)
    video.srcObject = active.stream
    const playback = video.play()
    const sample = document.createElement('canvas')
    sample.width = sample.height = 1
    const pixel = sample.getContext('2d', {willReadFrequently:true})
    // A newly attached sink can miss the first captured frame. Keep painting
    // at the track cadence and verify actual playback, not just the ACKs.
    async function see(color, channel) {
      const deadline = performance.now() + 6000
      do {
        await send(active, color)
        await new Promise(resolve => setTimeout(resolve, 210))
        if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) continue
        pixel.drawImage(video, 0, 0, 1, 1)
        const rgba = pixel.getImageData(0, 0, 1, 1).data
        if (rgba[channel] > 180 && rgba[2-channel] < 65) return
      } while (performance.now() < deadline)
      throw new Error('No playback of ' + color)
    }
    await see('red', 0)
    await see('blue', 2)
    await within(playback, 'video.play')
    // With a settled display Android can go idle without a new image.
    for (let i = 0; i < 5; i++) {
      await new Promise(resolve => setTimeout(resolve, 2200))
      native.postMessage('ping:' + active.id)
      check(await next('pong') === 'pong:' + active.id, 'Missing heartbeat on a static display')
    }
    check(active.track.readyState === 'live', 'Static screen ended')
    native.postMessage('ended:' + active.id)
    await stopped(active)
    check(active.track.readyState === 'ended' && active.ended() === 1, 'Native stop did not end once')
    video.srcObject = null
    video.remove()

    const cancelled = await startVideo()
    cancelled.abort.abort()
    await stopped(cancelled)
    check(cancelled.track.readyState === 'ended' && cancelled.ended() === 1, 'Live abort did not end once')

    const local = await startVideo()
    stopVideo(local.track)
    await stopped(local)
    check(local.track.readyState === 'ended' && local.ended() === 0, 'Local stop re-entered ended handler')
    const other = canvas.captureStream(5).getVideoTracks()[0]
    check(!isProjected(other), 'Unrelated video marked as projection')
    stopVideo(other)
    check(other.readyState === 'ended', 'Fallback stop failed')

    const silent = await startVideo()
    await new Promise(resolve => setTimeout(resolve, 10500))
    await stopped(silent)
    check(silent.track.readyState === 'ended' && silent.ended() === 1, 'Lost bridge did not end')
    const last = await startVideo()
    window.dispatchEvent(new PageTransitionEvent('pagehide'))
    check(!canProject() && last.track.readyState === 'ended' && last.ended() === 1, 'Page exit left capture active')
    native.close()
  })
  assert.equal(blocked, 0, 'Unexpected request')
  assert.equal(errors, 0, 'Unexpected browser error')
  console.log('Projection bridge passed in Chromium with a test port and canvas video')
} finally {
  await browser.close()
}

await import('./controls.mjs')
