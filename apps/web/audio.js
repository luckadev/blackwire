// Session-only audio preferences. No labels, device IDs or samples are sent to the backend.
export function constraints(id) {
  return {
    echoCancellation: true, noiseSuppression: true, autoGainControl: true,
    ...(id ? { deviceId: { exact: id } } : {})
  }
}

export function sendEnabled(c) {
  return !c.abort.signal.aborted && !c.swapping && !c.changingInput && !c.muted && (!c.ptt || c.holding)
}

// Keep both tracks silent until all current senders accept the new track.
// A peer negotiating at the same time waits for c.swapTask in describe().
export async function swapInput(c, next) {
  const previous = c.audio
  const signal = c.abort.signal
  next.enabled = false
  if (signal.aborted || c.swapping) {
    next.stop()
    return 'cancelled'
  }
  const discard = () => next.stop()
  signal.addEventListener('abort', discard, { once:true })
  c.swapping = true
  c.holding = false
  previous.enabled = false
  const peers = [...c.peers.entries()].filter(([,p]) => p.senders.audio)
  const apply = async (entries,track) => Promise.all(entries.map(async ([id,p]) => {
    try {
      if (c.peers.get(id) === p) await p.senders.audio.replaceTrack(track)
      return true
    } catch { return c.peers.get(id) !== p }
  }))
  const results = await apply(peers,next)
  let result = 'ok'
  if (signal.aborted) result = 'cancelled'
  else if (results.includes(false) || next.readyState !== 'live') {
    const applied = peers.filter((_,i) => results[i])
    const restored = await apply(applied,previous)
    result = signal.aborted ? 'cancelled' : restored.includes(false) ? 'unsafe' : 'restored'
  }
  signal.removeEventListener('abort',discard)
  if (result === 'ok') {
    c.audio = next
    previous.onended = null
    previous.stop()
  } else next.stop()
  c.swapping = false
  if (result !== 'unsafe') c.audio.enabled = sendEnabled(c)
  return result
}

// Never play a newly connected peer on the wrong output while routing is pending.
export function lockOutput(p) {
  p.audio.muted = true
  p.routed = false
  p.routeVersion = (p.routeVersion || 0) + 1
}

export function route(c, p, id) {
  lockOutput(p)
  const player = p.audio, version = p.routeVersion
  const stale = () => c.abort.signal.aborted || version !== p.routeVersion
  // setSinkId cannot be cancelled. Serialize platform requests too, not just UI updates.
  async function apply() {
    if (stale()) return null
    try {
      if ((player.sinkId || '') !== id) await player.setSinkId(id)
      if (stale()) return null
      if ((player.sinkId || '') !== id) return false
      p.routed = true
      player.muted = !!c.deaf
      return true
    } catch { return stale() ? null : false }
  }
  p.routeTask = (p.routeTask || Promise.resolve()).then(apply)
  return p.routeTask
}

function node(tag,parent,text,cls) {
  const el = document.createElement(tag)
  if (text) el.textContent = text
  if (cls) el.className = cls
  parent.append(el)
  return el
}

// Entry choices last for this sign-in in the current page. No device access.
export function voiceEntry(root, prefs) {
  const row = node('div', root, null, 'bw-entry')
  function choice(title, name, options) {
    const label = node('label', row, title)
    const select = node('select', label)
    select.dataset.voice = name
    for (const [value, text] of Object.entries(options)) node('option', select, text).value = value
    select.value = prefs[name] || ''
    return select
  }
  const mode = choice('Microfone ao entrar', 'mode', {
    '':'Aberto', muted:'Silenciado', ptt:'Apertar para falar'
  })
  const key = choice('Atalho para falar', 'key', {'':'Só o botão', F8:'F8', F9:'F9'})
  const note = node('p', root)
  mode.onchange = () => {
    prefs.mode = mode.value
    key.parentElement.hidden = mode.value !== 'ptt'
    note.hidden = !mode.value
    note.textContent = mode.value === 'ptt' ?
      'O microfone liga, mas só envia sua voz enquanto você segura o botão ou o atalho.' :
      'O microfone liga, mas sua voz só será enviada quando você ativar o som.'
  }
  key.onchange = () => { prefs.key = key.value }
  mode.onchange()
}

