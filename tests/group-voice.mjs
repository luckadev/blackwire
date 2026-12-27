// Cloud CI only. Observe an actual three-way mesh, using disposable accounts,
// native browser RTCStatsReports and virtual microphones. Never log page text,
// Playwright exceptions, identifiers, raw candidates, descriptions or secrets.
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

let phase = 'fixture preflight'
const clients = []
const browsers = []
const liveOffers = new WeakMap()
const labels = Array.from({length: 3}, () => 'p_' + randomUUID().slice(0, 12).replaceAll('-', ''))
const files = new Map([
  ['/', 'text/html'], ['/app.js', 'text/javascript'], ['/mark.svg', 'image/svg+xml'],
  ['/ui.css', 'text/css'], ['/media.css', 'text/css']
])
const server = createServer(async (req, res) => {
  if (!files.has(req.url)) return res.writeHead(404).end()
  try {
    const data = await readFile('dist' + (req.url === '/' ? '/index.html' : req.url))
    res.writeHead(200, { 'Content-Type': files.get(req.url) + '; charset=utf-8' })
    res.end(data)
  } catch {
    res.writeHead(500).end()
  }
})

function check(condition) {
  if (!condition) throw new Error('Group voice check failed')
}

// Runs inside each browser. Match inbound audio to the actual MediaStreamTrack
// held by each participant's player. Pin the exact connection objects to check
// which paths were closed and that the surviving pair was never replaced.
function observe() {
  // Observe the actual value at the first play request, before a later UI
  // update could hide a brief return to full volume.
  const firstVolume = new WeakMap()
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function (...args) {
    if (this.tagName === 'AUDIO' && !firstVolume.has(this)) firstVolume.set(this, this.volume)
    return play.apply(this, args)
  }
  window.firstVolume = player => firstVolume.get(player)
  const Native = window.RTCPeerConnection
  const all = new Set()
  const pinned = new Map()
  window.RTCPeerConnection = class extends Native {
    constructor(...args) {
      super(...args)
      all.add(this)
    }
  }
  window.peerCount = () => all.size
  window.pinLive = () => {
    const card = document.querySelector('#media [data-peer][data-state=connected]')
    const audio = card?.querySelector('audio'), video = card?.querySelector('video')
    if (!audio || audio.paused || audio.muted || audio.readyState < 2 ||
        !video || video.paused || video.videoWidth === 0 || video.readyState < 2) return false
    const active = [...all].filter(pc => pc.connectionState !== 'closed')
    if (active.length !== 1) return false
    const [pc] = active
    const tracks = [audio.srcObject.getAudioTracks()[0],video.srcObject.getVideoTracks()[0]]
    if (!tracks.every(t => t.readyState === 'live' && pc.getReceivers().some(r => r.track === t))) return false
    window.liveClosed = () => pc.connectionState === 'closed' && !card.isConnected &&
      !document.querySelector('#media [data-peer]') && tracks.every(t => t.readyState === 'ended') &&
      [audio,video].every(p => p.paused && p.muted && !p.srcObject)
    return true
  }
  window.groupSample = async ({ expected, pin }) => {
    const players = [...document.querySelectorAll('#media [data-peer]')]
    const active = [...all].filter(pc => pc.connectionState !== 'closed')
    if (active.length !== expected.length || players.length !== expected.length) return null
    if (pinned.size && [...pinned].some(([name, pc]) =>
      !expected.includes(name) && pc.connectionState !== 'closed')) return null
    const matched = new Map()
    const measurements = []
    for (const name of expected) {
      const card = players.find(el => el.querySelector('strong')?.textContent === name)
      const player = card?.querySelector('audio')
      if (!player || player.readyState < 2 || player.paused || player.muted || !player.srcObject) return null
      const [track] = player.srcObject.getAudioTracks()
      if (!track || track.readyState !== 'live') return null
      const pc = active.find(item => item.getReceivers().some(receiver => receiver.track === track))
      if (!pc || pc.connectionState !== 'connected' || !['connected', 'completed'].includes(pc.iceConnectionState)) return null
      if (pinned.size && pinned.get(name) !== pc) return null
      const report = await pc.getStats()
      const audio = [...report.values()].filter(s => s.type === 'inbound-rtp' && s.kind === 'audio')
      if (audio.length !== 1) return null
      const s = audio[0]
      const counters = {
        time: player.currentTime, packets: s.packetsReceived, bytes: s.bytesReceived, samples: s.totalSamplesReceived,
        energy: s.totalAudioEnergy, seconds: s.totalSamplesDuration
      }
      if (!Object.values(counters).every(Number.isFinite) || counters.packets <= 0) return null
      matched.set(name, pc)
      measurements.push(counters)
    }
    if (new Set(matched.values()).size !== expected.length) return null
    if (pin) for (const [name, pc] of matched) pinned.set(name, pc)
    const closed = [...pinned.values()].filter(pc => pc.connectionState === 'closed').length
    return { closed, measurements }
  }
}

