import { createMedia } from '../../apps/web/media.js'
import { screenDenial } from './screen-denial.js'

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
const screen = screenDenial(root)
root.addEventListener('playing', e => {
  if (e.target.matches('[data-peer] audio')) played = true
}, true)
const room = createMedia({
  root, userId:'receiver', label:() => 'Teste',
  // This isolated room has exactly one authorized sender.
  canPresent:id => id === 'publisher',
  notify:message => { if (!screen.notify(message)) errors++ },
  send:async (_,message) => { queue.push(message) }
})
let firstVideo, firstPeer
window.lab = {
  receive:message => room.receive('publisher',message),
  drain:() => queue.splice(0),
  snapshot:async () => {
    const player = root.querySelector('[data-peer] audio')
    const video = root.querySelector('[data-peer] video')
    const track = video?.srcObject?.getVideoTracks()[0]
    if (track && !firstVideo) { firstVideo = track; firstPeer = peer }
    const state = {
      rate:root.querySelector('[data-peer] [data-action=limit-video]')?.dataset.rate,
      receive:root.querySelector('[data-peer] [data-action=receive-video]')?.dataset.receive,
      samePeer:!!firstPeer && firstPeer === peer,
      full:!!video && document.fullscreenElement === video,
      sameTrack:!!track && track === firstVideo,
      cleared:!!video && video.hidden && video.paused && !video.srcObject && video.readyState === 0 &&
        !video.getClientRects().length && document.pictureInPictureElement !== video,
      errors, played, ice:peer?.iceConnectionState, mode:root.dataset.mode,
      screen:screen.status(),
      tracks:player?.srcObject?.getTracks().length, audio:player?.srcObject?.getAudioTracks().length,
      ready:player?.readyState, time:player?.currentTime, muted:player?.muted, paused:player?.paused,
      source:video?.dataset.source, visual:!!video && video.readyState >= 2 && !video.paused && video.videoWidth > 0,
      separate:!!video && video.muted && !video.srcObject?.getAudioTracks().length,
      frames:0, videoBytes:0
    }
    if (!peer || peer.connectionState === 'closed') return state
    for (const r of (await peer.getStats()).values()) {
      if (r.type === 'media-source' && r.kind === 'audio')
        Object.assign(state.screen,{sourceEnergy:r.totalAudioEnergy,sourceTime:r.totalSamplesDuration})
      if (r.type === 'outbound-rtp' && r.kind === 'audio')
        Object.assign(state.screen,{sentAudio:r.bytesSent})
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

window.pointFor = op => {
  const selector = op === 'watch' || op === 'voice' ? '[data-join='+op+']' : '[data-action='+op+']'
  const item = root.querySelector(selector)
  if (!item || item.disabled || !item.getClientRects().length) return null
  item.scrollIntoView({block:'center'})
  const box = item.getBoundingClientRect()
  return {x:box.x+box.width/2,y:box.y+box.height/2}
}
window.requestLab = async ({op,message}) => {
  window.labReply = null
  try {
    if (op==='receive') await window.lab.receive(message)
    window.labReply = op==='snapshot' ? await window.lab.snapshot() :
      op==='drain' ? window.lab.drain() : {secure:isSecureContext, mode:root.dataset.mode}
  } catch { window.labReply = {failure:true} }
}
