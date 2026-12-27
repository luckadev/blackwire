// The smoke host synchronously cancels every display request. Only the
// microphone is substituted in this page, never the display capture result.
export function screenDenial(root) {
  const devices = navigator.mediaDevices
  const display = devices.getDisplayMedia.bind(devices)
  const notice = document.createElement('p')
  notice.setAttribute('role','status')
  document.body.append(notice)
  let microphones = 0, gestures = 0, requests = 0, denied = 0, notices = 0
  let track, context, oscillator, output

  // No sensor fallback. An unexpected capture attempt fails the fixture.
  devices.getUserMedia = async ({audio,video}) => {
    if (++microphones !== 1 || !audio || video !== false || root.dataset.mode !== 'joining')
      throw Error('Unexpected sensor request')
    context = new AudioContext({sinkId:{type:'none'}})
    await context.resume()
    output = context.createMediaStreamDestination()
    const gain = context.createGain()
    gain.gain.value = 0.12
    oscillator = context.createOscillator()
    oscillator.frequency.value = 475
    oscillator.connect(gain).connect(output)
    oscillator.start()
    track = output.stream.getAudioTracks()[0]
    return output.stream
  }

  root.addEventListener('click', event => {
    if (!event.target.matches('[data-action=screen]')) return
    notice.textContent = ''
    if (event.isTrusted && document.hasFocus() && navigator.userActivation.isActive) gestures++
  },true)
  devices.getDisplayMedia = async options => {
    if (++requests > 2 || requests !== gestures || root.dataset.mode !== 'voice' ||
        !navigator.userActivation.isActive || !options.video || options.audio !== false)
      throw Error('Unexpected display request')
    try {
      const unexpected = await display(options)
      for (const item of unexpected.getTracks()) item.stop()
      throw Error('Expected native cancellation')
    } catch (error) {
      if (error.name === 'NotAllowedError') denied++
      throw error
    }
  }

  return {
    notify(message) {
      if (message !== 'A captura foi cancelada ou a permissão foi negada.' || notices >= denied) return false
      notice.textContent = message
      notices++
      return true
    },
    status() {
      const button = root.querySelector('[data-action=screen]')
      const preview = root.querySelector('.bw-peer:not([data-peer]) video')
      if (track?.readyState === 'ended' && oscillator) {
        oscillator.stop()
        oscillator = null
        context.close().catch(() => {})
      }
      return {
        microphones, gestures, requests, denied, notices, focused:document.hasFocus(),
        informed:!!notice.textContent && notice.getBoundingClientRect().height > 0,
        ready:!!button && !button.disabled && button.textContent === 'Compartilhar tela',
        clock:context?.currentTime, context:context?.state,
        voice:track?.readyState, enabled:track?.enabled, preview:!!preview?.srcObject
      }
    }
  }
}
