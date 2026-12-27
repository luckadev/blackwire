import { createMedia } from '../../apps/web/media.js'

// Observe the browser's peer. All signaling stays in memory.
const Native = window.RTCPeerConnection
let peer, played = false, errors = 0
window.RTCPeerConnection = class extends Native {
  constructor(config) {
    super(config)
    peer = this
  }
}
const queue = []
const root = document.getElementById('media')
root.addEventListener('playing', e => {
  if (e.target.matches('[data-peer] audio')) played = true
}, true)
const room = createMedia({
  root, userId:'receiver', label:() => 'Teste',
  notify:() => { errors++ },
  send:async (_,message) => { queue.push(message) }
})
window.lab = {
  receive:message => room.receive('publisher',message),
  drain:() => queue.splice(0),
  snapshot:async () => {
    const player = root.querySelector('[data-peer] audio')
    const video = root.querySelector('[data-peer] video')
    const state = {
      errors, played, ice:peer?.iceConnectionState, mode:root.dataset.mode,
      tracks:player?.srcObject?.getTracks().length, audio:player?.srcObject?.getAudioTracks().length,
      ready:player?.readyState, time:player?.currentTime, muted:player?.muted, paused:player?.paused,
      source:video?.dataset.source, visual:!!video && video.readyState >= 2 && !video.paused && video.videoWidth > 0,
      separate:!!video && video.muted && !video.srcObject?.getAudioTracks().length,
      frames:0, videoBytes:0
    }
    if (!peer || peer.connectionState === 'closed') return state
    for (const r of (await peer.getStats()).values()) {
      if (r.type !== 'inbound-rtp') continue
      if (r.kind === 'audio') Object.assign(state,{
        energy:r.totalAudioEnergy, duration:r.totalSamplesDuration, bytes:r.bytesReceived,
        samples:r.totalSamplesReceived, packets:r.packetsReceived
      })
      if (r.kind === 'video') Object.assign(state,{frames:r.framesDecoded ?? 0,videoBytes:r.bytesReceived ?? 0})
    }
    return state
  }
}