let browserErrors = 0
async function openClient(origin) {
  const browser = await chromium.launch({ headless: true, args: [
    '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
    '--autoplay-policy=no-user-gesture-required'
  ] })
  browsers.push(browser)
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  // Count only incoming live offers in this disposable lab. Keep no frames.
  liveOffers.set(page, 0)
  page.on('websocket', socket => socket.on('framereceived', ({ payload }) => {
    try {
      const frame = JSON.parse(payload.toString())
      const event = Array.isArray(frame) ? frame[4] : frame.payload
      const data = event?.data ?? event
      if (data?.table !== 'signals' || data.record?.kind !== 'description') return
      const body = data.record.payload
      const msg = typeof body === 'string' ? JSON.parse(body) : body
      if (msg?.mode === 'live' && msg.description?.type === 'offer')
        liveOffers.set(page, liveOffers.get(page) + 1)
    } catch {
      // Other Realtime frames may be binary.
    }
  }))
  page.setDefaultTimeout(18000)
  page.on('pageerror', () => { browserErrors++ })
  page.on('response', res => {
    const url = new URL(res.url())
    if (url.pathname.startsWith('/rest/v1/rpc/') && res.status() >= 400)
      console.error('RPC error status', res.status())
  })
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if ([origin, 'http://127.0.0.1:54321'].includes(url.origin)) return route.continue()
    browserErrors++
    return route.abort()
  })
  await page.addInitScript(observe)
  await page.goto(origin)
  return page
}

const button = (scope, name) => scope.getByRole('button', { name, exact: true })
const ready = page => page.locator('#network[data-ok=true]').waitFor()

async function signup(page, i) {
  const email = labels[i] + '@example.org'
  const password = randomUUID() + '!aA'
  await page.fill('#email', email)
  await page.fill('#password', password)
  await page.click('#signup')
  await page.fill('#display', labels[i])
  await page.fill('#handle', labels[i])
  await button(page, 'Salvar perfil').click()
  await ready(page)
  // Match the two-party suite: start the room with independent password logins.
  await page.click('#logout')
  await page.locator('#email').waitFor()
  await page.fill('#email', email)
  await page.fill('#password', password)
  await page.click('#login')
  await ready(page)
  await page.locator('#me').filter({ hasText: labels[i] }).waitFor()
}

// The server sees the viewer's request normally, but its HTTP confirmation
// is held while a real offer arrives over Realtime and the presenter is demoted.
async function revokeDuringJoin(viewer, demote) {
  phase = 'hold the viewer registration until a live offer arrives'
  const created = await viewer.evaluate(() => window.peerCount())
  const offers = liveOffers.get(viewer)
  const path = '**/rest/v1/rpc/signal'
  let release
  const gate = new Promise(resolve => { release = resolve })
  const hold = async route => {
    const request = route.request()
    if (request.method() !== 'POST' || request.postDataJSON()?.p_kind !== 'hello')
      return route.continue()
    const response = await route.fetch()
    await gate
    await route.fulfill({ response })
  }
  await viewer.route(path, hold)
  try {
    await viewer.click('#media [data-join=watch]')
    const deadline = performance.now() + 12000
    while (liveOffers.get(viewer) === offers && performance.now() < deadline) await delay(50)
    check(liveOffers.get(viewer) > offers)
    phase = 'demote the presenter while the viewer still awaits registration'
    await demote()
    check(await viewer.locator('#media[data-mode=joining]').count() === 1)
  } finally {
    release()
    await viewer.unroute(path, hold)
  }
  phase = 'the queued live offer must not create even a transient peer'
  await viewer.locator('#media[data-mode=watch]').waitFor()
  await delay(500)
  check(await viewer.evaluate(() => window.peerCount()) === created)
  console.log('Revoked live offer received during registration created zero new peers')
}

