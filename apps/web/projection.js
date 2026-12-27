// Android transfers one port to the exact app origin, after the top-level
// module has loaded. A native WebView message can lack a source window and
// origin. Never accept another window, a child frame or a synthetic event.
const HOME = 'https://appassets.androidplatform.net/index.html'
const projected = new WeakSet()
let port, ready = false, current

function atHome() {
  return typeof window !== 'undefined' && window.self === window.top && window.location.href === HOME
}

export function canProject() {
  return ready && atHome() && typeof HTMLCanvasElement.prototype.captureStream === 'function' &&
    typeof createImageBitmap === 'function' && typeof crypto.randomUUID === 'function'
}

export function isProjected(track) {
  return projected.has(track)
}

export function stopVideo(track) {
  if (track && current?.track === track) finish(current, 'AbortError', false)
  else track?.stop()
}

function disconnect() {
  ready = false
  if (current) finish(current, 'NotReadableError')
  port?.close()
  port = null
}

function finish(s, reason, notify = true) {
  if (current !== s) return
  current = null
  clearTimeout(s.timer)
  s.signal?.removeEventListener('abort', s.cancel)
  const track = s.track
  if (track) {
    track.removeEventListener('ended', s.lost)
    track.stop()
  }
  if (s.canvas) s.canvas.width = s.canvas.height = 0
  try { port?.postMessage('stop:' + s.id) } catch { disconnect() }
  if (!s.started) s.reject(new DOMException('Captura de tela interrompida', reason))
  // stop() itself emits no ended event. Notify the call on a remote stop,
  // timeout or abort, but never re-enter a caller's local source switch.
  else if (notify) track.dispatchEvent(new Event('ended'))
}

function deadline(s, ms) {
  clearTimeout(s.timer)
  s.until = performance.now() + ms
  s.timer = setTimeout(() => finish(s, 'TimeoutError'), ms)
}

export function projectScreen(signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) throw new DOMException('Captura cancelada', 'AbortError')
    if (!canProject()) throw new DOMException('Captura indisponível', 'NotSupportedError')
    if (current) throw new DOMException('Captura em andamento', 'InvalidStateError')
    const s = { id:crypto.randomUUID(), signal, resolve, reject }
    s.cancel = () => finish(s, 'AbortError')
    s.lost = () => finish(s, 'NotReadableError', false)
    signal?.addEventListener('abort', s.cancel, { once:true })
    current = s
    deadline(s, 90000)
    try { port.postMessage('start:' + s.id) } catch { disconnect() }
  })
}

// Check the dimensions in the Android JPEG header before allocating a decoded
// image. Allow baseline and progressive frames, with no whitespace in base64.
function jpeg(data) {
  if (!data.length || data.length > 524288 || data.length % 4 || /[^A-Za-z0-9+/=]/.test(data))
    throw new Error()
  const raw = atob(data)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i)
  const word = i => bytes[i] * 256 + bytes[i+1]
  if (word(0) !== 0xffd8) throw new Error()
  for (let i = 2; i+4 <= bytes.length && bytes[i] === 255;) {
    const marker = bytes[i+1]
    const size = word(i+2)
    if (size < 2 || i+2+size > bytes.length || marker === 0xda) break
    if (marker === 0xc0 || marker === 0xc2) {
      const h = word(i+5), w = word(i+7)
      if (size >= 8 && w > 0 && h > 0 && w <= 640 && h <= 640)
        return new Blob([bytes], {type:'image/jpeg'})
      break
    }
    i += 2 + size
  }
  throw new Error()
}

async function draw(s, data) {
  if (s.busy) return finish(s, 'NotReadableError')
  s.busy = true
  try {
    const bitmap = await createImageBitmap(jpeg(data))
    try {
      if (current !== s) return
      if (!atHome() || performance.now() >= s.until) return finish(s, 'TimeoutError')
      const { width, height } = bitmap
      if (!width || !height || width > 640 || height > 640) throw new Error()
      const canvas = s.canvas ??= document.createElement('canvas')
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
      if (!s.track) {
        s.context = canvas.getContext('2d', {alpha:false})
        s.stream = canvas.captureStream(5)
        s.track = s.stream.getVideoTracks()[0]
        s.track.addEventListener('ended', s.lost)
        projected.add(s.track)
      }
      if (s.track.readyState !== 'live' || s.context.isContextLost?.()) throw new Error()
      s.context.drawImage(bitmap, 0, 0)
    } finally {
      bitmap.close()
    }
  } catch {
    return finish(s, 'NotReadableError')
  }
  if (current !== s) return
  s.busy = false
  deadline(s, 10000)
  try { port.postMessage('ack:' + s.id) } catch { return disconnect() }
  if (!s.started) {
    s.started = true
    s.resolve(s.stream)
  }
}

function receive({data}) {
  if (!port) return
  if (!atHome()) return shutdown()
  if (typeof data !== 'string') return
  if (!ready && data === 'ready') {
    ready = true
    window.dispatchEvent(new Event('blackwire-projection-ready'))
    return
  }
  const s = current
  if (!s) return
  if (data === 'ping:' + s.id && s.started && !s.busy) {
    if (performance.now() >= s.until) return finish(s, 'TimeoutError')
    // A new sender can attach after the only frame of a static surface.
    // Repaint locally on idle to refresh it without another native image.
    try {
      if (s.context.isContextLost?.()) throw new Error()
      if (s.track.enabled) s.context.drawImage(s.canvas, 0, 0)
    } catch { return finish(s, 'NotReadableError') }
    deadline(s, 10000)
    try { port.postMessage('pong:' + s.id) } catch { disconnect() }
    return
  }
  if (data === 'denied:' + s.id) return finish(s, 'NotAllowedError')
  if (data === 'error:' + s.id || data === 'ended:' + s.id) return finish(s, 'NotReadableError')
  const prefix = 'frame:' + s.id + ':'
  if (data.startsWith(prefix)) void draw(s, data.slice(prefix.length))
}

function attach(event) {
  if (!atHome() || !event.isTrusted || event.data !== 'blackwire-projection-v1' || event.ports.length !== 1) return
  if (event.source === null) {
    if (!['', 'null', location.origin].includes(event.origin)) return
  } else if (event.source !== window || event.origin !== location.origin) return
  window.removeEventListener('message', attach)
  port = event.ports[0]
  port.onmessage = receive
  port.onmessageerror = disconnect
  port.addEventListener('close', disconnect)
}

function shutdown() {
  window.removeEventListener('message', attach)
  ready = false
  if (current) finish(current, 'AbortError')
  disconnect()
}

if (atHome()) {
  window.addEventListener('message', attach)
  window.addEventListener('pagehide', shutdown, {once:true})
}
