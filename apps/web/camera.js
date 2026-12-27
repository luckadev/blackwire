import {stopVideo} from './projection.js'

// Device IDs are scoped to the current capture. Never store them or include
// labels, identifiers or camera orientation in signaling or diagnostics.
export function cameraConstraints(base, choice) {
  if (!choice) return base
  if (choice.deviceId) return {...base, deviceId:{exact:choice.deviceId}}
  if (['environment','user'].includes(choice.facingMode))
    return {...base, facingMode:{exact:choice.facingMode}}
  throw new DOMException('Câmera indisponível','NotFoundError')
}

export function selectedCamera(track, choice) {
  if (!track || track.readyState !== 'live') return false
  if (!choice) return true
  const settings = track.getSettings()
  if (choice.deviceId) return settings.deviceId === choice.deviceId
  return !!choice.facingMode && settings.facingMode === choice.facingMode
}

// The outgoing track is disabled until every current peer accepts it. New
// peers wait for c.videoTask in describe(). Stop the old source synchronously
// so an Android camera with exclusive access can be released before reopening.
export async function swapVideo(c, next, canPublish = () => true) {
  if (next) next.enabled = false
  if (c.abort.signal.aborted || c.mode === 'watch') {
    stopVideo(next)
    return false
  }
  const previous = c.video
  if (previous) {
    previous.onended = null
    stopVideo(previous)
  }
  c.video = next
  const discard = () => stopVideo(next)
  c.abort.signal.addEventListener('abort',discard,{once:true})
  const results = await Promise.all([...c.peers].map(async ([id,p]) => {
    const sender = p.senders.video
    if (!sender) return true
    try {
      // The initial replaceTrack for a peer may still be in progress.
      if (p.initialVideo) await p.initialVideo
      if (c.peers.get(id) === p && !c.abort.signal.aborted) await sender.replaceTrack(next)
      return true
    } catch { return c.peers.get(id) !== p }
  }))
  c.abort.signal.removeEventListener('abort',discard)
  if (c.abort.signal.aborted || !canPublish() || results.includes(false) || (next && next.readyState !== 'live')) {
    discard()
    return false
  }
  if (next) next.enabled = true
  return true
}

export function nextFacing(current) {
  if (current === 'user') return 'environment'
  if (current === 'environment') return 'user'
  return null
}

export function cameraPanel(root, c, selectCamera) {
  if (c.mode === 'watch') return
  const devices = navigator.mediaDevices
  const add = (tag,parent,text) => {
    const element = document.createElement(tag)
    if (text) element.textContent = text
    parent.append(element)
    return element
  }
  const area = add('div',root)
  area.className = 'bw-camera-picker'
  area.setAttribute('role','group')
  area.setAttribute('aria-label','Troca de câmera')
  const label = add('label',area,'Escolher câmera')
  const select = add('select',label)
  select.dataset.device = 'videoinput'
  const action = (text,name,fn) => {
    const button = add('button',area,text)
    button.type = 'button'
    button.dataset.action = name
    button.onclick = fn
    return button
  }
  let ids = [], current = '', facing, shown, revision = 0
  const apply = action('Usar câmera escolhida','switch-camera',() => {
    const deviceId = ids[select.selectedIndex]
    if (deviceId && current !== deviceId) selectCamera({deviceId})
  })
  const flip = action('','flip-camera',() => {
    if (facing) selectCamera({facingMode:facing})
  })
  const cancel = action('Cancelar troca','cancel-camera',() => c.cancelCamera?.())
  const hint = add('p',area)
  hint.setAttribute('role','status')
  select.onchange = () => { apply.disabled = !!c.capturing || !ids[select.selectedIndex] || ids[select.selectedIndex] === current }

  function render() {
    const choosing = !!shown && !c.capturing && !c.videoTask
    const multiple = ids.filter(Boolean).length > 1
    label.hidden = apply.hidden = !choosing || !multiple
    flip.hidden = !choosing || !facing
    flip.textContent = facing === 'environment' ? 'Usar câmera traseira' : 'Usar câmera frontal'
    cancel.hidden = !c.cancelCamera
    hint.textContent = c.cancelCamera ? 'Aguardando a nova câmera. O vídeo está desligado.' :
      'A troca desliga a câmera atual antes de abrir a nova.'
    area.hidden = label.hidden && flip.hidden && cancel.hidden
    select.onchange()
  }
  async function refresh() {
    const sequence = ++revision
    const track = shown
    select.replaceChildren()
    ids = []
    current = ''
    facing = null
    render()
    if (!track) return
    const settings = track.getSettings()
    current = settings.deviceId || ''
    const flipTo = devices.getSupportedConstraints?.().facingMode && nextFacing(settings.facingMode)
    let cameras
    try {
      cameras = (await devices.enumerateDevices()).filter(d => d.kind === 'videoinput' && d.deviceId)
    } catch {
      cameras = []
    }
    if (sequence !== revision || c.abort.signal.aborted || track !== shown) return
    // Some mobile WebViews expose orientation but hide individual device IDs.
    if (flipTo && (cameras.length > 1 || !cameras.length)) facing = flipTo
    if (cameras.length > 1 && devices.getSupportedConstraints?.().deviceId) {
      if (!cameras.some(d => d.deviceId === current)) {
        add('option', select, 'Câmera atual').disabled = true
        ids.push('')
      }
      for (const [i,d] of cameras.entries()) {
        ids.push(d.deviceId)
        add('option', select, d.label || 'Câmera ' + (i+1))
      }
      select.selectedIndex = Math.max(0,ids.indexOf(current))
    }
    render()
  }
  devices.addEventListener('devicechange',refresh,{signal:c.abort.signal})
  return () => {
    const track = c.source === 'camera' ? c.video : null
    if (track === shown) render()
    else { shown = track; refresh() }
  }
}
