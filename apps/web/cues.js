// Local, non-musical UI signals. Each is one short, damped sweep.
// Label, preference group, duration (ms), start/end frequency (Hz), cooldown (ms).
const signals = {
  message:   ['Mensagem', 'messages', 95, 1280, 830, 1200],
  invite:    ['Convite', 'messages', 185, 590, 1450, 2000],
  voice:     ['Chamada de voz', 'calls', 155, 370, 800, 550],
  video:     ['Câmera ligada', 'calls', 115, 820, 1540, 550],
  live:      ['Início da live', 'calls', 220, 290, 1330, 650],
  watch:     ['Entrada na live', 'calls', 175, 1130, 540, 650],
  connected: ['Participante conectado', 'calls', 80, 735, 1020, 950],
  leave:     ['Saída', 'calls', 165, 610, 235, 450]
}

function impulse(ctx, ms, from, to) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, Math.round(ms * rate / 1000), rate)
  const data = buffer.getChannelData(0)
  let phase = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / (data.length - 1)
    const envelope = Math.min(1, i / (.004 * rate)) * (1 - t) ** 2
    data[i] = Math.sin(phase) * envelope
    phase += 2 * Math.PI * (from + t * (to - from)) / rate
  }
  return buffer
}

function preferences(host, key) {
  let saved
  try { saved = JSON.parse(host.localStorage.getItem(key)) } catch { /* memory only */ }
  return {
    quiet: saved?.quiet === true,
    messages: saved?.messages !== false,
    calls: saved?.calls !== false,
    volume: Number.isInteger(saved?.volume) ? Math.max(0, Math.min(100, saved.volume)) : 35
  }
}

export function createCues(host = globalThis) {
  const events = ['pointerdown','pointerup','keydown','click']
  const recent = new Map()
  let key, prefs, ctx, active, busyUntil = 0

  function unlock(event) {
    if (!event.isTrusted || !key || prefs.quiet || !prefs.volume) return
    try {
      if (!ctx || ctx.state === 'closed') {
        const Audio = host.AudioContext || host.webkitAudioContext
        if (!Audio) return
        ctx = new Audio()
      }
      if (ctx.state !== 'running') ctx.resume()?.catch(() => {})
    } catch { /* A WebView may not support Web Audio. */ }
  }

  function stop() {
    try { active?.stop() } catch { /* already ended */ }
    active = null
  }

  function reset() {
    for (const type of events) host.document?.removeEventListener(type, unlock, true)
    stop()
    try { ctx?.close()?.catch(() => {}) } catch { /* already closed */ }
    key = prefs = ctx = null
    recent.clear()
    busyUntil = 0
  }

  function account(id) {
    if (!id) return reset()
    const next = 'blackwire.cues.v1.' + id
    if (key === next) return
    reset()
    key = next
    prefs = preferences(host, key)
    for (const type of events) host.document?.addEventListener(type, unlock, true)
  }

  function play(name) {
    if (!key || !Object.prototype.hasOwnProperty.call(signals, name) || prefs.quiet || !prefs.volume) return false
    const [,group,ms,from,to,cooldown] = signals[name]
    // Never queue a stale notification to sound on the next user gesture.
    if (!prefs[group] || ctx?.state !== 'running') return false
    try {
      const now = host.performance.now()
      if (now < busyUntil || now < recent.get(name)) return false
      const source = ctx.createBufferSource()
      const output = ctx.createGain()
      output.gain.value = .003 * prefs.volume
      source.buffer = impulse(ctx, ms, from, to)
      source.connect(output)
      output.connect(ctx.destination)
      source.onended = () => {
        source.disconnect()
        output.disconnect()
        if (active === source) active = null
      }
      stop()
      source.start()
      active = source
      busyUntil = now + ms + 25
      recent.set(name, now + cooldown)
      return true
    } catch { return false }
  }

  function settings(parent) {
    if (!key) return
    const current = prefs
    function add(container, tag, text, className) {
      const node = parent.ownerDocument.createElement(tag)
      if (className) node.className = className
      if (text) node.textContent = text
      container.append(node)
      return node
    }
    const section = add(parent, 'section', '', 'bw-sounds stack')
    add(section, 'h3', 'Sons do app')
    add(section, 'small', 'Não perturbe silencia os avisos neste dispositivo. O áudio das conversas continua igual.')
    function toggle(field, title) {
      const label = add(section, 'label', '', 'row')
      const input = add(label, 'input')
      input.type = 'checkbox'
      input.checked = current[field]
      add(label, 'span', title)
      input.onchange = () => update(field, input.checked)
    }
    toggle('quiet', 'Não perturbe')
    toggle('messages', 'Mensagens e convites')
    toggle('calls', 'Chamadas, vídeo e lives')
    const label = add(section, 'label')
    const percent = add(label, 'span')
    const volume = add(label, 'input')
    volume.type = 'range'
    volume.min = '0'
    volume.max = '100'
    volume.value = String(current.volume)
    volume.oninput = () => update('volume', Number(volume.value))
    const row = add(section, 'div', '', 'row')
    const select = add(row, 'select')
    select.setAttribute('aria-label', 'Som para testar')
    for (const [name,[title]] of Object.entries(signals)) add(select, 'option', title).value = name
    select.value = 'message'
    const preview = add(row, 'button', 'Testar som')
    preview.type = 'button'
    const feedback = add(section, 'small')
    feedback.setAttribute('role', 'status')

    function refresh() {
      percent.textContent = 'Volume dos avisos · ' + current.volume + '%'
      const disabled = current.quiet || !current.volume || !current[signals[select.value][1]]
      preview.disabled = disabled
      feedback.textContent = disabled ? 'Este aviso está silenciado.' : ''
      feedback.hidden = !disabled
    }
    function update(field, value) {
      if (prefs !== current) return
      current[field] = value
      if (!value || field === 'quiet') stop()
      refresh()
      try { host.localStorage.setItem(key, JSON.stringify(current)) }
      catch {
        feedback.textContent = 'Ajuste válido só nesta sessão.'
        feedback.hidden = false
      }
    }
    select.onchange = refresh
    preview.onclick = () => {
      if (prefs !== current || preview.disabled) return
      feedback.hidden = play(select.value)
      feedback.textContent = feedback.hidden ? '' : 'Aguarde um instante e teste de novo. O áudio pode estar bloqueado.'
    }
    refresh()
  }

  return { play, settings, reset, account, silent:()=>Boolean(prefs&&(prefs.quiet||!prefs.volume||(!prefs.messages&&!prefs.calls))) }
}
