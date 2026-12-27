// Original BLACKWIRE paths on a 24 px grid. Keep the W's inner peak
// and the same round cable ends from the app mark at small sizes.
const lock = 'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7.5 10V7a4.5 4.5 0 0 1 9 0v3M12 14v3'
const paths = {
  mark: 'M2 5l5 14 5-11 5 11 5-14M9.5 19l2.5-5 2.5 5',
  home: 'M2.5 10 11 3.3q1-.8 2 0l8.5 6.7M5 12v6q0 3 3 3h8q3 0 3-3v-6M9 17l3-6 3 6',
  user: 'M16.3 7.4a4.3 4.3 0 1 1-8.6 0 4.3 4.3 0 1 1 8.6 0ZM4.2 21C5 12.8 19 12.8 19.8 21',
  users: 'M12.5 8A4 4 0 1 1 4.5 8a4 4 0 1 1 8 0ZM2 20c.6-7.3 12.4-7.3 13 0M16 4.5c4 .9 4 6.1 0 7M17.5 15c2.4.5 4 2.1 4.5 5',
  userPlus: 'M13 7.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20c.6-7.4 13.4-7.4 14 0M16 10h6M19 7v6',
  group: 'M15.5 10a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM6 21c1-6.6 11-6.6 12 0M6 4c-3.3-.1-4.6 4.6-1 6.5M2 17c.3-2 1.4-3.2 3.4-3.7M18 4c3.3-.1 4.6 4.6 1 6.5M22 17c-.3-2-1.4-3.2-3.4-3.7',
  community: 'M10 3Q12 2 14 3l5.5 3q1.5.8 1.5 2.7v6.6q0 1.9-1.5 2.7L14 21q-2 1-4 0l-5.5-3Q3 17.2 3 15.3V8.7Q3 6.8 4.5 6ZM7 9l2.5 6 2.5-5 2.5 5L17 9',
  dm: 'M7 3.5h10q4 0 4 4v6q0 4-4 4h-6L5 21v-4.1Q3 16 3 13.5v-6q0-4 4-4ZM8 9h8M8 12.5h4',
  hash: 'M10 3 6 21M18 3l-4 18M4 8h17M3 16h17',
  lock, private: lock,
  plus: 'M4 12h16M12 4v16',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  settings: 'M9.8 2.5h4.4l.8 2.7 1.5.9 2.8-.6 2.2 3.8-2 2v1.5l2 2-2.2 3.8-2.8-.6-1.5.9-.8 2.6H9.8L9 18.9 7.5 18l-2.8.6-2.2-3.8 2-2v-1.5l-2-2 2.2-3.8 2.8.6L9 5.2ZM15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0Z',
  sliders: 'M3 7h3m6 0h9M3 17h9m6 0h3M12 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM18 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  panel: 'M6 4h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V7q0-3 3-3ZM9 4v16M15 4v16',
  grid: 'M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4ZM14 14h6v6h-6Z',
  bell: 'M5.5 10a6.5 6.5 0 0 1 13 0c0 4 2 5 2 6.5h-17c0-1.5 2-2.5 2-6.5ZM12 2v1.5M9.5 20q2.5 3 5 0',
  bellOff: 'M3 3l18 18M9 4.3a6.5 6.5 0 0 1 9.5 5.7q0 1.6.7 3.3M5.8 9Q5.5 13 3.5 16.5H16M9.5 20q2.5 3 5 0',
  volume: 'M3 9h4l5-4v14l-5-4H3ZM16 9q2.5 3 0 6M19 6q5 6 0 12',
  volumeOff: 'M3 9h4l5-4v14l-5-4H3ZM16 9.5l5 5m0-5-5 5',
  mic: 'M8.5 6a3.5 3.5 0 0 1 7 0v4a3.5 3.5 0 0 1-7 0ZM5 10a7 7 0 0 0 14 0M12 17v4.5M9 21.5h6',
  micOff: 'M3 3l18 18M9 4.5A3.5 3.5 0 0 1 15.5 6v5M5 10a7 7 0 0 0 11 5.8M19 10q0 1.6-.6 2.8M12 17v4.5M9 21.5h6',
  headphones: 'M3 15v-3a9 9 0 0 1 18 0v3M3 14h4v7H6q-3 0-3-3ZM21 14h-4v7h1q3 0 3-3Z',
  video: 'M5.5 5.5h7q3 0 3 3v7q0 3-3 3h-7q-3 0-3-3v-7q0-3 3-3ZM15.5 10l6-3.5v11l-6-3.5',
  videoOff: 'M3 3l18 18M10.5 5.5h2q3 0 3 3V10l6-3.5V16M2.5 8.5v7q0 3 3 3H13q1.5 0 2.5-1.5',
  phone: 'M4 3.5l3.3-.8 2.4 5.8-2.2 2.1q2 4 5.9 5.9l2.1-2.2 5.8 2.4-.8 3.3q-.5 2-4.1 1C10 19.3 4.7 14 3 7.6q-1-3.6 1-4.1Z',
  hangup: 'M2.5 13c1.8-6.6 17.2-6.6 19 0v2l-5.5 1.4-.9-3.7q-3.1-.8-6.2 0L8 16.4 2.5 15Z',
  screen: 'M7.5 17H5q-2.5 0-2.5-2.5v-8Q2.5 4 5 4h14q2.5 0 2.5 2.5v8Q21.5 17 19 17h-2.5M12 21V9m-4 4 4-4 4 4',
  fullscreen: 'M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6',
  live: 'M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM7.5 8a6 6 0 0 0 0 8M16.5 8a6 6 0 0 1 0 8M4.8 5a10 10 0 0 0 0 14M19.2 5a10 10 0 0 1 0 14',
  watch: 'M2 12C7 3 17 3 22 12 17 21 7 21 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  music: 'M9 17V6l11-3v11M9 17c0 4-6.5 5.5-6.5 1.5C2.5 15 9 13 9 17Zm11-3c0 4-6.5 5.5-6.5 1.5C13.5 12 20 10 20 14Z',
  activity: 'M2 12h4l3-8 5 16 3-8h5',
  send: 'M3 4l18 8-18 8 3-8ZM6 12h9',
  arrowLeft: 'M20 12H4m7-7-7 7 7 7',
  arrowRight: 'M4 12h16m-7-7 7 7-7 7',
  chevronDown: 'M5 9l7 7 7-7',
  close: 'M5 5l14 14M19 5 5 19',
  check: 'M3 12l6 6L21 6',
  more: 'M5 11.4v1.2M12 11.4v1.2M19 11.4v1.2',
  copy: 'M7 15H5q-2 0-2-2V5q0-2 2-2h8q2 0 2 2v2M11 9h8q2 0 2 2v8q0 2-2 2h-8q-2 0-2-2v-8q0-2 2-2Z',
  edit: 'M4.5 15 16 3.5q1.5-1.5 3 0l1.5 1.5q1.5 1.5 0 3L9 19.5 3 21ZM13.5 6l4.5 4.5',
  logout: 'M11 4H6q-3 0-3 3v10q0 3 3 3h5M10 12h11m-5-5 5 5-5 5',
  reset: 'M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6',
  pin: 'M12 3l9 9M14 5l-6 5H5l9 9v-3l5-6M3 21l6.5-6.5',
  reply: 'M10 5l-7 7 7 7v-4c5-1 9 0 11 3 0-7-4-10-11-10Z',
  smile: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8.5 9.5v.6M15.5 9.5v.6M8.5 14.5q3.5 4 7 0',
  at: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM16 8v6c0 3.2 5 2.5 5-2a9 9 0 1 0-5 8'
}

