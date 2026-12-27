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
    let tick, track, monitor
    window.publisher = {
      offer:async (duplex = false) => {
        if (duplex) {
          voice.direction = video.direction = 'sendrecv'
          pc.ontrack = ({track}) => {
            if (track.kind !== 'audio') return
            monitor = document.createElement('audio')
            monitor.autoplay = monitor.muted = true
            monitor.srcObject = new MediaStream([track])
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
      received:async () => {
        const counts = {videoBytes:0}
        for (const r of (await pc.getStats()).values()) {
          if (r.type !== 'inbound-rtp') continue
          if (r.kind === 'video') counts.videoBytes += r.bytesReceived || 0
          if (r.kind === 'audio') Object.assign(counts, {
            energy:r.totalAudioEnergy, seconds:r.totalSamplesDuration, samples:r.totalSamplesReceived
          })
        }
        return counts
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
          },80)
          track = canvas.captureStream(10).getVideoTracks()[0]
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
        if (monitor) { monitor.pause(); monitor.srcObject = null }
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