// Delay registration before the POST reaches the disposable service.
async function interruptedRegistration(page,other) {
  phase = 'capture begins but the initial live registration has not reached the server'
  const path = '**/rest/v1/rpc/signal'
  let release, arrived = false, left = false, cleaned = false
  const gate = new Promise(resolve=>{release=resolve})
  const hold = async route => {
    const request=route.request()
    if (request.method()!=='POST') return route.continue()
    const type=request.postDataJSON()?.p_kind
    if (type==='hello') {
      arrived=true
      await gate
      if (!left) return route.abort()
    }
    if (type==='hello' || type==='bye') {
      const response=await route.fetch()
      check(response.ok())
      if (type==='bye') {
        if (left) cleaned=true
        left=true
      }
      return route.fulfill({response})
    }
    return route.continue()
  }
  await page.evaluate(()=>{
    const devices=navigator.mediaDevices,original=devices.getUserMedia
    devices.getUserMedia=async options=>{
      devices.getUserMedia=original
      const stream=await original.call(devices,options)
      const tracks=stream.getTracks()
      window.localTracks=()=>tracks.map(t=>t.readyState)
      return stream
    }
  })
  await page.route(path,hold)
  try {
    await page.click('#media [data-join=live]')
    await page.waitForFunction(()=>window.localTracks?.().length===2&&window.localTracks().every(t=>t==='live'))
    const start=performance.now()
    while(!arrived && performance.now()-start<4000) await delay(40)
    check(arrived)
    phase = 'camera and microphone must stop if registration never completes'
    const stopped=await page.waitForFunction(()=>window.localTracks().every(t=>t==='ended'),null,{timeout:18500})
      .then(()=>true,()=>false)
    const states=await page.evaluate(()=>window.localTracks())
    console.log('Unconfirmed registration track states',states,'elapsed ms',Math.round(performance.now()-start))
    check(stopped && states.length===2 && states.every(t=>t==='ended'))
    await page.locator('#media[data-mode=idle]').waitFor({timeout:1500})
    const ended=performance.now()
    while(!left && performance.now()-ended<3000) await delay(50)
    check(left)
    console.log('Both local tracks ended before registration returned, observed ms',Math.round(ended-start))
    phase = 'late registration must release the presenter slot'
    release()
    const deadline=performance.now()+5000
    while(!cleaned && performance.now()<deadline) await delay(50)
    check(cleaned)
    check(await page.locator('#media[data-mode=idle]').count()===1)
  } finally {
    release()
    await page.unroute(path,hold)
  }
  await other.click('#media [data-join=live]')
  await other.locator('#media[data-mode=live]').waitFor({timeout:5000})
  const closed=other.waitForResponse(r=>new URL(r.url()).pathname==='/rest/v1/rpc/signal' &&
    r.request().method()==='POST' && r.request().postDataJSON()?.p_kind==='bye' && r.ok())
  await other.click('#media [data-action=leave]')
  await closed
  await other.locator('#media[data-mode=idle]').waitFor()
  console.log('Late registration closed, second authorized presenter took the slot')
}

