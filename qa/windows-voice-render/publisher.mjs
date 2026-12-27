import { limitRate } from '../../apps/web/rate.js'
import { pauseEncoding } from '../../apps/web/receive.js'

// Run in a separate Edge process. No microphone, camera, recording or system audio.
export function publish() {
  document.querySelector('button').onclick = async () => {
    const ctx = new AudioContext({sinkId:{type:'none'}})
    await ctx.resume()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const audio = ctx.createMediaStreamDestination()
    osc.frequency.value = 630
    gain.gain.value = 0.15
    osc.connect(gain).connect(audio)
    osc.start()
    const pc = new RTCPeerConnection({iceServers:[],bundlePolicy:'max-bundle'})
    const input = audio.stream.getAudioTracks()[0]
    const voice = pc.addTransceiver(input,{direction:'sendonly'})
    const video = pc.addTransceiver('video',{direction:'sendonly'})
    const endpoint = {senders:{video:video.sender}}
    let tick, track, monitor, player
    window.publisher = {
      offer:async (duplex = false) => {
        if (duplex) {
          voice.direction = video.direction = 'sendrecv'
          pc.ontrack = ({track}) => {
            if (track.kind !== 'audio') return
            // Start actual playout in the isolated Edge process. A silent graph
            // alone can receive packets without driving the WebRTC decoder.
            player = document.createElement('audio')
            player.volume = 0.1
            player.srcObject = new MediaStream([track])
            document.body.append(player)
            monitor = ctx.createAnalyser()
            const silent = ctx.createGain()
            silent.gain.value = 0
            ctx.createMediaStreamSource(new MediaStream([track])).connect(monitor)
            monitor.connect(silent).connect(ctx.destination)
          }
        }
        await pc.setLocalDescription(await pc.createOffer())
        if (pc.iceGatheringState !== 'complete') {
          await new Promise(resolve => {
            pc.onicegatheringstatechange = () => {
              if (pc.iceGatheringState === 'complete') resolve()
            }
          })
        }
        return pc.localDescription.toJSON()
      },
      accept:async messages => {
        for (const message of messages) {
          if (message.type === 'description') await pc.setRemoteDescription(message.description)
          if (message.type === 'candidate') await pc.addIceCandidate(message.candidate)
        }
      },
      listen:() => player.play(),
      received:async () => {
        const counts = {videoBytes:0, level:0, paused:player.paused, time:player.currentTime, ready:player.readyState}
        if (monitor) {
          const wave = new Float32Array(monitor.fftSize)
          monitor.getFloatTimeDomainData(wave)
          counts.level = Math.sqrt(wave.reduce((sum,x) => sum + x*x,0)/wave.length)
        }
        for (const r of (await pc.getStats()).values()) {
          if (r.type !== 'inbound-rtp') continue
          if (r.kind === 'video') counts.videoBytes += r.bytesReceived || 0
          if (r.kind === 'audio') Object.assign(counts, {
            energy:r.totalAudioEnergy, seconds:r.totalSamplesDuration, samples:r.totalSamplesReceived,
            bytes:r.bytesReceived, packets:r.packetsReceived
          })
        }
        return counts
      },
      limit:low => limitRate(endpoint,low),
      pause:async pause => {
        const ok = await pauseEncoding(endpoint,pause)
        return ok && track?.readyState === 'live' && video.sender.track === track && track.enabled
      },
      mute:value => { input.enabled = !value },
      video:async enabled => {
        if (enabled) {
          const canvas = document.createElement('canvas')
          canvas.width = 320
          canvas.height = 180
          const paint = canvas.getContext('2d')
          let position = 0
          tick = setInterval(() => {
            paint.fillStyle = '#191919'
            paint.fillRect(0,0,320,180)
            paint.fillStyle = '#eee'
            paint.fillRect(position++ % 300,60,20,60)
          },33)
          track = canvas.captureStream(24).getVideoTracks()[0]
          await video.sender.replaceTrack(track)
        } else {
          await video.sender.replaceTrack(null)
          clearInterval(tick)
          track.stop()
        }
      },
      state:() => ({context:ctx.state,ice:pc.iceConnectionState,ready:input.readyState}),
      close:async () => {
        pc.close()
        if (player) { player.pause(); player.srcObject = null; player.remove() }
        monitor?.disconnect()
        clearInterval(tick)
        track?.stop()
        input.stop()
        osc.stop()
        await ctx.close()
        return pc.signalingState
      }
    }
  }
}
