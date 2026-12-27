// This call's receiver can request a pause only on its own incoming video.
// The browser owns the audio sender, transceiver and local capture throughout.
const states = {
  pending:'Aguardando confirmação da pausa.',
  paused:'Pausa confirmada pelo outro aplicativo.',
  local:'Imagem oculta aqui. O envio pode continuar.',
  resuming:'Aguardando a retomada do vídeo.',
  retry:'Retomada sem confirmação. Tente novamente se a imagem não voltar.'
}

export function videoChoice({control, retry, status, name, peer, choices, send, current}) {
  let version = 0, timeout, state = ''
  const paused = () => choices.has(peer.id)
  const supports = () => peer.videoControl && peer.pc.connectionState === 'connected'
  function render(next) {
    state = next
    const hidden = paused()
    retry.hidden = state !== 'retry'
    if (retry.hidden && document.activeElement === retry) control.focus()
    const text = hidden ? 'Voltar a receber vídeo' : 'Pausar vídeo recebido'
    control.setAttribute('aria-pressed', String(hidden))
    control.setAttribute('aria-label', text + ' de ' + name)
    control.textContent = text
    control.dataset.receive = state || 'active'
    status.textContent = states[state] || ''
    status.hidden = !status.textContent
    control.hidden = peer.source === 'none' && !hidden && !state
  }
  function request() {
    clearTimeout(timeout)
    const pause = paused()
    const revision = ++version
    if (!supports()) {
      render(pause ? 'local' : peer.videoControl ? 'retry' : '')
      return
    }
    render(pause ? 'pending' : 'resuming')
    send({ videoView:{revision, pause} })
    timeout = setTimeout(() => {
      if (current() && revision === version) render(pause ? 'local' : 'retry')
    }, 8000)
  }
  control.onclick = () => {
    if (!current()) return
    if (paused()) choices.delete(peer.id)
    else choices.add(peer.id)
    peer.refreshVideo()
    request()
  }
  retry.setAttribute('aria-label','Tentar retomar vídeo de ' + name)
  retry.onclick = () => {
    if (state === 'retry' && !paused() && current()) request()
  }
  render(paused() ? 'local' : '')
  return {
    paused,
    sync() {
      control.hidden = peer.source === 'none' && !paused() && !state
    },
    connected() {
      // A resume can happen after our offer but before the answer tells us
      // the other peer supports this extension. Reconcile exactly once.
      const reconcile = peer.requestedPause && peer.videoControl
      peer.requestedPause = false
      if (current() && (paused() || reconcile || state === 'retry' || state === 'resuming')) request()
    },
    acknowledge(receipt) {
      if (!current() || !version || receipt?.revision !== version || receipt.pause !== paused() ||
          typeof receipt.ok !== 'boolean') return
      clearTimeout(timeout)
      if (receipt.ok) render(paused() ? 'paused' : '')
      else render(paused() ? 'local' : 'retry')
    },
    dispose() { clearTimeout(timeout) }
  }
}

// Changes are serialized by the call's per-sender receive queue. Never restore
// an encoding that was disabled before the pause or reattach a stopped track.
export async function pauseEncoding(peer, pause) {
  const sender = peer.senders.video
  if (!sender || typeof sender.getParameters !== 'function' ||
      typeof sender.setParameters !== 'function') return false
  try {
    const params = sender.getParameters()
    const entries = params.encodings
    if (!entries?.length) return false
    if (!pause && !peer.beforePause) return true
    const previous = peer.beforePause || entries.map(e => ({rid:e.rid, active:e.active !== false}))
    if (previous.length !== entries.length || entries.some((e,i) => e.rid !== previous[i].rid)) return false
    if (pause) peer.beforePause = previous
    const desired = previous.map(e => !pause && e.active)
    entries.forEach((e,i) => { e.active = desired[i] })
    await sender.setParameters(params)
    const actual = sender.getParameters().encodings
    if (actual?.length !== desired.length ||
        actual.some((e,i) => e.rid !== previous[i].rid || e.active !== desired[i])) return false
    if (!pause) peer.beforePause = null
    return true
  } catch { return false }
}