// Delay only the presenter's roster response. Its live connection cannot rely
// on a successful bye after a demotion, so the viewer must enforce the change.
async function revokeLive() {
  const [owner, presenter, viewer] = clients
  const row = page => page.locator('#details .person').filter({hasText:labels[1]})
  const role = async value => {
    await owner.click('#members')
    await button(row(owner),value).click()
    await owner.locator('#panel').waitFor({state:'hidden'})
  }
  const startLive = async (testJoin=false) => {
    await role('Promover')
    await presenter.locator('#media [data-join=live]').waitFor()
    await viewer.click('#members')
    await row(viewer).locator('small').filter({hasText:'Moderação'}).waitFor()
    await viewer.click('#close')
    if (testJoin) await interruptedRegistration(presenter,owner)
    await presenter.click('#media [data-join=live]')
    await presenter.locator('#media[data-mode=live]').waitFor()
  }
  const presencePath = '**/rest/v1/presence*'
  const ownerStatus = viewer.locator('#inbox .person').filter({hasText:labels[0]}).locator('small')
  const unavailable = route => route.request().method() !== 'GET' ? route.continue() :
    route.fulfill({status:503, headers:{'access-control-allow-origin':'*'}, json:{message:'Fixture unavailable'}})
  const demote = async (failPresence = false) => {
    // Keep the roster open to observe the viewer's own Realtime refresh.
    await viewer.click('#members')
    await row(viewer).locator('small').filter({hasText:'Moderação'}).waitFor()
    if (failPresence) {
      phase = 'verify successful membership read and isolated viewer presence 503'
      await viewer.route(presencePath, unavailable)
      const response = (path, status) => viewer.waitForResponse(r =>
        new URL(r.url()).pathname === '/rest/v1/' + path && r.request().method() === 'GET' && r.status() === status)
      await Promise.all([response('members', 200), response('presence', 503), role('Tornar membro')])
      console.log('Viewer roster returned 200 while the optional presence request returned 503')
      phase = 'viewer must process demotion despite the isolated presence 503'
    } else await role('Tornar membro')
    await row(viewer).locator('small').filter({hasText:'Membro'}).waitFor()
    await viewer.click('#close')
  }
  const lostAccess = async () => {
    await presenter.locator('#media[data-mode=idle]').waitFor()
    check(await presenter.locator('#media [data-join=live]').count() === 0)
  }
  const stopWatching = async () => {
    await viewer.click('#media [data-action=leave]')
    await viewer.locator('#media[data-mode=idle]').waitFor()
  }
  phase = 'promote a member for a live broadcast'
  await startLive(true)
  phase = 'receive live audio and video before revocation'
  await viewer.click('#media [data-join=watch]')
  await viewer.waitForFunction(() => window.pinLive())
  const path = '**/rest/v1/members*'
  let release, delayed = false
  const gate = new Promise(resolve => { release = resolve })
  const hold = async route => {
    delayed = true
    await gate
    await route.continue()
  }
  await presenter.route(path, hold)
  try {
    phase = 'viewer observes demotion before the presenter'
    await ownerStatus.filter({hasText:'Online'}).waitFor({state:'attached'})
    await demote(true)
    phase = 'viewer must detach both players and close the revoked live peer'
    await viewer.waitForFunction(() => window.liveClosed(),null,{timeout:6000})
    await delay(500)
    check(delayed && await presenter.locator('#media[data-mode=live]').count() === 1)
    check(await viewer.evaluate(() => window.liveClosed()))
    check(await viewer.locator('#media[data-mode=watch]').count() === 1)
    console.log('Viewer closed the revoked live peer before presenter roster refresh')
    phase = 'unavailable presence must not claim a friend is online or away'
    await ownerStatus.filter({hasText:'Status desconhecido'}).waitFor({state:'attached'})
    console.log('Unknown presence displayed independently of the applied role change')
  } finally {
    release()
    await presenter.unroute(path,hold)
    await viewer.unroute(presencePath, unavailable)
  }
  phase = 'presenter loses live access and is subsequently promoted again'
  await lostAccess()
  await startLive()
  phase = 'a successful refresh restores the friend status'
  await ownerStatus.filter({hasText:'Online'}).waitFor({state:'attached'})
  phase = 'the same viewer session receives the newly authorized broadcast'
  await viewer.waitForFunction(() => window.pinLive())
  console.log('New promotion restored live audio and video without rejoining watch')
  await stopWatching()
  await presenter.locator('#media [data-peer]').waitFor({state:'detached'})

  await revokeDuringJoin(viewer, demote)
  phase = 'presenter explicitly loses live access and all users return to voice'
  await lostAccess()
  await stopWatching()

  phase = 'establish fresh live before interrupting both membership reads'
  await startLive()
  await viewer.click('#media [data-join=watch]')
  await viewer.waitForFunction(()=>window.pinLive())
  await presenter.evaluate(()=>{
    // Capture only the lifetimes of this participant's outgoing tracks.
    const track=document.querySelector('#media video[aria-label="Prévia local"]').srcObject.getVideoTracks()[0]
    window.stoppedCamera=()=>track.readyState==='ended'
  })
  let resumeRead, stalled=false
  const paused=new Promise(resolve=>{resumeRead=resolve})
  const stall=async route=>{
    if (route.request().method()!=='GET') return route.continue()
    stalled=true
    await paused
    await route.continue().catch(()=>{})
  }
  await presenter.route(path,stall)
  await viewer.route(path,unavailable)
  try {
    phase = 'viewer sees a failed membership read on demotion while presenter read hangs'
    await Promise.all([viewer.waitForResponse(r=>
      new URL(r.url()).pathname==='/rest/v1/members' && r.status()===503),role('Tornar membro')])
    phase = 'viewer must close the live connection on an essential read failure'
    await viewer.waitForFunction(()=>window.liveClosed(),null,{timeout:7500})
    await viewer.locator('#media[data-mode=idle]').waitFor({timeout:2000})
    check(stalled && !await presenter.evaluate(()=>window.stoppedCamera()))
    phase = 'a retry cannot start watching from stale membership data'
    const before=await viewer.evaluate(()=>window.peerCount())
    await viewer.click('#media [data-join=watch]')
    await viewer.locator('#media[data-mode=idle]').waitFor({timeout:7500})
    check(await viewer.evaluate(()=>window.peerCount())===before)
    phase = 'presenter must release the camera when the essential read times out'
    await presenter.waitForFunction(()=>window.stoppedCamera(),null,{timeout:15000})
    await presenter.locator('#media[data-mode=idle]').waitFor()
    console.log('Viewer stopped on failed membership read, stale retry blocked, presenter camera stopped on timeout')
  } finally {
    resumeRead()
    await viewer.unroute(path,unavailable)
    await presenter.unroute(path,stall)
  }
  phase = 'refresh access after interruption without reopening either live endpoint'
  for (const page of [viewer,presenter]) {
    await page.click('#members')
    await row(page).locator('small').filter({hasText:'Membro'}).waitFor()
    await page.click('#close')
    await page.locator('#media[data-mode=idle]').waitFor()
  }
  await lostAccess()
  check(await presenter.evaluate(()=>window.stoppedCamera()))
  console.log('Recovered room access without resuming capture after demotion')
}