// One physical press owns transmission. A repeat must never renew a cancelled press.
export function bindTalk(c, refresh) {
  const opts = { signal:c.abort.signal }
  const button = c.hold
  let owner = null
  function release() {
    if (owner === null) return
    owner = null
    c.holding = false
    refresh()
  }
  function begin(id) {
    if (owner !== null || !c.ptt || c.muted || c.swapping || c.changingInput ||
        opts.signal.aborted || document.hidden || !document.hasFocus()) return
    owner = id
    c.holding = true
    refresh()
  }
  button.onpointerdown = e => {
    if (!e.isTrusted || !e.isPrimary || e.button !== 0 || owner !== null) return
    button.setPointerCapture(e.pointerId)
    begin(e.pointerId)
  }
  button.onpointermove = e => {
    if (owner === e.pointerId && !(e.buttons & 1)) release()
  }
  button.onpointerup = button.onpointercancel = button.onlostpointercapture = e => {
    if (owner === e.pointerId) release()
  }
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') return release()
    if (!c.ptt || !e.isTrusted || e.defaultPrevented || e.isComposing ||
        e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || document.querySelector('dialog[open]')) return
    const focused = e.target === button && ['Space','Enter'].includes(e.code)
    if (!focused && (!c.shortcut || e.code !== c.shortcut || e.target.isContentEditable ||
        e.target.closest?.('textarea,input,select,[role="textbox"],[role="dialog"]'))) return
    e.preventDefault()
    if (!e.repeat) begin(e.code)
  }, opts)
  window.addEventListener('keyup', e => {
    if (e.code === owner) release()
  }, { ...opts, capture:true })
  window.addEventListener('blur', release, opts)
  document.addEventListener('focusin', e => { if (e.target !== button) release() }, opts)
  document.addEventListener('visibilitychange', release, opts)
  button.onblur = release
  return release
}

function picker(parent, title, type, onChange) {
  const label = node('label', parent, title)
  label.hidden = true
  const select = node('select', label)
  select.dataset.device = type
  let ids = [], confirmed = '', pending = null
  select.onchange = async () => {
    if (pending !== null) { select.selectedIndex=ids.indexOf(pending); return }
    const id = ids[select.selectedIndex]
    if (id == null) return
    pending = id
    select.setAttribute('aria-busy','true')
    select.setAttribute('aria-disabled','true')
    try { if (await onChange(id)) confirmed = id }
    finally {
      pending=null
      select.selectedIndex=ids.indexOf(confirmed)
      select.removeAttribute('aria-disabled')
      select.removeAttribute('aria-busy')
    }
  }
  return (devices, selected) => {
    const list = devices.filter(d => d.kind === type && d.deviceId && d.deviceId !== 'default' && d.label)
    ids = ['', ...list.map(d => d.deviceId)]
    const names = ['Padrão do sistema', ...list.map(d => d.label)]
    if (selected && !ids.includes(selected)) {
      ids.push(selected)
      names.push('Dispositivo indisponível')
    }
    label.hidden = ids.length < 2
    select.replaceChildren(...names.map((name,index) => new Option(name,String(index))))
    confirmed = selected
    select.selectedIndex = ids.indexOf(pending ?? confirmed)
  }
}

// A local meter with no connection to the speakers, the network or a recorder.
function localMeter(parent, state, refresh, notify, explain) {
  node('p',parent,'O teste usa o microfone por até 15 segundos. Só você vê o nível. Nenhum áudio é enviado.')
  const line = node('div',parent,null,'bw-meter')
  const action = node('button',line,'Testar microfone')
  action.type = 'button'
  action.dataset.action = 'test-mic'
  const meter = node('meter',line)
  meter.min=0
  meter.max=1
  meter.setAttribute('aria-label','Nível do microfone')
  const status = node('span',line,'Desligado')
  status.setAttribute('role','status')
  let running
  function finish(text='Desligado') {
    const test = running
    if (!test) return
    running = null
    clearTimeout(test.timer)
    cancelAnimationFrame(test.frame)
    test.stream?.getTracks().forEach(t => t.stop())
    test.context?.close().catch(() => {})
    meter.value=0
    status.textContent=text
    action.textContent='Testar microfone'
  }
  action.onclick = async () => {
    if (running) return finish()
    const test = running = {}
    action.textContent='Parar teste'
    status.textContent='Aguardando permissão'
    test.timer = setTimeout(() => finish('Tempo esgotado'),30000)
    try {
      test.context = new AudioContext()
      const started = test.context.resume().catch(() => {})
      const stream = await navigator.mediaDevices.getUserMedia({audio:constraints(state.input),video:false})
      if (test !== running) {
        stream.getTracks().forEach(t => t.stop())
        return
      }
      test.stream = stream
      clearTimeout(test.timer)
      test.timer = setTimeout(() => finish('Teste concluído'),15000)
      stream.getAudioTracks()[0].onended = () => {
        if (test === running) finish('Microfone desconectado')
      }
      await started
      if (test !== running) return
      const analyser = test.context.createAnalyser()
      analyser.fftSize = 2048
      test.context.createMediaStreamSource(stream).connect(analyser)
      const data = new Float32Array(analyser.fftSize)
      let peak = 0
      status.textContent='Microfone em teste'
      const frame = () => {
        if (running !== test) return
        analyser.getFloatTimeDomainData(data)
        let sum = 0
        for (const v of data) sum += v*v
        peak = Math.max(Math.sqrt(sum/data.length),peak * 0.94)
        meter.value = Math.min(1,peak * 3)
        if (peak > 0.01 && status.textContent !== 'Sinal detectado') status.textContent='Sinal detectado'
        test.frame = requestAnimationFrame(frame)
      }
      frame()
      refresh()
    } catch (error) {
      if (test !== running) return
      finish('Teste interrompido')
      notify(explain(error))
    }
  }
  return () => finish()
}

