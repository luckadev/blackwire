// Capture preferences live only while the conversation is open.
// The negotiated format and the bitrate can be lower than the track settings.
const profiles = {
  data:     { name:'Poucos dados',     camera:[320,180,10],   screen:[640,360,5] },
  economy:  { name:'Economia',         camera:[480,270,12],   screen:[960,540,10] },
  balanced: { name:'Equilibrado',      camera:[960,540,24],   screen:[1280,720,15] },
  detail:   { name:'Mais detalhes',    camera:[1280,720,24],  screen:[1920,1080,12] },
  motion:   { name:'Mais movimento',   camera:[640,360,30],   screen:[1280,720,30] }
}

export function videoConstraints(source,key) {
  if (!Object.hasOwn(profiles,key) || !['camera','screen'].includes(source))
    throw new TypeError('Perfil de vídeo inválido.')
  const [width,height,fps] = profiles[key][source]
  const bounded = key === 'economy' || key === 'data'
  const size = ideal => bounded ? {ideal,max:ideal} : {ideal}
  // Display sharing requires user choice. No exact or minimum constraints.
  const frameRate = bounded ? size(fps) : source === 'screen' ? {ideal:fps,max:30} : {ideal:fps}
  return {width:size(width),height:size(height),frameRate}
}

export function captureLabel({width,height,frameRate}) {
  const parts = []
  if (Number.isInteger(width) && width > 0 && Number.isInteger(height) && height > 0)
    parts.push(width+' × '+height)
  if (Number.isFinite(frameRate) && frameRate > 0) parts.push(Math.round(frameRate)+' fps')
  return parts.join(' · ')
}

export async function tuneTrack(track,source,key,isCurrent) {
  const live = () => isCurrent() && track.readyState === 'live'
  if (!live()) return 'stale'
  try {
    // applyConstraints replaces the whole dictionary. Retain the current lens.
    await track.applyConstraints({...track.getConstraints(),...videoConstraints(source,key)})
    return live() ? 'ok' : 'stale'
  } catch {
    return live() ? 'rejected' : 'stale'
  }
}

// On the packaged Android origin the foreground service owns the
// projection size and cadence. Do not expose browser-only profile controls.
export function browserDisplay() {
  return location.hostname !== 'appassets.androidplatform.net' && !!navigator.mediaDevices?.getDisplayMedia
}

export function qualityPanel(root,call,state) {
  const devices = navigator.mediaDevices
  if (call?.mode === 'watch' || !devices?.getUserMedia) return
  const caps = devices.getSupportedConstraints?.()
  if (!caps?.width || !caps?.height || !caps?.frameRate) return

  const add = (parent,tag,text) => {
    const el = document.createElement(tag)
    if (text) el.textContent = text
    parent.append(el)
    return el
  }
  const panel = add(root,'details')
  panel.className = 'bw-quality'
  add(panel,'summary',browserDisplay() ? 'Qualidade de vídeo e tela' : 'Qualidade da câmera')
  const options = add(panel,'div')
  options.className = 'bw-pickers'
  const tip = add(panel,'p','Os valores são pedidos ao sistema. A imagem recebida pode variar com a conexão.')
  tip.className = 'bw-hint'
  const status = add(panel,'p')
  status.setAttribute('role','status')
  const controls = []
  let disposed = false
  const addSource = (source,title) => {
    const label = add(options,'label',title)
    const select = add(label,'select')
    select.dataset.quality = source
    for (const [key,profile] of Object.entries(profiles)) {
      const [w,h,fps] = profile[source]
      const option = new Option(profile.name+' · '+h+'p / '+fps+' fps',key)
      option.title = w+' × '+h+' · '+fps+' fps'
      select.add(option)
    }
    const actual = add(label,'span')
    actual.className = 'bw-capture'
    let pending
    function sync() {
      const track = call?.source === source ? call.video : null
      if (pending && pending.track !== track) pending = null
      select.value = pending?.value ?? state[source]
      select.disabled = !!(call?.capturing || call?.videoTask || (track && !track.applyConstraints))
      if (pending) {
        select.setAttribute('aria-busy','true')
        select.setAttribute('aria-disabled','true')
      } else {
        select.removeAttribute('aria-busy')
        select.removeAttribute('aria-disabled')
      }
      const result = track?.readyState === 'live' ? captureLabel(track.getSettings()) : ''
      actual.textContent = track && !track.applyConstraints ? 'Ajuste antes de iniciar a captura.' :
        result ? 'Captura atual · '+result : ''
      actual.hidden = !actual.textContent
    }
    select.onchange = async () => {
      const value = select.value
      const track = call?.source === source ? call.video : null
      if (disposed || pending || select.disabled || !Object.hasOwn(profiles,value)) return sync()
      if (!track) {
        state[source] = value
        status.textContent = 'Preferência para a próxima captura de '+(source==='camera'?'câmera.':'tela.')
        return
      }
      const request = pending = {track,value}
      sync()
      status.textContent = ''
      const current = () => !disposed && !call.abort.signal.aborted &&
        pending === request && call.video === track && call.source === source
      const result = await tuneTrack(track,source,value,current)
      if (!current()) return
      pending = null
      if (result === 'ok') {
        state[source] = value
        status.textContent = 'O sistema aceitou o ajuste de '+(source==='camera'?'câmera.':'tela.')
      } else if (result === 'rejected') {
        status.textContent = 'O sistema recusou o ajuste. O perfil anterior continua selecionado.'
      }
      sync()
    }
    controls.push(sync)
  }
  addSource('camera','Câmera')
  if (browserDisplay()) addSource('screen','Tela')
  let last
  function sync() {
    if (disposed) return
    if (last !== call?.video) status.textContent = ''
    last = call?.video
    controls.forEach(refresh => refresh())
  }
  panel.ontoggle = sync
  sync()
  return {sync,dispose(){ disposed = true; panel.remove() }}
}