async function setup() {
  phase = 'three independent signups'
  await Promise.all(clients.map(signup))
  const owner = clients[0]
  for (const i of [1, 2]) {
    phase = 'submit friend request ' + i
    await owner.fill('#friendHandle', labels[i])
    await button(owner, 'Adicionar').click()
    phase = 'await acceptance control ' + i
    await button(clients[i], 'Aceitar').click()
    phase = 'await accepted friendship on both sides ' + i
    await button(clients[i], 'Conversar').waitFor()
    await button(owner, 'Conversar').nth(i-1).waitFor()
  }
  phase = 'create group'
  await owner.click('#newRoom')
  await owner.fill('#roomName', 'Ensaio')
  await owner.selectOption('#roomKind', 'group')
  await button(owner, 'Criar sala').click()
  await owner.locator('#media [data-join=voice]').waitFor()
  phase = 'send and accept both invitations'
  for (const i of [1, 2]) {
    phase = 'invite member ' + i
    await owner.click('#members')
    await owner.fill('#inviteHandle', labels[i])
    await button(owner.locator('#details'), 'Enviar convite').click()
    await owner.locator('#panel').waitFor({ state: 'hidden' })
    phase = 'accept group invitation ' + i
    await button(clients[i], 'Entrar na sala').click()
    await clients[i].locator('#media [data-join=voice]').waitFor()
  }
  phase = 'confirm membership on all three clients'
  for (const page of clients) {
    await page.click('#members')
    for (const name of labels) await page.locator('#details .person b').filter({ hasText: name }).waitFor()
    await page.click('#close')
    await ready(page)
  }
  await revokeLive()
  phase = 'enter group voice'
  for (const page of clients) {
    await page.click('#media [data-join=voice]')
    await page.locator('#media[data-mode=voice]').waitFor()
  }
}

