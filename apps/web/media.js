// Signaling is authorized by the room backend. Media flows directly between peers.
const RTC_CONFIG = {
  iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }],
  bundlePolicy: 'max-bundle'
}
const MIC = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
const CAMERA = { width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 24 } }
const DISPLAY = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 15, max: 30 } }
const MODES = {
  voice: 'Entrar por voz', video: 'Entrar com vídeo',
  live: 'Transmitir ao vivo', watch: 'Assistir à live'
}
const SOURCE = { camera: 'Câmera', screen: 'Tela', none: 'Áudio' }
const STATE = {
  new: 'Preparando', connecting: 'Conectando', connected: 'Conectado',
  disconnected: 'Interrompido', failed: 'Falha de conexão', closed: 'Encerrado'
}
const HEARTBEAT = 35000
const EXPIRE = 90000

function node(tag, parent, text, cls) {
  const el = document.createElement(tag)
  if (text != null) el.textContent = text
  if (cls) el.className = cls
  parent.append(el)
  return el
}
function button(parent, text, action, fn) {
  const el = node('button', parent, text)
  el.type = 'button'
  el.dataset.action = action
  el.addEventListener('click', fn)
  return el
}
function video(parent, stream, muted) {
  const el = node('video', parent)
  el.autoplay = el.playsInline = true
  el.muted = muted
  el.srcObject = stream
  return el
}
function stop(stream) {
  stream?.getTracks().forEach(track => track.stop())
}
function compatible(local, remote) {
  if (local === 'watch') return remote === 'live'
  if (local === 'live') return remote === 'watch'
  return remote === 'voice' || remote === 'video'
}
function mediaError(err) {
  switch (err.name) {
    case 'NotAllowedError': return 'A captura foi cancelada ou a permissão foi negada.'
    case 'NotFoundError': return 'O dispositivo de mídia solicitado não foi encontrado.'
    case 'NotReadableError': return 'O dispositivo está ocupado ou indisponível.'
    default: return 'Falha ao iniciar a captura. Confira o dispositivo e as permissões.'
  }
}

// Capture inbound counters on the receiving peer. Signaling alone never marks media received.
async function sample(p) {
  if (p.sampling || p.pc.connectionState === 'closed') return
  p.sampling = true
  try {
    const stats = await p.pc.getStats()
    let pair, audioBytes = 0, videoBytes = 0, frames = 0, samples = 0, sent = 0
    let lost = 0, jitter, fps, size, level
    const codecs = new Set()
    for (const r of stats.values()) {
      if (r.type === 'transport' && r.selectedCandidatePairId) pair = stats.get(r.selectedCandidatePairId)
      if (r.type === 'outbound-rtp') sent += r.bytesSent || 0
      if (r.type !== 'inbound-rtp') continue
      const codec = stats.get(r.codecId)?.mimeType?.split('/')[1]
      if (codec) codecs.add(codec)
      lost += r.packetsLost || 0
      if (r.kind === 'audio') {
        audioBytes += r.bytesReceived || 0
        samples += r.totalSamplesReceived || 0
        jitter = r.jitter
        level = r.audioLevel
      } else if (r.kind === 'video') {
        videoBytes += r.bytesReceived || 0
        frames += r.framesDecoded || 0
        fps = r.framesPerSecond
        if (r.frameWidth && r.frameHeight) size = r.frameWidth + '×' + r.frameHeight
      }
    }
    const now = performance.now()
    const bytes = audioBytes + videoBytes
    const metrics = ['ICE ' + p.pc.iceConnectionState]
    if (pair?.currentRoundTripTime != null) metrics.push('RTT ' + Math.round(pair.currentRoundTripTime * 1000) + ' ms')
    const path = pair && stats.get(pair.localCandidateId)?.candidateType
    if (path) metrics.push(path === 'relay' ? 'TURN' : 'P2P')
    if (p.last && now > p.last.now) {
      const rate = n => Math.round(Math.max(0, n) * 8 / (now - p.last.now))
      metrics.push('↓ ' + rate(bytes - p.last.bytes) + ' ↑ ' + rate(sent - p.last.sent) + ' kb/s')
    }
    p.last = { now, bytes, sent }
    if (audioBytes || videoBytes) metrics.push('Pacotes perdidos ' + lost)
    if (jitter != null) metrics.push('Jitter de voz ' + Math.round(jitter * 1000) + ' ms')
    if (size && p.source !== 'none') metrics.push(size)
    if (fps != null && p.source !== 'none') metrics.push(Math.round(fps) + ' fps')
    if (codecs.size) metrics.push([...codecs].join('/'))
    p.stats.textContent = metrics.join(' · ')
    Object.assign(p.stats.dataset, { bytes, audioBytes, videoBytes, samples, frames, sent })
    p.speaking.hidden = !(level > 0.04)
  } catch {
    p.stats.textContent = 'Diagnóstico indisponível'
  } finally {
    p.sampling = false
  }
}