const ns = 'http://www.w3.org/2000/svg'
export function icon(name, size = 20) {
  if (typeof paths[name] !== 'string') throw new RangeError('Unknown BLACKWIRE icon')
  const svg = document.createElementNS(ns, 'svg')
  const attrs = {
    class: 'bw-icon', viewBox: '0 0 24 24', width: size, height: size,
    fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    focusable: 'false', 'aria-hidden': 'true', 'pointer-events': 'none'
  }
  for (const [key, value] of Object.entries(attrs)) svg.setAttribute(key, value)
  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', paths[name])
  svg.append(path)
  return svg
}

const ids = {
  login: 'arrowRight', signup: 'userPlus', recover: 'lock', guest: 'user', cancelProfile: 'arrowLeft',
  people: 'users', newRoom: 'plus', me: 'user', logout: 'logout', back: 'arrowLeft',
  members: 'group', sessions: 'music', close: 'close'
}
const joins = { voice: 'phone', video: 'video', live: 'live', watch: 'watch' }
const actions = {
  mic: 'mic', ptt: 'activity', hold: 'mic', deafen: 'volume', camera: 'video', screen: 'screen',
  play: 'volume', preview: 'watch', fullscreen: 'fullscreen', leave: 'hangup',
  'receive-video': 'video', 'retry-video': 'reset', 'limit-video': 'sliders', 'retry-rate': 'reset',
  'switch-camera': 'video', 'flip-camera': 'reset', 'cancel-camera': 'close',
  'test-mic': 'mic', 'default-output': 'headphones'
}
const pressed = { mic: 'micOff', deafen: 'volumeOff', 'receive-video': 'videoOff' }
const forms = { write: 'send', friend: 'userPlus', profile: 'check' }

