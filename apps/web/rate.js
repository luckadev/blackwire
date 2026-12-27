// An optional upper bound on this peer's video sender. Never change the
// shared capture track, spatial scale, bitrate or the separate pause mask.
export async function limitRate(peer, low) {
  const sender = peer.senders.video
  if (!sender || typeof low !== 'boolean') return false
  try {
    const params = sender.getParameters()
    const layers = params.encodings
    if (!layers?.length) return false
    if (!low && !peer.rateBase) return true
    const base = peer.rateBase ?? {
      sender, layers:layers.map(e=>({rid:e.rid, fps:e.maxFramerate}))
    }
    const matches = entries => entries?.length === base.layers.length &&
      base.layers.every((layer,i)=>entries[i].rid === layer.rid)
    if (base.sender !== sender || !matches(layers)) return false
    const mask = layers.map(e=>e.active !== false)
    const target = base.layers.map(e=>low ? Math.min(12,e.fps ?? 12) : e.fps)
    if (low) peer.rateBase = base
    layers.forEach((e,i)=>{
      if (target[i] === undefined) delete e.maxFramerate
      else e.maxFramerate = target[i]
    })
    await sender.setParameters(params)
    const actual = sender.getParameters().encodings
    if (sender !== peer.senders.video || !matches(actual) || actual.some((e,i)=>
      e.maxFramerate !== target[i] || (e.active !== false) !== mask[i])) return false
    if (!low) peer.rateBase = null
    return true
  } catch { return false }
}

// Rate requests and receipts have independent revisions. A missing receipt
// must not stop a user from pausing or restoring the picture.
export function rateChoice({control,retry,status,name,peer,choices,send,current}) {
  const low = () => choices.has(peer.id)
  // A viewer may request a cap even if it cannot set one on its own sender.
  const supported = () => peer.videoControl && peer.videoRate && peer.canLimitVideo
  const online = () => peer.pc.connectionState === 'connected'
  let version = 0, timer, state = 'normal', offlineEdit = false
  control.setAttribute('aria-label','Limitar a 12 fps o vídeo de '+name)
  retry.setAttribute('aria-label','Repetir ajuste do vídeo de '+name)
  function sync() {
    const selected = low()
    control.hidden = !selected && (!supported() || (peer.source === 'none' && state === 'normal'))
    control.disabled = !online() && !selected
    control.setAttribute('aria-pressed', String(selected))
    control.dataset.rate = state
    retry.hidden = state !== 'retry' || !online() || !supported()
    if (retry.hidden && document.activeElement === retry) control.focus()
  }
  function render(next) {
    state = next
    sync()
    status.textContent = ({
      pending:'Aguardando confirmação do ajuste.',
      limited:'O outro aplicativo confirmou o limite de 12 fps.',
      retry:'Ajuste sem confirmação. A taxa anterior pode continuar.',
      unavailable:'O outro aplicativo não confirmou suporte ao limite.'
    })[state] || ''
    status.hidden = !status.textContent
  }
  function request() {
    clearTimeout(timer)
    const revision = ++version
    const value = low()
    offlineEdit = !online()
    if (!supported() || offlineEdit) {
      render(value ? 'unavailable' : 'normal')
      return
    }
    render('pending')
    send({videoRateRequest:{revision,low:value}})
    timer = setTimeout(()=>{
      if (current() && version === revision) render('retry')
    },8000)
  }
  control.onclick = () => {
    if (!current()) return
    if (low()) choices.delete(peer.id)
    else choices.add(peer.id)
    request()
  }
  retry.onclick = () => { if (current() && state === 'retry') request() }
  render('normal')
  return {
    low, sync,
    connected() {
      const reconcile = peer.requestedLow && supported()
      peer.requestedLow = false
      if (current() && (low() || offlineEdit || reconcile || state === 'retry' || state === 'pending')) request()
      else sync()
    },
    acknowledge(receipt) {
      if (!current() || !version || receipt?.revision !== version || receipt.low !== low() ||
          typeof receipt.ok !== 'boolean') return
      clearTimeout(timer)
      render(receipt.ok ? (low() ? 'limited' : 'normal') : 'retry')
    },
    dispose() { clearTimeout(timer) }
  }
}