export function createMedia({ root, userId, send, notify, label, canLive = false }) {
  let current = null
  let destroyed = false
  root.classList.add('bw-media')

  function idle() {
    root.replaceChildren()
    root.dataset.mode = 'idle'
    if (destroyed) return
    if (!window.isSecureContext || !window.RTCPeerConnection) {
      node('p', root, 'Chamadas exigem um ambiente seguro com WebRTC.')
      return
    }
    const actions = node('div', root, null, 'bw-controls')
    for (const [mode, text] of Object.entries(MODES)) {
      if (mode === 'live' && !canLive) continue
      if (mode !== 'watch' && !navigator.mediaDevices?.getUserMedia) continue
      button(actions, text, 'join', () => join(mode)).dataset.join = mode
    }
    node('p', root, 'Vídeo e live usam câmera e microfone. Assistir não abre seus dispositivos. Seu IP pode ficar visível aos participantes. Usamos STUN da Cloudflare, sem relay.')
  }

  function signal(c, to, type, data = {}) {
    return send(to, { type, mode: c.mode, session: c.session, source: c.source, ...data })
  }

  async function announce(c) {
    if (current !== c || c.starting || !c.registered) return
    try {
      await signal(c, null, 'hello')
      c.confirmed = Date.now()
      c.failures = 0
    } catch (error) {
      if (current !== c) return
      if (error?.code==='42501'||++c.failures >= 2) {
        notify('A conexão com a sala expirou. Entre de novo para continuar.')
        await leave()
      } else {
        notify('Sem confirmação da sala. Tentando reconectar.')
      }
    }
  }

  function waiting(c) {
    c.empty.hidden = c.peers.size !== 0
    c.empty.textContent = c.mode === 'live' ? 'Aguardando espectadores.' :
      c.mode === 'watch' ? 'Aguardando uma transmissão.' : 'Aguardando outra pessoa.'
  }

  function drop(c, p) {
    if (c.peers.get(p.id) !== p) return
    c.peers.delete(p.id)
    p.pc.onicecandidate = p.pc.ontrack = p.pc.onconnectionstatechange = null
    p.pc.close()
    if (p.video) p.video.srcObject = null
    stop(p.stream)
    p.card.remove()
    waiting(c)
  }

  function isCurrent(c, p) {
    return current === c && c.peers.get(p.id) === p
  }

  function setSource(p, value) {
    p.source = Object.hasOwn(SOURCE, value) ? value : 'none'
    if (!p.video) return
    p.origin.textContent = SOURCE[p.source]
    p.video.dataset.source = p.source
    p.video.hidden = p.source === 'none'
    if (p.full) p.full.hidden = p.video.hidden
  }

  function renderPeer(c, p, source) {
    p.card = node('article', c.grid, null, 'bw-peer')
    p.card.dataset.peer = p.id
    const name = label(p.id)
    const row = node('div', p.card, null, 'bw-row')
    node('strong', row, name)
    p.state = node('span', row)
    p.speaking = node('span', row, 'Microfone aberto')
    p.speaking.hidden = true
    if (c.mode !== 'live') {
      p.origin = node('span', row)
      p.video = video(p.card, p.stream, c.deaf)
      p.video.setAttribute('aria-label', 'Mídia de ' + name)
      const controls = node('div', p.card, null, 'bw-row')
      const volume = node('input', controls)
      Object.assign(volume, { type: 'range', min: '0', max: '1', step: '0.05', value: '1' })
      volume.setAttribute('aria-label', 'Volume de ' + name)
      volume.oninput = () => { p.video.volume = Number(volume.value) }
      const play = button(controls, 'Ativar reprodução', 'play', () => {
        p.video.play().catch(() => notify('O dispositivo não autorizou a reprodução.'))
      })
      play.hidden = true
      p.video.onplaying = () => { play.hidden = true }
      if (p.video.requestFullscreen) {
        p.full = button(controls, 'Tela inteira', 'fullscreen', () => {
          p.video.requestFullscreen().catch(() => notify('Tela inteira indisponível.'))
        })
      }
      p.pc.ontrack = ({ track }) => {
        if (!isCurrent(c, p)) return
        p.stream.addTrack(track)
        p.video.play().catch(() => { play.hidden = p.video.paused })
      }
    }
    setSource(p, source)
    p.stats = node('output', p.card)
    p.stats.setAttribute('aria-live', 'off')
    p.stats.setAttribute('aria-label', 'Diagnóstico de ' + name)
    waiting(c)
  }

  // One side owns offers for the lifetime of a pair. An exchange ID scopes trickle ICE
  // to one connection so that delayed candidates cannot affect a retry.
  function ownsOffer(c, id) {
    return c.mode === 'live' || (c.mode !== 'watch' && userId < id)
  }

  function failed(c, p) {
    if (!isCurrent(c, p)) return
    p.down ||= Date.now()
    p.state.textContent = 'Sinal interrompido'
  }

  function transmit(c, p, type, data = {}) {
    p.outgoing = p.outgoing.then(() => {
      if (!isCurrent(c, p)) return
      return signal(c, p.id, type, { target: p.session, exchange: p.exchange, ...data })
    }).catch(() => failed(c, p))
  }

  async function describe(c, p, offer) {
    const direction = c.mode === 'watch' ? 'recvonly' : c.mode === 'live' ? 'sendonly' : 'sendrecv'
    if (offer) {
      await p.pc.setRemoteDescription(offer)
    } else {
      for (const kind of ['audio', 'video']) p.pc.addTransceiver(kind, { direction })
    }
    const tracks = p.pc.getTransceivers()
    if (tracks.length !== 2 || tracks[0].receiver.track.kind !== 'audio' || tracks[1].receiver.track.kind !== 'video') {
      throw new Error('Formato de chamada incompatível')
    }
    for (const t of tracks) {
      t.direction = direction
      const kind = t.receiver.track.kind
      p.senders[kind] = t.sender
      if (c.mode !== 'watch') await t.sender.replaceTrack(c[kind])
    }
    if (!isCurrent(c, p)) return
    const description = offer ? await p.pc.createAnswer() : await p.pc.createOffer()
    await p.pc.setLocalDescription(description)
    transmit(c, p, 'description', { description: { type: description.type, sdp: description.sdp } })
    p.ready = true
    for (const candidate of p.pending) transmit(c, p, 'candidate', { candidate })
    p.pending.length = 0
  }

  function peer(c, id, msg, exchange, attempts = 0) {
    const p = {
      id, session: msg.session, exchange, attempts, pc: new RTCPeerConnection(RTC_CONFIG),
      stream: new MediaStream(), pending: [], senders: {}, outgoing: Promise.resolve(),
      seen: attempts && msg.seen || Date.now(), down: Date.now()
    }
    c.peers.set(id, p)
    renderPeer(c, p, msg.source)
    p.pc.onicecandidate = event => {
      if (!event.candidate || !isCurrent(c, p)) return
      const candidate = event.candidate.toJSON()
      if (!p.ready) p.pending.push(candidate)
      else transmit(c, p, 'candidate', { candidate })
    }
    p.pc.onconnectionstatechange = () => {
      const state = p.pc.connectionState
      p.card.dataset.state = state
      p.state.textContent = STATE[state] || state
      if (state === 'connected') {
        p.down = 0
        p.attempts = 0
      } else {
        p.down ||= Date.now()
      }
    }
    p.pc.onconnectionstatechange()
    return p
  }

  async function startOffer(c, id, msg, attempts = 0) {
    const p = peer(c, id, msg, crypto.randomUUID(), attempts)
    try {
      await describe(c, p)
    } catch {
      failed(c, p)
    }
  }

  async function handle(c, id, msg) {
    if (c !== current || id === userId || !id || !msg || !msg.session || c.blocked.has(id)) return
    let p = c.peers.get(id)
    if (msg.type === 'bye') {
      if (p?.session === msg.session) drop(c, p)
      return
    }
    if (msg.type !== 'hello' && msg.target !== c.session) return
    if (p && p.session !== msg.session) {
      if (msg.type !== 'hello') return
      drop(c, p)
      p = null
    }
    if (!compatible(c.mode, msg.mode)) return
    const owner = ownsOffer(c, id)
    if (msg.type === 'hello' || msg.type === 'welcome') {
      if (p) {
        p.seen = Date.now()
        setSource(p, msg.source)
        if (!owner || msg.type !== 'welcome' || !msg.retry) return
        if (p.down && Date.now() - p.down < 8000) return
        drop(c, p)
      }
      if (owner) await startOffer(c, id, msg, p ? p.attempts + 1 : 0)
      else if (msg.type === 'hello') await signal(c, id, 'welcome', { target: msg.session })
      return
    }
    if (!msg.exchange) return
    if (msg.type === 'description' && msg.description?.type === 'offer' && !owner) {
      if (p?.exchange === msg.exchange) return
      if (p) drop(c, p)
      p = peer(c, id, msg, msg.exchange, p ? p.attempts + 1 : 0)
      await describe(c, p, msg.description)
      return
    }
    if (!p || p.exchange !== msg.exchange) return
    if (msg.type === 'description' && owner && msg.description?.type === 'answer' && p.pc.signalingState === 'have-local-offer') {
      await p.pc.setRemoteDescription(msg.description)
    } else if (msg.type === 'candidate' && msg.candidate && p.pc.remoteDescription) {
      await p.pc.addIceCandidate(msg.candidate)
    }
  }

  function receive(id, msg) {
    const c = current
    if (!c || c.starting) return Promise.resolve()
    if (!c.registered) {
      if (c.early.length < 64) c.early.push([id, msg])
      return Promise.resolve()
    }
    // Ordered application of SDP and candidates per sender, independent of other members.
    const next = (c.incoming.get(id) || Promise.resolve()).then(() => handle(c, id, msg))
      .catch(() => {
        const p = c.peers.get(id)
        if (p && p.pc.connectionState !== 'connected') failed(c, p)
      })
      .finally(() => {
        if (c.incoming.get(id) === next) c.incoming.delete(id)
      })
    c.incoming.set(id, next)
    return next
  }

  function scan(c) {
    const now = Date.now()
    if (now - c.confirmed > EXPIRE) {
      notify('A sessão expirou. Entre novamente na chamada.')
      leave()
      return
    }
    for (const p of [...c.peers.values()]) {
      if (now - p.seen > EXPIRE) {
        drop(c, p)
        continue
      }
      sample(p)
      if (!p.down || now - p.down < 12000 || c.incoming.has(p.id)) continue
      if (p.attempts >= 3) {
        p.state.textContent = 'Sem conexão direta. Tente outra rede ou entre de novo.'
        continue
      }
      if (ownsOffer(c, p.id)) {
        drop(c, p)
        startOffer(c, p.id, p, p.attempts + 1).catch(() => notify('Falha ao reconectar.'))
      } else {
        p.down = now
        p.attempts++
        transmit(c, p, 'welcome', { retry: true })
      }
    }
  }

  function updateControls(c) {
    if (c.mode === 'watch') return
    c.audio.enabled = !c.muted && (!c.ptt || c.holding)
    c.mic.textContent = c.muted ? 'Ativar microfone' : 'Silenciar microfone'
    c.mic.setAttribute('aria-pressed', String(c.muted))
    c.hold.hidden = !c.ptt
    c.hold.disabled = c.muted
    c.hold.textContent = c.audio.enabled ? 'Falando' : 'Segure para falar'
    c.voiceMode.setAttribute('aria-pressed', String(c.ptt))
    c.camera.textContent = c.source === 'camera' ? 'Desligar câmera' : 'Ligar câmera'
    c.camera.disabled = c.capturing || c.source === 'screen'
    if (c.screen) {
      c.screen.textContent = c.source === 'screen' ? 'Parar transmissão da tela' : 'Compartilhar tela'
      c.screen.disabled = !!c.capturing
    }
    c.local.hidden = !c.video
    if ((c.preview.srcObject?.getVideoTracks()[0] || null) !== c.video) {
      c.preview.srcObject = c.video ? new MediaStream([c.video]) : null
    }
    c.notice.textContent = c.source === 'screen' ? 'Você está compartilhando a tela' : 'Sua câmera'
    c.notice.dataset.source = c.source
  }

  function changeVideo(c, track, source) {
    c.video?.stop()
    c.video = track
    c.source = source
    if (track) track.onended = () => {
      if (current === c && c.video === track) changeVideo(c, null, 'none')
    }
    for (const p of c.peers.values()) {
      p.senders.video?.replaceTrack(track).catch(() => failed(c, p))
    }
    updateControls(c)
    if (c.registered) announce(c)
  }

  async function capture(c, source) {
    if (current !== c || c.capturing || c.mode === 'watch') return
    if (c.source === source) {
      changeVideo(c, null, 'none')
      return
    }
    c.capturing = true
    updateControls(c)
    try {
      // Display capture must start inside the click gesture. No system audio is requested.
      const stream = source === 'screen'
        ? await navigator.mediaDevices.getDisplayMedia({ video: DISPLAY, audio: false })
        : await navigator.mediaDevices.getUserMedia({ video: CAMERA, audio: false })
      if (current !== c) return stop(stream)
      changeVideo(c, stream.getVideoTracks()[0], source)
    } catch (err) {
      if (current === c) notify(mediaError(err))
    } finally {
      c.capturing = false
      if (current === c) updateControls(c)
    }
  }

  function actions(c) {
    const controls = node('div', root, null, 'bw-controls')
    if (c.mode !== 'watch') {
      c.mic = button(controls, '', 'mic', () => {
        c.muted = !c.muted
        c.holding = false
        updateControls(c)
      })
      c.voiceMode = button(controls, 'Apertar para falar', 'ptt', () => {
        c.ptt = !c.ptt
        c.holding = false
        updateControls(c)
      })
      c.hold = button(controls, '', 'hold', () => {})
      const hold = active => {
        if (!c.ptt || c.holding === active) return
        c.holding = active
        updateControls(c)
      }
      c.hold.onpointerdown = event => {
        if (!event.isPrimary || event.button !== 0) return
        c.hold.setPointerCapture(event.pointerId)
        hold(true)
      }
      c.hold.onkeydown = event => {
        if (!['Space', 'Enter'].includes(event.code)) return
        event.preventDefault()
        hold(true)
      }
      c.hold.onpointerup = c.hold.onpointercancel = c.hold.onlostpointercapture =
        c.hold.onkeyup = c.hold.onblur = () => hold(false)
      window.addEventListener('blur', () => hold(false), { signal: c.abort.signal })
      document.addEventListener('visibilitychange', () => hold(false), { signal: c.abort.signal })
      c.camera = button(controls, '', 'camera', () => capture(c, 'camera'))
      if (navigator.mediaDevices.getDisplayMedia) {
        c.screen = button(controls, '', 'screen', () => capture(c, 'screen'))
      }
    }
    if (c.mode !== 'live') {
      const deaf = button(controls, 'Silenciar saída', 'deafen', () => {
        c.deaf = !c.deaf
        for (const p of c.peers.values()) p.video.muted = c.deaf
        deaf.textContent = c.deaf ? 'Ativar saída' : 'Silenciar saída'
        deaf.setAttribute('aria-pressed', String(c.deaf))
      })
      deaf.setAttribute('aria-pressed', 'false')
    }
    button(controls, c.mode === 'live' ? 'Encerrar live' : 'Sair', 'leave', leave)
    c.empty = node('p', root)
    c.grid = node('div', root, null, 'bw-grid')
    if (c.mode !== 'watch') {
      c.local = node('div', c.grid, null, 'bw-peer')
      c.notice = node('strong', c.local)
      c.preview = video(c.local, null, true)
      c.preview.setAttribute('aria-label', 'Prévia local')
      updateControls(c)
    }
    waiting(c)
  }

  async function join(mode) {
    if (current || destroyed || !Object.hasOwn(MODES, mode) || (mode === 'live' && !canLive)) return
    const c = {
      session: crypto.randomUUID(), mode, starting: true, registered: false,
      blocked: new Set(), peers: new Map(), incoming: new Map(), early: [], failures: 0, abort: new AbortController(),
      audio: null, video: null, source: 'none', deaf: false, muted: false, ptt: false, holding: false
    }
    current = c
    window.addEventListener('pagehide', leave, { once: true, signal: c.abort.signal })
    root.dataset.mode = 'joining'
    root.replaceChildren()
    const row = node('div', root, null, 'bw-controls')
    const progress = node('span', row, mode === 'watch' ? 'Entrando na sala…' : 'Aguardando permissão…')
    button(row, 'Cancelar', 'leave', leave)
    if (mode !== 'watch') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: MIC, video: mode === 'voice' ? false : CAMERA
        })
        if (current !== c) return stop(stream)
        c.audio = stream.getAudioTracks()[0]
        c.audio.onended = () => {
          if (current !== c) return
          notify('O microfone foi desconectado. A chamada foi encerrada.')
          leave()
        }
        const track = stream.getVideoTracks()[0]
        if (track) {
          c.video = track
          c.source = 'camera'
          track.onended = () => {
            if (current === c && c.video === track) {
              if (c.registered) changeVideo(c, null, 'none')
              else leave()
            }
          }
        }
      } catch (err) {
        if (current === c) {
          notify(mediaError(err))
          await leave()
        }
        return
      }
    }
    progress.textContent = 'Confirmando acesso à sala…'
    c.starting = false
    try {
      await signal(c, null, 'hello')
    } catch {
      if (current === c) {
        notify('Não foi possível entrar. Confira a conexão, sua permissão e a lotação da sala.')
        await leave()
      }
      return
    }
    if (c !== current) return
    c.registered = true
    c.confirmed = Date.now()
    root.dataset.mode = mode
    root.replaceChildren()
    actions(c)
    for (const [id, msg] of c.early) receive(id, msg)
    c.early.length = 0
    c.heartbeat = setInterval(() => announce(c), HEARTBEAT)
    c.monitor = setInterval(() => scan(c), 2000)
    window.addEventListener('online', () => announce(c), { signal: c.abort.signal })
  }

  async function leave() {
    const c = current
    if (!c) return
    current = null
    clearInterval(c.heartbeat)
    clearInterval(c.monitor)
    c.abort.abort()
    c.audio?.stop()
    c.video?.stop()
    if (c.preview) c.preview.srcObject = null
    for (const p of c.peers.values()) drop(c, p)
    idle()
    if (!c.starting) {
      try {
        await signal(c, null, 'bye')
      } catch {
        // Local media is already stopped. The server expires disconnected members.
      }
    }
  }

  function disconnect(id) {
    current?.blocked.add(id)
    const p = current?.peers.get(id)
    if (p) drop(current, p)
  }

  function destroy() {
    destroyed = true
    root.replaceChildren()
    return leave()
  }

  idle()
  return { join, leave, receive, disconnect, destroy }
}