async function snapshot(memberCount, pin = false) {
  return Promise.all(clients.map((page, index) => page.evaluate(
    args => window.groupSample(args),
    { pin, expected: index >= memberCount ? [] : labels.slice(0, memberCount).filter((_, i) => i !== index) }
  )))
}

async function waitForPaths(memberCount, timeout) {
  const deadline = performance.now() + timeout
  while (performance.now() < deadline) {
    const result = await snapshot(memberCount)
    if (result.every(Boolean)) return result
    await delay(200)
  }
  throw new Error('Missing media paths')
}

// Compare two snapshots for each individual receiver, without pooling energy
// across a participant's audio streams. Concealed samples alone cannot pass.
async function measure(memberCount) {
  const before = await snapshot(memberCount, memberCount === 3)
  check(before.every(Boolean))
  await delay(2600)
  const after = await snapshot(memberCount)
  check(after.every(Boolean))
  const changes = after.map(({measurements}, client) => measurements.map((end, path) => {
    const start = before[client].measurements[path]
    const packets = end.packets - start.packets
    const bytes = end.bytes - start.bytes
    const samples = end.samples - start.samples
    const seconds = end.seconds - start.seconds
    const energy = end.energy - start.energy
    check(end.time > start.time + 0.35)
    check(packets > 0 && bytes > 0 && samples > 0 && seconds >= 1.5 && energy > 0)
    const rms = Math.sqrt(energy / seconds)
    check(rms > 0.0001)
    return { packets, bytes, samples, energy: +energy.toFixed(6), rms: +rms.toFixed(6) }
  }))
  check(changes.flat().length === memberCount * (memberCount - 1))
  console.log('Synthetic input, per-receiver native RTP deltas by client', JSON.stringify(changes))
}

// In a direct room both contacts may present, including the recipient whose
// stored role is "member". Exercise this after all previous peers have closed.
async function directLive() {
  phase = 'direct message recipient can present without a moderator role'
  const [viewer, presenter] = clients
  await viewer.click('#people')
  await button(viewer.locator('#inbox .person').filter({hasText:labels[1]}),'Conversar').click()
  await presenter.locator('#rooms button').filter({hasText:labels[0]}).click()
  await viewer.click('#members')
  await viewer.locator('#details .person').filter({hasText:labels[1]})
    .locator('small').filter({hasText:'Membro'}).waitFor()
  await viewer.click('#close')
  await viewer.click('#media [data-join=watch]')
  await viewer.locator('#media[data-mode=watch]').waitFor()
  await presenter.click('#media [data-join=live]')
  await viewer.waitForFunction(() => window.pinLive())
  await Promise.all([viewer,presenter].map(async page => {
    await page.click('#media [data-action=leave]')
    await page.locator('#media[data-mode=idle]').waitFor()
  }))
  check(await viewer.evaluate(() => window.liveClosed()))
  console.log('DM recipient with member role presented live audio and video')
}

