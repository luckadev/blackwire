import {rateChoice,limitRate} from './rate.js'
import {videoChoice, pauseEncoding} from './receive.js'
import {canProject,projectScreen,stopVideo,isProjected} from './projection.js'
import {browserDisplay,qualityPanel,videoConstraints} from './quality.js'
import {cameraConstraints, cameraPanel, selectedCamera, swapVideo} from './camera.js'
import {audioPanel, bindTalk, voiceEntry, constraints, lockOutput, route, sendEnabled, swapInput} from './audio.js'

// Signaling is authorized by the room backend. Media flows directly between peers.
const RTC_CONFIG = {
  iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }],
  bundlePolicy: 'max-bundle'
}
const MODES = {
  voice: 'Entrar por voz', video: 'Entrar com vídeo',
  live: 'Transmitir ao vivo', watch: 'Assistir à live'
}
const SOURCE = { camera: 'Câmera', screen: 'Tela', none: 'Áudio' }
const STATE = {
  new: 'Preparando', connecting: 'Conectando', connected: 'Conectado',
  disconnected: 'Interrompido', failed: 'Falha de conexão', closed: 'Encerrado'
}
const JOIN_TIMEOUT = 15000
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
  el.addEventListener('keydown', e => {
    if (e.repeat && (e.key === 'Enter' || e.code === 'Space')) e.preventDefault()
  })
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
  stream?.getTracks().forEach(track => stopVideo(track))
}
function compatible(local, remote) {
  if (local === 'watch') return remote === 'live'
  if (local === 'live') return remote === 'watch'
  return remote === 'voice' || remote === 'video'
}
function mediaError(err) {
  switch (err.name) {
    case 'OverconstrainedError': return 'Dispositivo indisponível. Escolha outro ou volte ao padrão do sistema.'
    case 'NotAllowedError': return 'A captura foi cancelada ou a permissão foi negada.'
    case 'NotFoundError': return 'O dispositivo de mídia solicitado não foi encontrado.'
    case 'NotReadableError': return 'O dispositivo está ocupado ou indisponível.'
    default: return 'Falha ao iniciar a captura. Confira o dispositivo e as permissões.'
  }
}

// Only these aggregate counters and labels leave the RTCStatsReport. Candidate
// addresses, track identifiers, SDP and device details must stay out of diagnostics.
const CODEC = /^(audio|video)\/(opus|G722|PCMU|PCMA|iLBC|iSAC|VP8|VP9|H264|H265|AV1|AV1X)$/i
const DIRECT = new Set(['host', 'srflx', 'prflx'])
const valid = n => Number.isFinite(n) && n >= 0
const count = n => valid(n) ? n : 0

export function summarizeRtp(stats, now, previous, showVideo = true) {
  const codecs = new Set()
  const metrics = []
  let pair, jitter, remoteJitter, fps, size, level
  let lost, remoteLost, receiving = false, sending = false
  let audioBytes = 0, videoBytes = 0, frames = 0, samples = 0, sent = 0
  for (const r of stats.values()) {
    if (r.type === 'transport' && r.selectedCandidatePairId) pair = stats.get(r.selectedCandidatePairId)
    if (r.type === 'remote-inbound-rtp') {
      if (valid(r.packetsLost)) remoteLost = (remoteLost ?? 0) + r.packetsLost
      if (r.kind === 'audio' && valid(r.jitter)) remoteJitter = r.jitter
      continue
    }
    if (r.type !== 'inbound-rtp' && r.type !== 'outbound-rtp') continue
    const codec = CODEC.exec(stats.get(r.codecId)?.mimeType || '')
    if (codec) codecs.add(codec[2])
    if (r.type === 'outbound-rtp') {
      sending ||= valid(r.bytesSent)
      sent += count(r.bytesSent)
      continue
    }
    receiving ||= valid(r.bytesReceived)
    if (valid(r.packetsLost)) lost = (lost ?? 0) + r.packetsLost
    if (r.kind === 'audio') {
      audioBytes += count(r.bytesReceived)
      samples += count(r.totalSamplesReceived)
      jitter = r.jitter
      level = r.audioLevel
    } else if (r.kind === 'video') {
      videoBytes += count(r.bytesReceived)
      frames += count(r.framesDecoded)
      fps = r.framesPerSecond
      if (count(r.frameWidth) && count(r.frameHeight)) size = r.frameWidth + '×' + r.frameHeight
    }
  }
  if (pair) {
    if (valid(pair.currentRoundTripTime)) metrics.push('RTT ' + Math.round(pair.currentRoundTripTime * 1000) + ' ms')
    const local = stats.get(pair.localCandidateId)?.candidateType
    const remote = stats.get(pair.remoteCandidateId)?.candidateType
    if (local === 'relay' || remote === 'relay') metrics.push('TURN')
    else if (DIRECT.has(local) && DIRECT.has(remote)) metrics.push('P2P')
  }
  const bytes = audioBytes + videoBytes
  const next = { now, bytes: receiving ? bytes : undefined, sent: sending ? sent : undefined }
  if (previous && now > previous.now) {
    for (const [key, arrow] of [['bytes', '↓'], ['sent', '↑']]) {
      // Reset the baseline when a browser replaces a stream or clears counters.
      if (!valid(next[key]) || !valid(previous[key]) || next[key] < previous[key]) continue
      const rate = (next[key] - previous[key]) * 8 / (now - previous.now)
      metrics.push(arrow + ' ' + Math.round(rate) + ' kb/s')
    }
  }
  if (lost != null) metrics.push('Pacotes perdidos ' + lost)
  if (remoteLost != null) metrics.push('Perda no destino ' + remoteLost + ' pacotes')
  if (valid(jitter)) metrics.push('Jitter de voz ' + Math.round(jitter * 1000) + ' ms')
  if (valid(remoteJitter)) metrics.push('Jitter de voz no destino ' + Math.round(remoteJitter * 1000) + ' ms')
  if (showVideo && size) metrics.push(size)
  if (showVideo && valid(fps)) metrics.push(Math.round(fps) + ' fps')
  if (codecs.size) metrics.push([...codecs].join('/'))
  return {
    text: metrics.join(' · '), next, speaking: valid(level) && level > 0.04,
    counters: { bytes, audioBytes, videoBytes, samples, frames, sent }
  }
}