export function audioPanel({root, call, state, changeInput, notify, explain}) {
  const devices = navigator.mediaDevices
  const supportsOutput = typeof globalThis.HTMLMediaElement?.prototype?.setSinkId === 'function'
  const input = call?.mode !== 'watch' && !!devices?.getUserMedia
  const output = call?.mode !== 'live' && supportsOutput
  const meter = !call && input && typeof window.AudioContext === 'function'
  if (!meter && !devices?.enumerateDevices) return {dispose() {}}
  const abort = new AbortController()
  const panel = node('details',root,null,'bw-sound')
  const title = node('summary',panel,call ? 'Ajustar áudio' : 'Configurar áudio')
  const box = node('div',panel,null,'bw-pickers')
  const status = node('p',panel)
  status.setAttribute('role','status')
  const stop = meter ? localMeter(panel,state,refresh,notify,explain) : () => {}
  const reset = node('button',panel,'Voltar à saída padrão')
  reset.type='button'
  reset.hidden=true
  reset.dataset.action='default-output'
  let revision=0, failure=false, busy=false, checkRoute=false
  const inputList = input && picker(box,'Microfone','audioinput', async id => {
    stop()
    if (call) status.textContent = 'Envio de voz pausado durante a troca de microfone.'
    try {
      if (!call || await changeInput(call,id)) {
        state.input = id
        status.textContent = call ? 'Microfone alterado.' : 'Microfone selecionado.'
      } else status.textContent = 'Não foi possível trocar o microfone.'
    } catch (error) {
      status.textContent=explain(error)
    }
    refresh()
    return id === state.input
  })
  async function applyOutput(id) {
    if (busy || abort.signal.aborted) return
    busy=true
    reset.disabled=true
    state.output=id
    checkRoute=false
    failure=false
    const peers=call ? [...call.peers.values()].filter(p => p.audio) : []
    await Promise.all(peers.map(async p => {
      if (await route(call,p,id) === false && call.peers.get(p.id) === p) outputError()
    }))
    busy=false
    reset.disabled=false
    if (abort.signal.aborted) return
    if (!failure) status.textContent=peers.length ? 'Saída alterada.' : 'A saída será aplicada ao conectar.'
    refresh()
    return id === state.output
  }
  const outputList = output && picker(box,'Saída de áudio','audiooutput',applyOutput)
  reset.onclick=()=>applyOutput('')
  function outputError() {
    if (abort.signal.aborted) return
    failure=true
    const text='Saída indisponível. O áudio afetado está silenciado. Escolha outra saída.'
    panel.hidden=false
    panel.open=true
    reset.hidden=false
    status.textContent=text
    notify(text)
  }
  async function refresh() {
    const current=++revision
    let list=[]
    try { list=await devices.enumerateDevices() } catch { /* system-managed devices */ }
    if (abort.signal.aborted || current !== revision) return
    if (call && output && state.output) {
      const available = list.some(d => d.kind === 'audiooutput' && d.deviceId === state.output)
      if (!available) {
        for (const peer of call.peers.values()) if (peer.audio) lockOutput(peer)
        if (!failure) outputError()
      } else if (checkRoute && !failure) {
        for (const peer of call.peers.values()) {
          if (!peer.audio) continue
          route(call,peer,state.output).then(ok=>{
            if (ok === false && call.peers.get(peer.id) === peer) outputError()
          })
        }
      }
      checkRoute=false
    }
    if (inputList) inputList(list,state.input)
    if (outputList) outputList(list,state.output)
    const showInput=input && !!box.querySelector('label:not([hidden]) select[data-device=audioinput]')
    const showOutput=output && !!box.querySelector('label:not([hidden]) select[data-device=audiooutput]')
    panel.hidden = !meter && !showInput && !showOutput && !failure
    reset.hidden = !output || !(failure || state.output)
    if (!showInput && !showOutput && meter) {
      status.textContent='A lista de dispositivos depende das permissões deste sistema.'
    } else if (showInput && !showOutput && !failure && !status.textContent) {
      status.textContent='O sistema controla a saída. No celular, mudar o microfone também pode mudar a saída.'
    }
    if (showInput || showOutput) title.textContent = call ? 'Dispositivos de áudio' : 'Configurar áudio'
  }
  const options={signal:abort.signal}
  panel.addEventListener('toggle',() => { if (!panel.open) stop(); else refresh() },options)
  devices?.addEventListener?.('devicechange',() => {
    if (call && output && state.output) {
      checkRoute=true
      for (const peer of call.peers.values()) if (peer.audio) lockOutput(peer)
    }
    refresh()
  },options)
  window.addEventListener('pagehide',stop,options)
  window.addEventListener('blackwire-background',stop,options)
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) stop() },options)
  panel.hidden=!meter
  refresh()
  return {
    outputError,
    dispose() { abort.abort(); stop(); panel.remove() }
  }
}