// Each listener owns their mix until they leave. A returning speaker gets
// a new RTCPeerConnection and a new player, not a new volume preference.
async function peerVolume() {
  const [a, b, c] = clients
  const card = (page, i) => page.locator('#media [data-peer]').filter({hasText:labels[i]})
  const slider = (page, i) => card(page, i).locator('input[type=range]')
  const verify = async (page, i, volume, initial = volume) => {
    const levels = await card(page, i).evaluate(el => {
      const audio = el.querySelector('audio')
      return [Number(el.querySelector('input[type=range]').value), audio.volume, window.firstVolume(audio)]
    })
    check(levels[0] === volume && levels[1] === volume && levels[2] === initial)
  }
  const rejoin = async i => {
    const page = clients[i]
    await page.click('#media [data-action=leave]')
    await page.locator('#media[data-mode=idle]').waitFor()
    for (const other of clients) {
      if (other !== page) await card(other, i).waitFor({state:'detached'})
    }
    await page.click('#media [data-join=voice]')
    await waitForPaths(3, 48000)
  }

  phase = 'set independent listener levels for the same speaker'
  await slider(a, 1).press('Home')
  await slider(c, 1).press('Home')
  for (let i = 0; i < 5; i++) await slider(c, 1).press('ArrowRight')
  await verify(a, 1, 0, 1)
  await verify(c, 1, 0.25, 1)
  await verify(b, 0, 1)
  await verify(a, 2, 1)

  phase = 'rejoin the speaker and observe all six new or retained audio paths'
  await rejoin(1)
  phase = 'a returning speaker must stay silent from the first play request'
  await verify(a, 1, 0)
  await verify(c, 1, 0.25)
  await verify(a, 2, 1)
  console.log('Returning speaker retained independent listener volumes of zero and one quarter before playback')

  phase = 'leaving resets only the departing listener volume preferences'
  await rejoin(0)
  await verify(a, 1, 1)
  await verify(a, 2, 1)
  await verify(c, 1, 0.25)
  await slider(c, 1).press('End')
  await verify(c, 1, 1, 0.25)
  console.log('Rejoining listener returned to full volume while the other listener kept the same mix')
}

async function run() {
  check(process.env.BW_FIXTURES === '1' && process.env.GITHUB_ACTIONS === 'true')
  const html = await readFile('dist/index.html', 'utf8')
  check(html.includes('connect-src http://127.0.0.1:54321 ws://127.0.0.1:54321;'))
  check((await readFile('dist/app.js', 'utf8')).includes('http://127.0.0.1:54321'))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  phase = 'browser startup'
  const origin = 'http://127.0.0.1:' + server.address().port
  for (let i = 0; i < 3; i++) clients.push(await openClient(origin))
  await setup()
  phase = 'six connected voice directions'
  await waitForPaths(3, 48000)
  await peerVolume()
  phase = 'six active inbound audio streams'
  await measure(3)

  phase = 'remove one member with the room owner controls'
  const [owner, remaining, removed] = clients
  await owner.click('#members')
  const target = owner.locator('#details .person').filter({ hasText: labels[2] })
  const start = performance.now()
  await button(target, 'Remover').click()
  await owner.locator('#panel').waitFor({ state: 'hidden' })
  await removed.locator('#directory').waitFor()
  phase = 'confirm closure at all four affected connection endpoints'
  const result = await waitForPaths(2, 12000)
  const closed = result.map(r => r.closed)
  check(closed[0] === 1 && closed[1] === 1 && closed[2] === 2)
  check(await removed.locator('#rooms button').count() === 0)
  console.log('Closed original peer connections per browser', closed, 'observed ms after removal click', Math.round(performance.now() - start))
  phase = 'remaining original connection still carries audio both ways'
  await measure(2)
  phase = 'clean exit'
  await Promise.all([owner, remaining].map(async page => {
    await page.click('#media[data-mode=voice] [data-action=leave]')
    await page.locator('#media[data-mode=idle]').waitFor()
  }))
  const ended = await waitForPaths(0, 6000)
  check(ended.every(r => r.closed === 2))
  await directLive()
  check(browserErrors === 0)
  console.log('Three independent browsers, six active inbound streams, two links closed by removal, one bidirectional link preserved')
}

try {
  await run()
} catch {
  console.error('Group voice failed during phase', phase)
  for (const page of clients) {
    const counts = await page.evaluate(() => ({
      online: !!document.querySelector('#network[data-ok=true]'),
      inVoice: !!document.querySelector('#media[data-mode=voice]'),
      contacts: document.querySelectorAll('#inbox .person').length,
      rooms: document.querySelectorAll('#rooms button').length,
      peers: document.querySelectorAll('#media [data-peer]').length,
      connected: document.querySelectorAll('#media [data-peer][data-state=connected]').length,
      received: [...document.querySelectorAll('#media output[data-audio-bytes]')].map(el => Number(el.dataset.audioBytes))
    })).catch(() => null)
    console.error('Aggregate client state', counts)
  }
  process.exitCode = 1
} finally {
  await Promise.allSettled(browsers.map(browser => browser.close()))
  server.close()
}