// Keep just one baseline inside this peer. Never expose report IDs or store
// RTCStatsReports, which may contain network addresses and other private data.
export function voiceWindow() {
  let previous
  return stats => {
    const last = previous
    previous = undefined
    let audio
    for (const row of stats.values()) {
      if (row.type !== 'inbound-rtp' || row.kind !== 'audio') continue
      if (audio) return ''
      audio = row
    }
    if (!audio?.id || !valid(audio.timestamp)) return ''
    const { id, timestamp, totalSamplesReceived, concealedSamples,
      jitterBufferDelay, jitterBufferEmittedCount, packetsDiscarded } = audio
    if (last?.id === id && timestamp < last.timestamp) {
      // An older snapshot must not move the baseline back and count an interval twice.
      previous = last
      return ''
    }
    previous = { id, timestamp, totalSamplesReceived, concealedSamples,
      jitterBufferDelay, jitterBufferEmittedCount, packetsDiscarded }
    if (!last || last.id !== id || timestamp <= last.timestamp || timestamp - last.timestamp > 8000) return ''

    const delta = key => valid(last[key]) && valid(previous[key]) && previous[key] >= last[key]
      ? previous[key] - last[key] : undefined
    const samples = delta('totalSamplesReceived')
    const replaced = delta('concealedSamples')
    const delay = delta('jitterBufferDelay')
    const emitted = delta('jitterBufferEmittedCount')
    const parts = []
    if (samples > 0 && replaced <= samples) {
      const ratio = 100 * replaced / samples
      const percent = ratio > 0 && ratio < 0.1 ? '<0,1' : (Math.round(ratio * 10) / 10).toString().replace('.', ',')
      parts.push('Amostras de voz substituídas ' + percent + '%')
    }
    if (emitted > 0 && valid(delay)) parts.push('Buffer de voz ' + Math.round(delay * 1000 / emitted) + ' ms')
    // A packet can arrive but miss its playout window. Don't add these to packetsLost.
    if (Number.isSafeInteger(packetsDiscarded) && Number.isSafeInteger(last.packetsDiscarded)) {
      const discarded = delta('packetsDiscarded')
      if (valid(discarded)) parts.push(discarded === 1 ? '1 pacote de voz descartado no intervalo' :
        discarded + ' pacotes de voz descartados no intervalo')
    }
    return parts.join(' · ')
  }
}

async function sample(p) {
  if (p.sampling || p.pc.connectionState === 'closed') return
  p.sampling = true
  try {
    const stats = await p.pc.getStats()
    if (p.pc.connectionState === 'closed') return
    const now = performance.now()
    p.observeFrames?.(stats, now)
    const result = summarizeRtp(stats, now, p.last, p.source !== 'none' && !p.stalled && !p.view?.paused())
    p.last = result.next
    p.stats.textContent = ['ICE ' + p.pc.iceConnectionState, result.text, p.voice(stats)].filter(Boolean).join(' · ')
    Object.assign(p.stats.dataset, result.counters)
    p.speaking.hidden = !result.speaking
  } catch {
    p.stats.textContent = 'Diagnóstico indisponível'
    p.last = null
    p.voice = voiceWindow()
    p.speaking.hidden = true
  } finally {
    p.sampling = false
  }
}