// Older dynamic controls have neither an ID nor an action. Only match
// their own literal labels, never the text of a room, message or profile.
const labels = {
  'Entrar na sala': 'arrowRight', Conversar: 'dm', Aceitar: 'check', Recusar: 'close',
  Cancelar: 'close', Bloquear: 'lock', Remover: 'close', 'Enviar convite': 'send',
  'Criar sala': 'plus', 'Sair da sala': 'logout', 'Adicionar à fila': 'plus',
  'Mensagens anteriores': 'reset'
}
function glyph(button) {
  const { icon, action, join, suggest } = button.dataset
  if (icon != null) return icon
  if (join) return joins[join]
  if (action) {
    if (button.getAttribute('aria-pressed') === 'true' && pressed[action]) return pressed[action]
    return actions[action]
  }
  if (suggest != null) return 'reply'
  if (button.id) return ids[button.id]
  if (button.form && forms[button.form.id]) return forms[button.form.id]
  if (button.matches('.person > button, #details button, #messages > button')) return labels[button.textContent]
}

function decorate(button) {
  const name = glyph(button)
  const current = button.querySelector('svg[data-auto-icon]')
  if (typeof paths[name] !== 'string' || button.querySelector('svg.bw-icon:not([data-auto-icon])')) {
    current?.remove()
    return
  }
  if (current?.dataset.autoIcon === name) return
  const next = icon(name, 18)
  next.dataset.autoIcon = name
  if (current) current.replaceWith(next)
  else button.prepend(next)
}

// Existing controls replace textContent on state changes, including mute.
// Reconcile only changed buttons and newly mounted subtrees, once per batch.
// Keep the original button, focus, listeners, accessible name and tab order.
export function installIcons(root = document.body) {
  const observer = new MutationObserver(records => {
    const buttons = new Set()
    for (const { target, addedNodes } of records) {
      if (target.localName === 'button') {
        buttons.add(target)
        continue
      }
      for (const node of addedNodes) {
        if (node.nodeType !== 1 || node.namespaceURI === ns) continue
        if (node.localName === 'button') buttons.add(node)
        else if (node.childElementCount) node.querySelectorAll('button').forEach(b => buttons.add(b))
      }
    }
    for (const button of buttons) if (root.contains(button)) decorate(button)
  })
  root.querySelectorAll('button').forEach(decorate)
  observer.observe(root, {
    subtree: true, childList: true, attributes: true,
    attributeFilter: ['data-icon', 'data-action', 'data-join', 'data-suggest', 'aria-pressed']
  })
  return () => observer.disconnect()
}