export function createMedia({ root, userId, send, notify, label, onCue = () => {}, voicePrefs = {}, canLive = false, checkLive, canPresent = () => false }) {
  const audioState = { input:'', output:'' }
  const quality = { camera:'balanced', screen:'balanced' }
  let panel, picture
  let current = null
  let destroyed = false
  root.classList.add('bw-media')

  function configure(call) {
    panel?.dispose()
    picture?.dispose()
    panel = audioPanel({root, call, state:audioState, changeInput, notify, explain:mediaError})
    picture = qualityPanel(root,call,quality)
  }

  function idle() {
    panel?.dispose()
    picture?.dispose()
    panel = picture = null
    root.replaceChildren()
    root.dataset.mode = 'idle'
    if (destroyed) return
    if (!window.isSecureContext || !window.RTCPeerConnection) {
      node('p', root, 'Chamadas exigem um ambiente seguro com WebRTC.')
      return
    }
    if (navigator.mediaDevices?.getUserMedia) voiceEntry(root, voicePrefs)
    const actions = node('div', root, null, 'bw-controls')
    for (const [mode, text] of Object.entries(MODES)) {
      if (mode === 'live' && !canLive) continue
      if (mode !== 'watch' && !navigator.mediaDevices?.getUserMedia) continue
      const short = {voice:'Voz',video:'Vídeo',live:'Iniciar live',watch:'Assistir'}
      const enter = button(actions, short[mode], 'join', () => join(mode))
      enter.dataset.join = mode
      enter.title = text
      enter.setAttribute('aria-label', text)
    }
    node('p', root, 'Vídeo e live usam câmera e microfone. Assistir não abre seus dispositivos. Seu IP pode ficar visível aos participantes. Usamos STUN da Cloudflare, sem relay.')
    configure(null)
  }

  function signal(c, to, type, data = {}) {
    return send(to, { type, mode: c.mode, session: c.session, source: c.source, ...data })
  }

  async function register(c, data) {
    await signal(c, null, 'hello', data)
    if (current === c) return
    // A delayed registration can reach the service after our first bye.
    // Clean up only this session. Never restore its local capture or peers.
    try {
      await signal(c, null, 'bye')
    } catch {
      // Offline or permission lost. The service expires inactive sessions.
    }
    // An older hello can also supersede a fresh session in the same room.
    if (current?.registered) announce(current, true)
  }

  function active(c) {
    if (!c || current !== c || !c.registered || destroyed) return false
    // A suspended WebView can wake up after its lease has already elapsed.
    if (Date.now() - c.confirmed < EXPIRE) return true
    notify('A sessão expirou. Entre novamente na chamada.')
    leave()
    return false
  }

  function announce(c, resumed = false) {
    if (!active(c)) return Promise.resolve(false)
    // Coalesce duplicate online events, but never discard a newer camera state.
    if (c.pendingHello) {
      if (resumed && !c.resuming) c.repeatResume = true
      return c.pendingHello
    }
    const source = c.source
    c.resuming = resumed
    c.pendingHello = renew(c, resumed).finally(() => {
      c.pendingHello = null
      if (current !== c) return
      const repeat = c.repeatResume
      c.repeatResume = false
      if (repeat || c.source !== source) announce(c, repeat)
    })
    return c.pendingHello
  }

  async function renew(c, resumed) {
    try {
      await register(c, resumed ? { resumed: true } : {})
      if (!active(c)) return false
      c.confirmed = Date.now()
      c.failures = 0
      if (resumed) {
        // Let a returning network retry failed pairs without replacing healthy ones.
        for (const p of c.peers.values()) {
          if (p.down) p.attempts = 0
        }
        scan(c)
      }
      return true
    } catch (error) {
      if (current !== c) return false
      if (error?.code === '42501' || ++c.failures >= 2) {
        notify('A conexão com a sala expirou. Entre de novo para continuar.')
        leave()
      } else {
        notify('Sem confirmação da sala. Tentando reconectar.')
      }
      return false
    }
  }

  // The room controller calls this after revalidating membership and signaling.
  // It never enters a room or reopens a capture device.
  function resume() {
    return announce(current, true)
  }

  function waiting(c) {
    c.empty.hidden = c.peers.size !== 0
    c.empty.textContent = c.mode === 'live' ? 'Aguardando espectadores.' :
      c.mode === 'watch' ? 'Aguardando uma transmissão.' : 'Aguardando outra pessoa.'
  }

  function drop(c, p) {
    if (c.peers.get(p.id) !== p) return
    c.peers.delete(p.id)
    p.view?.dispose()
    p.rate?.dispose()
    p.releaseVideo?.()
    p.pc.onicecandidate = p.pc.ontrack = p.pc.onconnectionstatechange = null
    p.pc.close()
    // Invalidate any pending output switch before detaching the players.
    if (p.audio) lockOutput(p)
    for (const player of [p.audio,p.video]) {
      if (!player) continue
      player.muted = true
      player.pause()
      stop(player.srcObject)
      player.srcObject = null
    }
    p.card.remove()
    waiting(c)
  }

  function isCurrent(c, p) {
    return current === c && c.peers.get(p.id) === p
  }

  function setSource(p, value) {
    const source = Object.hasOwn(SOURCE, value) ? value : 'none'
    if (p.source !== source) p.resetFrames?.()
    p.source = source
    p.refreshVideo?.()
  }

  function renderPeer(c, p, source) {
    p.card = node('article', c.grid, null, 'bw-peer')
    p.card.dataset.peer = p.id
    const name = label(p.id)
    const row = node('div', p.card, null, 'bw-row')
    node('strong', row, name)
    p.state = node('span', row)
    p.speaking = node('span', row, 'Falando')
    p.speaking.hidden = true
    if (c.mode !== 'live') {
      p.origin = node('span', row)
      // An inactive video transceiver may never produce its first frame.
      // Audio must be playable even while the remote camera has sent nothing.
      p.audio = node('audio', p.card)
      p.audio.muted = true
      // A reconnect replaces the player. Restore this listener's mix before playback.
      p.audio.volume = c.volumes.get(p.id) ?? 1
      p.audio.setAttribute('aria-label', 'Áudio de ' + name)
      p.video = video(p.card, null, true)
      route(c,p,audioState.output).then(ok => {
        if (ok === false && isCurrent(c,p) && !p.routed) panel?.outputError?.()
      })
      p.video.setAttribute('aria-label', 'Mídia de ' + name)
      const controls = node('div', p.card, null, 'bw-row')
      const volume = node('input', controls)
      Object.assign(volume, { type: 'range', min: '0', max: '1', step: '0.05', value: String(p.audio.volume) })
      volume.setAttribute('aria-label', 'Volume de ' + name)
      volume.oninput = () => {
        if (!isCurrent(c, p)) return
        p.audio.volume = Number(volume.value)
        c.volumes.set(p.id, p.audio.volume)
      }
      const blocked = new Set()
      const play = button(controls, 'Ativar reprodução', 'play', () => {
        if (!isCurrent(c,p)) return
        for (const player of blocked) startPlayer(player,true)
      })
      play.hidden = true
      function syncPlayer(player) {
        if (!isCurrent(c,p)) return
        if (!player.hidden && player.paused && player.srcObject?.active) blocked.add(player)
        else blocked.delete(player)
        if (!blocked.size && document.activeElement === play) volume.focus()
        play.hidden = !blocked.size
        if (play.hidden) return
        const text = blocked.size > 1 ? 'Ativar reprodução' :
          blocked.has(p.audio) ? 'Retomar áudio' : 'Retomar vídeo'
        play.textContent = text
        play.setAttribute('aria-label', text + ' de ' + name)
      }
      // A system interruption can pause a previously playing stream without
      // rejecting play(). Offer a user gesture. Never unmute or change sinks.
      p.audio.onpause = p.audio.onplaying = () => syncPlayer(p.audio)
      p.syncVideo = () => syncPlayer(p.video)
      p.video.onpause = p.video.onplaying = p.syncVideo
      function startPlayer(player, manual = false) {
        const stream = player.srcObject
        player.play().then(() => {
          if (player.srcObject === stream) syncPlayer(player)
        }).catch(() => {
          if (!isCurrent(c,p) || player.srcObject !== stream || !player.paused) return
          syncPlayer(player)
          if (manual) notify('O dispositivo não autorizou a reprodução.')
        })
      }
      if (p.video.requestFullscreen) {
        p.full = button(controls, 'Tela inteira', 'fullscreen', () => {
          p.video.requestFullscreen().catch(() => notify('Tela inteira indisponível.'))
        })
      }
      const control = button(controls, '', 'receive-video', () => {})
      const retry = button(controls,'Tentar retomar vídeo','retry-video',() => {})
      const status = node('p', p.card)
      status.setAttribute('role','status')
      const preference = {
        name, peer:p,
        current:() => isCurrent(c,p) && active(c) && Date.now()-p.seen < EXPIRE,
        send:data => transmit(c,p,'welcome',data)
      }
      p.view = videoChoice({...preference,control,retry,status,choices:c.pausedViews})
      const rateStatus = node('p',p.card)
      rateStatus.setAttribute('role','status')
      p.rate = rateChoice({
        ...preference, status:rateStatus, choices:c.lowViews,
        control:button(controls,'Limitar a 12 fps','limit-video',()=>{}),
        retry:button(controls,'Repetir ajuste','retry-rate',()=>{})
      })
      // The video transceiver outlives screen and camera changes. Detach the
      // player on stop even when the remote receiver track remains live.
      const element = p.video
      let remoteVideo
      // replaceTrack(null) may leave the remote track live and unmuted.
      // Detect a lost stop message even if audio and signaling still work.
      let lastCount, lastProgress
      p.resetFrames = () => {
        lastCount = undefined
        lastProgress = performance.now()
        p.stalled = false
      }
      p.observeFrames = (stats, now) => {
        if (!isCurrent(c,p) || p.source === 'none' || !remoteVideo) return
        let frames = 0
        for (const r of stats.values()) {
          if (r.type !== 'inbound-rtp' || r.kind !== 'video') continue
          // framesReceived still advances when the player is detached.
          frames += count(r.framesReceived ?? r.framesDecoded ?? r.bytesReceived)
        }
        const advanced = frames > (lastCount ?? 0)
        lastCount = frames
        if (advanced) lastProgress = now
        const stale = now - lastProgress >= 6000
        if ((p.stalled && advanced) || (!p.stalled && stale)) {
          p.stalled = stale
          p.refreshVideo()
        }
      }
      function clearVideo() {
        if (document.fullscreenElement === element) document.exitFullscreen?.().catch(() => {})
        if (document.pictureInPictureElement === element) document.exitPictureInPicture?.().catch(() => {})
        element.hidden = true
        element.pause()
        if (element.srcObject) element.srcObject = null
        if (p.full) p.full.hidden = true
      }
      p.releaseVideo = () => {
        if (remoteVideo) {
          remoteVideo.onmute = remoteVideo.onunmute = remoteVideo.onended = null
          remoteVideo.stop()
          remoteVideo = null
        }
        clearVideo()
      }
      p.refreshVideo = () => {
        if (!isCurrent(c, p)) return
        p.view.sync()
        p.rate.sync()
        const paused = p.view.paused()
        const playable = !paused && !p.stalled && p.source !== 'none' && remoteVideo?.readyState === 'live' && !remoteVideo.muted
        const source = playable ? p.source : 'none'
        p.origin.textContent = paused ? 'Vídeo pausado aqui' : source === 'none' && p.source !== 'none' ? 'Aguardando vídeo' : SOURCE[source]
        element.dataset.source = source
        if (!playable) clearVideo()
        else {
          element.hidden = false
          if (p.full) p.full.hidden = false
          if (element.srcObject?.getVideoTracks()[0] !== remoteVideo) {
            element.srcObject = new MediaStream([remoteVideo])
            startPlayer(element)
          }
        }
        p.syncVideo()
      }
      p.pc.ontrack = ({ track }) => {
        if (!isCurrent(c, p)) return
        if (track.kind === 'video') {
          if (remoteVideo !== track) {
            p.releaseVideo()
            remoteVideo = track
            p.resetFrames()
            track.onmute = track.onunmute = track.onended = p.refreshVideo
          }
          p.refreshVideo()
          return
        }
        if (p.audio.srcObject?.getTracks().includes(track)) return
        stop(p.audio.srcObject)
        p.audio.srcObject = new MediaStream([track])
        startPlayer(p.audio)
      }
    }
    setSource(p, source)
    p.voice = voiceWindow()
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

  function failed(c, p, signaling = false) {
    if (!isCurrent(c, p)) return
    // Failed signaling alone must not reset a still-connected media path.
    if (!signaling || p.pc.connectionState !== 'connected') p.down ||= Date.now()
    p.state.textContent = signaling ? 'Sinalização interrompida' : 'Falha de mídia'
  }

  function transmit(c, p, type, data = {}) {
    p.outgoing = p.outgoing.then(() => {
      if (!isCurrent(c, p)) return
      return signal(c, p.id, type, { target: p.session, exchange: p.exchange, ...data }).then(() => {
        if (isCurrent(c,p) && p.pc.connectionState === 'connected') p.state.textContent = STATE.connected
      })
    }).catch(error => {
      if (!isCurrent(c,p)) return
      if (error?.code === '42501') drop(c,p)
      else failed(c,p,true)
    })
  }

  // A reconnect creates a new encoder. Apply the receiver's hint before
  // completing the offer/answer pair, then confirm via the normal revision.
  async function initialPreference(c, p, message) {
    if (c.mode !== 'watch' && message.videoControl === true && message.videoPaused === true &&
        p.lastView === 0 && isCurrent(c,p) && active(c)) await pauseEncoding(p,true)
    if (c.mode !== 'watch' && message.videoControl === true && message.videoRate === true &&
        message.videoLow === true && p.lastRate === 0 && isCurrent(c,p) && active(c)) await limitRate(p,true)
    return isCurrent(c,p) && active(c)
  }

  async function describe(c, p, request) {
    const offer = request?.description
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
      if (kind === 'audio' && c.swapTask) await c.swapTask
      while (kind === 'video' && c.videoTask) await c.videoTask
      if (!isCurrent(c,p)) return
      p.senders[kind] = t.sender
      if (c.mode === 'watch') continue
      if (kind === 'video') {
        p.initialVideo = t.sender.replaceTrack(c.video)
        try { await p.initialVideo } finally { p.initialVideo = null }
      } else await t.sender.replaceTrack(c.audio)
    }
    if (!isCurrent(c, p)) return
    if (offer && !(await initialPreference(c,p,request))) return
    const description = offer ? await p.pc.createAnswer() : await p.pc.createOffer()
    await p.pc.setLocalDescription(description)
    p.requestedPause = p.view?.paused() === true
    p.requestedLow = p.rate?.low() === true
    transmit(c, p, 'description', { videoControl:true, videoPaused:p.requestedPause,
      videoRate:true, videoLow:p.requestedLow,
      canLimitVideo:typeof p.senders.video?.setParameters === 'function',
      description:{ type:description.type, sdp:description.sdp } })
    p.ready = true
    for (const candidate of p.pending) transmit(c, p, 'candidate', { candidate })
    p.pending.length = 0
  }

  function peer(c, id, msg, exchange, attempts = 0, seen = Date.now()) {
    const p = {
      videoControl:msg.videoControl === true, lastView:0,
      videoRate:msg.videoRate === true, canLimitVideo:msg.canLimitVideo === true, lastRate:0,
      id, session: msg.session, exchange, attempts, pc: new RTCPeerConnection(RTC_CONFIG),
      pending: [], senders: {}, outgoing: Promise.resolve(),
      seen, down: Date.now()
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
      p.rate?.sync()
      if (state === 'connected') {
        if (!p.announced && isCurrent(c,p)) {
          p.announced = true
          onCue('connected')
        }
        p.view?.connected()
        p.rate?.connected()
        p.down = 0
        p.attempts = 0
      } else {
        p.down ||= Date.now()
      }
    }
    p.pc.onconnectionstatechange()
    return p
  }

  async function startOffer(c, id, msg, attempts = 0, seen = Date.now()) {
    const p = peer(c, id, msg, crypto.randomUUID(), attempts, seen)
    try {
      await describe(c, p)
    } catch {
      failed(c, p)
    }
  }

  async function handle(c, id, msg) {
    if (!active(c) || id === userId || !id || !msg || !msg.session || c.blocked.has(id)) return
    // A queued offer can outlive a roster update, including while joining.
    if (c.mode === 'watch' && msg.type !== 'bye' && !canPresent(id)) return
    let p = c.peers.get(id)
    if (msg.type === 'bye') {
      if (p?.session === msg.session) drop(c, p)
      return
    }
    if (msg.type !== 'hello' && msg.target !== c.session) return
    // A directed preference cannot register a peer, update its camera source,
    // renew a session, trigger a retry or modify another recipient's sender.
    const controls = msg.type === 'welcome' ?
      ['videoView','videoReceipt','videoRateRequest','videoRateReceipt'].filter(key=>key in msg) : []
    if (controls.length) {
      if (controls.length !== 1) return
      if (!p || !p.videoControl || Date.now()-p.seen >= EXPIRE || p.session !== msg.session || msg.exchange !== p.exchange ||
          msg.retry || msg.resumed || !compatible(c.mode,msg.mode)) return
      if ('videoReceipt' in msg) return p.view?.acknowledge(msg.videoReceipt)
      if ('videoRateReceipt' in msg || 'videoRateRequest' in msg) {
        if (!p.videoRate) return
        if ('videoRateReceipt' in msg) return p.rate?.acknowledge(msg.videoRateReceipt)
        const req = msg.videoRateRequest
        if (c.mode === 'watch' || !Number.isSafeInteger(req?.revision) ||
            req.revision <= p.lastRate || typeof req.low !== 'boolean') return
        p.lastRate = req.revision
        const ok = await limitRate(p,req.low)
        if (isCurrent(c,p) && active(c) && Date.now()-p.seen < EXPIRE) transmit(c,p,'welcome',{
          videoRateReceipt:{revision:req.revision,low:req.low,ok}
        })
        return
      }
      const view = msg.videoView
      if (c.mode === 'watch' || !Number.isSafeInteger(view?.revision) ||
          view.revision <= p.lastView || typeof view.pause !== 'boolean') return
      p.lastView = view.revision
      const ok = await pauseEncoding(p, view.pause)
      if (isCurrent(c,p) && active(c) && Date.now()-p.seen < EXPIRE) transmit(c,p,'welcome',{
        videoReceipt:{revision:view.revision,pause:view.pause,ok}
      })
      return
    }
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
        if (msg.type === 'hello' && msg.resumed) {
          transmit(c, p, 'welcome', { resumed: true })
          return
        }
        if (!owner || msg.type !== 'welcome' || !msg.retry || msg.exchange !== p.exchange) return
        if (p.down && Date.now() - p.down < 8000) return
        drop(c, p)
      }
      if (owner) await startOffer(c, id, msg, p ? p.attempts + 1 : 0)
      else if (msg.type === 'hello') await signal(c, id, 'welcome', { target: msg.session })
      else if (msg.resumed && msg.exchange) {
        // The offerer retained its connection while this endpoint lost the pair.
        await signal(c, id, 'welcome', { target: msg.session, exchange: msg.exchange, retry: true })
      }
      return
    }
    if (!msg.exchange) return
    if (msg.type === 'description' && msg.description?.type === 'offer' && !owner) {
      if (p?.exchange === msg.exchange) return
      if (p) drop(c, p)
      p = peer(c, id, msg, msg.exchange, p ? p.attempts + 1 : 0)
      await describe(c, p, msg)
      return
    }
    if (!p || p.exchange !== msg.exchange) return
    if (msg.type === 'description' && owner && msg.description?.type === 'answer' && p.pc.signalingState === 'have-local-offer') {
      p.videoControl = msg.videoControl === true
      p.videoRate = msg.videoRate === true
      p.canLimitVideo = msg.canLimitVideo === true
      if (await initialPreference(c,p,msg)) await p.pc.setRemoteDescription(msg.description)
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
    if (!active(c)) return
    const now = Date.now()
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
        startOffer(c, p.id, p, p.attempts + 1, p.seen).catch(() => notify('Falha ao reconectar.'))
      } else {
        p.down = now
        p.attempts++
        transmit(c, p, 'welcome', { retry: true })
      }
    }
  }

  function updateControls(c) {
    if (c.mode === 'watch') return
    c.audio.enabled = sendEnabled(c)
    c.mic.textContent = c.muted ? 'Ativar microfone' : 'Silenciar microfone'
    c.mic.setAttribute('aria-pressed', String(c.muted))
    c.hold.hidden = !c.ptt
    c.mic.disabled = !!c.changingInput && c.muted
    c.voiceMode.disabled = !!c.changingInput
    c.hold.disabled = c.muted || !!c.changingInput
    const hintKey = c.shortcut ? ' · ' + c.shortcut : ''
    c.hold.textContent = (c.audio.enabled ? 'Microfone aberto' : 'Segure para falar') + hintKey
    c.hold.setAttribute('aria-keyshortcuts', 'Space Enter' + (c.shortcut ? ' ' + c.shortcut : ''))
    c.voiceMode.setAttribute('aria-pressed', String(c.ptt))
    const request = c.capturing
    const pending = request && !request.cancelled && (!request.choice || request.attaching)
    const askCamera = pending && request.source === 'camera'
    const askScreen = pending && request.source === 'screen'
    const stopCamera = askScreen && c.source === 'camera' && !request.attaching && !c.videoTask
    const busy = !!(request || c.videoTask)
    c.camera.textContent = askCamera ? (request.attaching ? 'Desligar câmera' : 'Cancelar pedido de câmera') :
      c.source === 'camera' ? 'Desligar câmera' : 'Ligar câmera'
    c.camera.disabled = c.source === 'screen' || (busy && !askCamera && !stopCamera)
    if (c.screen) {
      c.screen.textContent = askScreen ? (request.attaching ? 'Parar transmissão da tela' : 'Cancelar pedido de tela') :
        c.source === 'screen' ? 'Parar transmissão da tela' : 'Compartilhar tela'
      c.screen.disabled = busy && !askScreen
    }
    const hint = request?.cancelled ? 'Vídeo desligado. Concluindo a troca…' :
      pending && request.attaching ? 'Preparando o envio de vídeo…' :
      stopCamera ? 'A câmera continua ligada. Desligá-la também cancela o pedido de tela.' :
      pending ? 'Aguardando permissão do sistema.' : ''
    if (c.requestHint.textContent !== hint) c.requestHint.textContent = hint
    c.requestHint.hidden = !hint
    c.local.hidden = !c.video || !!request?.attaching
    // Rendering our own projection would recursively include the preview.
    const hide = (c.source === 'camera' && c.hidePreview) || isProjected(c.video)
    const shown = hide || c.local.hidden ? null : c.video
    c.preview.hidden = !!hide
    c.previewButton.hidden = c.source !== 'camera' || !c.video
    c.previewButton.textContent = hide ? 'Mostrar prévia' : 'Ocultar prévia'
    if ((c.preview.srcObject?.getVideoTracks()[0] || null) !== shown) {
      c.preview.srcObject = shown ? new MediaStream([shown]) : null
    }
    c.notice.textContent = c.source === 'screen' ? 'Você está compartilhando a tela' :
      hide ? 'Câmera ligada · prévia oculta' : 'Sua câmera'
    c.notice.dataset.source = c.source
    c.syncCamera()
    picture?.sync()
  }

  function onMicEnded(c,track) {
    track.onended = () => {
      if (current !== c || c.audio !== track) return
      notify('O microfone foi desconectado. A chamada foi encerrada.')
      leave()
    }
  }

  async function changeInput(c,id) {
    if (!active(c) || c.mode === 'watch' || c.changingInput) return false
    c.changingInput=true
    c.releaseTalk()
    updateControls(c)
    const previous = c.audio
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio:constraints(id), video:false })
      if (!active(c)) { stop(stream); return false }
      const next = stream.getAudioTracks()[0]
      if (!next) { stop(stream); return false }
      c.swapTask = swapInput(c,next)
      const result = await c.swapTask
      if (current !== c) return false
      if (result === 'unsafe') {
        notify('A troca de microfone falhou. A chamada foi encerrada para proteger o áudio.')
        leave()
        return false
      }
      if (result === 'ok') onMicEnded(c,next)
      updateControls(c)
      return result === 'ok'
    } finally {
      c.swapTask=null
      c.changingInput=false
      if (current === c) {
        if (c.audio === previous && !c.ptt && !c.muted) {
          c.muted = true
          notify('A troca falhou. O microfone anterior ficou silenciado.')
        }
        updateControls(c)
      }
    }
  }

  async function changeVideo(c, track, source, request) {
    if (!active(c) || c.mode === 'watch' || c.videoTask) {
      stopVideo(track)
      return false
    }
    // Attaching a source may wait on several senders. The new track stays
    // disabled until all of them accept it. An ended source is never revived.
    const ended = () => {
      if (current !== c || c.capturing !== request) return
      request.cancelled = true
      updateControls(c)
    }
    if (request) {
      request.attaching = true
      c.source = 'none'
      track.addEventListener('ended',ended,{once:true})
    }
    c.videoTask = swapVideo(c,track,() => active(c) && !request?.cancelled)
    updateControls(c)
    const ok = await c.videoTask
    c.videoTask = null
    if (request) track.removeEventListener('ended',ended)
    if (!active(c)) return false
    if (request?.cancelled) {
      // Detach only after the outstanding replacements settle. Do not leave
      // a live voice conversation for an intentional video cancellation.
      await changeVideo(c,null,'none')
      return false
    }
    if (!ok || (track && track.readyState !== 'live')) {
      notify('Falha ao trocar a fonte de vídeo. A chamada foi encerrada por segurança.')
      leave()
      return false
    }
    c.source = source
    if (track && source === 'camera') onCue('video')
    if (track) track.onended = () => {
      if (current === c && c.video === track) changeVideo(c, null, 'none')
    }
    updateControls(c)
    announce(c)
    return true
  }

  function cancelRequest(c,source) {
    const request = c.capturing
    if (!request || request.cancelled || (request.choice && !request.attaching)) return
    if (request.attaching) {
      if (request.source !== source) return
      request.cancelled = true
      stopVideo(c.video)
      updateControls(c)
      return
    }
    // A browser may leave the native dialog open. Invalidate its result
    // before stopping the old source so a late grant can never be published.
    const cut = source === 'camera' && request.source === 'screen' && c.source === 'camera'
    if (request.source !== source && !cut) return
    c.capturing = null
    request.projection?.abort()
    if (cut) changeVideo(c,null,'none')
    else updateControls(c)
    const message = cut ? 'Câmera desligada. Pedido de tela cancelado.' :
      c.source === 'camera' ? 'Pedido de tela cancelado. A câmera continua ligada.' :
      'Pedido cancelado. O vídeo continua desligado.'
    notify(message + ' Feche o seletor do sistema se ainda estiver aberto.')
  }

  async function capture(c, source, choice) {
    if (!active(c) || c.mode === 'watch') return
    if (c.capturing) {
      if (!choice) cancelRequest(c,source)
      return
    }
    if (c.videoTask) return
    if (choice && (source !== 'camera' || c.source !== 'camera')) return
    if (!choice && c.source === source) {
      await changeVideo(c, null, 'none')
      return
    }
    const request = {source,choice:!!choice,attaching:false,cancelled:false}
    c.capturing = request
    try {
      if (choice) {
        // The old track stops synchronously. Allow cancellation while senders
        // detach, but wait for every sender before requesting another camera.
        const released = changeVideo(c,null,'none')
        c.cancelCamera = () => {
          if (current !== c || request !== c.capturing) return
          c.capturing = c.cancelCamera = null
          updateControls(c)
          if (!c.camera.disabled) c.camera.focus()
          notify('Troca cancelada. O vídeo continua desligado.')
        }
        updateControls(c)
        if (!await released || !active(c)) return
        if (request !== c.capturing) {
          if (document.activeElement === document.body) c.camera.focus()
          return
        }
      } else updateControls(c)
      // Start display capture inside the click gesture. Never request system audio.
      let stream
      if (source === 'screen' && canProject()) {
        request.projection = new AbortController()
        stream = await projectScreen(request.projection.signal)
      } else if (source === 'screen') {
        if (!browserDisplay()) throw new DOMException('Tela indisponível','NotSupportedError')
        stream = await navigator.mediaDevices.getDisplayMedia({ video: videoConstraints('screen',quality.screen), audio: false })
      } else {
        stream = await navigator.mediaDevices.getUserMedia({ video: cameraConstraints(videoConstraints('camera',quality.camera),choice), audio: false })
      }
      if (request !== c.capturing || !active(c)) return stop(stream)
      // The permission request is over. Hide its cancel button immediately,
      // including while an asynchronous sender is still attaching the track.
      if (choice) {
        c.cancelCamera = null
        c.syncCamera()
      }
      const track = stream.getVideoTracks()[0]
      if (!selectedCamera(track,choice) || stream.getTracks().length !== 1) {
        stop(stream)
        notify('A fonte de vídeo escolhida não está disponível.')
        return
      }
      if (await changeVideo(c,track,source,request) && choice) notify('Câmera trocada.')
    } catch (err) {
      if (current === c && request === c.capturing)
        notify(mediaError(err) + (choice ? ' O vídeo continua desligado.' : ''))
    } finally {
      if (current === c && request === c.capturing) {
        c.capturing = c.cancelCamera = null
        updateControls(c)
        if (choice && document.activeElement === document.body) c.camera.focus()
      }
    }
  }

  function actions(c) {
    const controls = node('div', root, null, 'bw-controls')
    if (c.mode !== 'watch') {
      c.mic = button(controls, '', 'mic', () => {
        c.releaseTalk()
        c.muted = !c.muted
        updateControls(c)
      })
      c.voiceMode = button(controls, 'Apertar para falar', 'ptt', () => {
        c.releaseTalk()
        c.ptt = !c.ptt
        updateControls(c)
      })
      c.hold = button(controls, '', 'hold', () => {})
      c.releaseTalk = bindTalk(c, () => updateControls(c))
      c.camera = button(controls, '', 'camera', () => capture(c, 'camera'))
      const addScreen = () => {
        if (c.screen || current !== c || (!canProject() && !browserDisplay())) return
        c.screen = button(controls, '', 'screen', event => {
          if (canProject() && !event.isTrusted && !c.capturing && c.source !== 'screen') return
          capture(c, 'screen')
        })
        if (c.requestHint) updateControls(c)
      }
      addScreen()
      if (!c.screen) window.addEventListener('blackwire-projection-ready',addScreen,{signal:c.abort.signal})
    }
    if (c.mode !== 'live') {
      const deaf = button(controls, 'Silenciar saída', 'deafen', () => {
        c.deaf = !c.deaf
        for (const p of c.peers.values()) p.audio.muted = c.deaf || !p.routed
        deaf.textContent = c.deaf ? 'Ativar saída' : 'Silenciar saída'
        deaf.setAttribute('aria-pressed', String(c.deaf))
      })
      deaf.setAttribute('aria-pressed', 'false')
    }
    button(controls, c.mode === 'live' ? 'Encerrar live' : 'Sair', 'leave', leave)
    if (c.mode !== 'watch') {
      c.requestHint = node('p',root)
      c.requestHint.setAttribute('role','status')
    }
    c.syncCamera = cameraPanel(root, c, choice => capture(c,'camera',choice))
    configure(c)
    c.empty = node('p', root)
    c.grid = node('div', root, null, 'bw-grid')
    if (c.mode !== 'watch') {
      c.local = node('div', c.grid, null, 'bw-peer')
      const header = node('div', c.local, null, 'bw-row')
      c.notice = node('strong', header)
      c.previewButton = button(header, 'Ocultar prévia', 'preview', () => {
        if (!active(c) || c.source !== 'camera' || !c.video) return
        c.hidePreview = !c.hidePreview
        updateControls(c)
      })
      c.preview = video(c.local, null, true)
      c.preview.setAttribute('aria-label', 'Prévia local')
      updateControls(c)
    }
    waiting(c)
  }

  function interruptLive() {
    if (current?.mode !== 'live' && current?.mode !== 'watch') return false
    // leave stops capture and closes peers before awaiting the bye.
    leave()
    return true
  }

  async function join(mode) {
    if (current || destroyed || !Object.hasOwn(MODES, mode) || (mode === 'live' && !canLive)) return
    const c = {
      session: crypto.randomUUID(), mode, starting: true, registered: false,
      volumes: new Map(), pausedViews:new Set(), lowViews:new Set(), blocked: new Set(), peers: new Map(), incoming: new Map(),
      early: [], failures: 0, abort: new AbortController(),
      audio: null, video: null, source: 'none', deaf: false, holding: false,
      muted: voicePrefs.mode === 'muted', ptt: voicePrefs.mode === 'ptt',
      shortcut: voicePrefs.mode === 'ptt' ? voicePrefs.key : ''
    }
    panel?.dispose()
    picture?.dispose()
    panel = picture = null
    current = c
    window.addEventListener('pagehide', leave, { once: true, signal: c.abort.signal })
    root.dataset.mode = 'joining'
    root.replaceChildren()
    const row = node('div', root, null, 'bw-controls')
    const progress = node('span', row, mode === 'watch' ? 'Entrando na sala…' : 'Aguardando permissão…')
    button(row, 'Cancelar', 'leave', leave)
    if (mode === 'live' || mode === 'watch') {
      try {
        const check = checkLive?.()
        if (check) {
          progress.textContent = 'Verificando o acesso à sala…'
          await check
          if (current !== c) return
          if (mode === 'live') progress.textContent = 'Aguardando permissão…'
        }
      } catch {
        if (current === c) await leave()
        if (!current && !destroyed) notify('Não foi possível confirmar o acesso à live. Tente de novo.')
        return
      }
    }
    if (mode !== 'watch') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: constraints(audioState.input), video: mode === 'voice' ? false : videoConstraints('camera',quality.camera)
        })
        if (current !== c) return stop(stream)
        c.audio = stream.getAudioTracks()[0]
        c.audio.enabled = sendEnabled(c)
        onMicEnded(c,c.audio)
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
    // Start this clock only after the user has answered any device prompt.
    const started = Date.now()
    const expire = () => {
      if (current !== c || c.registered) return
      notify('A confirmação da sala demorou demais. Entrada cancelada. Tente de novo.')
      leave()
    }
    c.registrationTimer = setTimeout(expire, JOIN_TIMEOUT)
    try {
      await register(c)
    } catch {
      if (current === c) {
        notify('Não foi possível entrar. Confira a conexão, sua permissão e a lotação da sala.')
        await leave()
      }
      return
    }
    if (c !== current) return
    // Timers may have been suspended while the reply was in flight.
    if (Date.now() - started >= JOIN_TIMEOUT) return expire()
    clearTimeout(c.registrationTimer)
    c.registered = true
    c.confirmed = Date.now()
    root.dataset.mode = mode
    root.replaceChildren()
    actions(c)
    onCue(mode)
    for (const [id, msg] of c.early) receive(id, msg)
    c.early.length = 0
    c.heartbeat = setInterval(() => announce(c), HEARTBEAT)
    c.monitor = setInterval(() => scan(c), 2000)
  }

  async function leave() {
    const c = current
    if (!c) {
      panel?.dispose()
      panel = null
      if (!destroyed && root.dataset.mode === 'idle') configure(null)
      return
    }
    current = null
    clearTimeout(c.registrationTimer)
    clearInterval(c.heartbeat)
    clearInterval(c.monitor)
    c.abort.abort()
    c.capturing?.projection?.abort()
    c.audio?.stop()
    stopVideo(c.video)
    if (c.preview) c.preview.srcObject = null
    for (const p of c.peers.values()) drop(c, p)
    idle()
    if (c.registered) onCue('leave')
    if (!c.starting) {
      try {
        await signal(c, null, 'bye')
      } catch {
        // Local media is already stopped. The server expires disconnected members.
      }
    }
  }

  function revalidatePresenters() {
    const c = current
    if (c?.mode !== 'watch') return
    // A future promotion may authorize a new live in the same watch session.
    for (const p of c.peers.values()) if (!canPresent(p.id)) drop(c, p)
  }

  function disconnect(id) {
    current?.blocked.add(id)
    const p = current?.peers.get(id)
    if (p) drop(current, p)
  }

  function destroy() {
    destroyed = true
    panel?.dispose()
    picture?.dispose()
    panel = picture = null
    root.replaceChildren()
    return leave()
  }

  idle()
  return { join, leave, receive, resume, disconnect, interruptLive, revalidatePresenters, destroy }
}
