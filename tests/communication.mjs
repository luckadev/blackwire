import {observeCues,assertCue} from './cues.mjs'
import {checkWorkspace,checkThread} from './workspace.mjs'
import {checkSuggestions} from './sessions.mjs'
import { strict as assert } from 'node:assert'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { chromium } from 'playwright'
import { verifyMedia } from './media.mjs'
import { verifyInviteCall } from './invite-call.mjs'

const files = {'/':'text/html','/ui.css':'text/css','/media.css':'text/css','/mark.svg':'image/svg+xml','/app.js':'text/javascript'}
const host = 'http://127.0.0.1:4123'
const server = createServer(async (req,res)=>{
  if (!Object.hasOwn(files,req.url)) return res.writeHead(404).end()
  const content = await readFile('dist'+(req.url==='/'?'/index.html':req.url))
  res.writeHead(200,{'Content-Type':files[req.url]+'; charset=utf-8'})
  res.end(content)
})
server.listen(4123,'127.0.0.1')
await once(server,'listening')
const browsers=[]
const pages=[]
const errors=[]
const button=(page,name)=>page.getByRole('button',{name,exact:true})
const visible=target=>target.waitFor({state:'visible',timeout:18000})
async function pageFor(width) {
  const browser=await chromium.launch({headless:true,args:[
    '--use-fake-device-for-media-stream=device-count=4','--use-fake-ui-for-media-stream',
    '--autoplay-policy=no-user-gesture-required'
  ]})
  browsers.push(browser)
  const page=await browser.newPage({viewport:{width,height:860}})
  pages.push(page)
  page.setDefaultTimeout(17000)
  page.on('pageerror',e=>{errors.push(e.name);console.error('Client error',e.name,e.message.slice(0,100))})
  page.on('request',req=>{
    if (!['127.0.0.1','localhost'].includes(new URL(req.url()).hostname)) errors.push('Unexpected external request')
  })
  page.on('response',res=>{
    if (res.status()>=400&&res.url().includes('/rest/v1/')) console.log('REST',new URL(res.url()).pathname,res.status())
  })
  // Observe real Chromium peer connections in this test process only.
  // Do not store SDP, ICE, addresses, track data, IDs or media.
  await page.addInitScript(() => {
    const peers = new Set()
    // Collect only browser state transitions and negotiation roles. No descriptions,
    // candidate details, account data or frames leave the browser.
    const history = []
    const Native = window.RTCPeerConnection
    window.RTCPeerConnection = class extends Native {
      constructor(...args) {
        super(...args)
        peers.add(this)
        const trace = { ice: [], connection: [], signaling: [] }
        history.push(trace)
        for (const [name, property] of [
          ['ice', 'iceConnectionState'], ['connection', 'connectionState'], ['signaling', 'signalingState']
        ]) {
          trace[name].push(this[property])
          this.addEventListener(property.toLowerCase() + 'change', () => trace[name].push(this[property]))
        }
      }
      close() {
        peers.delete(this)
        super.close()
      }
    }
    window.sendsCamera = track => track?.kind === 'video' && [...peers].some(pc =>
      pc.connectionState === 'connected' && pc.getSenders().some(sender => sender.track === track))
    window.iceProbe = () => ({
      history,
      active: [...peers].map(pc => ({
        ice: pc.iceConnectionState, connection: pc.connectionState, signaling: pc.signalingState,
        local: pc.currentLocalDescription?.type, remote: pc.currentRemoteDescription?.type
      }))
    })
    window.videoOutput = async () => {
      const live = [...peers].filter(pc => pc.connectionState === 'connected')
      if (live.length !== 1) return null
      const sender = live[0].getSenders().find(s => s.track?.kind === 'video')
      if (!sender || !sender.track.enabled || sender.track.readyState !== 'live') return null
      const layers = sender.getParameters().encodings
      if (!layers.length || !layers.every(e=>e.active===false)) return null
      const video = [...(await sender.getStats()).values()]
        .filter(r=>r.type==='outbound-rtp' && r.kind==='video')
      const total = key => video.reduce((count,r)=>count+(r[key]??0),0)
      return {bytes:total('bytesSent'),frames:total('framesEncoded'),reports:video.length}
    }
    window.videoCounters = async () => {
      const live = [...peers].filter(pc => pc.connectionState === 'connected')
      if (live.length !== 1) return null
      for (const r of (await live[0].getStats()).values()) {
        if (r.type === 'inbound-rtp' && r.kind === 'video') {
          return {bytes:r.bytesReceived,frames:r.framesDecoded}
        }
      }
      return null
    }
    window.inboundAudio = async (includeDisconnected = false) => {
      const live = [...peers].filter(pc => includeDisconnected || pc.connectionState === 'connected')
      if (live.length !== 1) return null
      for (const r of (await live[0].getStats()).values()) {
        if (r.type !== 'inbound-rtp' || r.kind !== 'audio') continue
        const { totalAudioEnergy: energy, totalSamplesDuration: duration } = r
        if (Number.isFinite(energy) && Number.isFinite(duration)) return { energy, duration, packets:r.packetsReceived, bytes:r.bytesReceived, discards:r.packetsDiscarded }
      }
      return null
    }
  })
  await observeCues(page)
  await page.goto(host)
  return page
}
async function user(page,handle) {
  const email=handle+'@example.org'
  const password=randomUUID()+'!aA'
  await page.fill('#email',email)
  await page.fill('#password',password)
  await page.click('#signup')
  await page.fill('#display',handle)
  await page.fill('#handle',handle)
  await button(page,'Salvar perfil').click()
  await visible(page.locator('#network[data-ok=true]'))
  await page.click('#logout')
  await visible(page.locator('#email'))
  await page.fill('#email',email)
  await page.fill('#password',password)
  await page.click('#login')
  await visible(page.locator('#network[data-ok=true]'))
}
async function create(page,kind,name) {
  await page.click('#newRoom')
  await page.fill('#roomName',name)
  await page.selectOption('#roomKind',kind)
  await button(page,'Criar sala').click()
  await visible(page.locator('#title').filter({hasText:name}))
  await visible(page.locator('[data-join=voice]'))
}
async function message(page,body) {
  await page.fill('#body',body)
  await button(page,'Enviar').click()
  await page.waitForFunction(()=>document.getElementById('body').value==='')
}
const checkLayout=async page=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth))
async function test() {
  const a=await pageFor(1440), b=await pageFor(1024)
  const seed=randomUUID().slice(0,8), pa='a_'+seed,pb='b_'+seed
  await Promise.all([user(a,pa),user(b,pb)])
  console.log('Two independent Auth signups, profiles, logout and password login')
  await checkWorkspace(a)
  await b.click('#friendHandle')
  await a.fill('#friendHandle',pb)
  await button(a,'Adicionar').click()
  await assertCue(b,'invite')
  await button(b,'Aceitar').click()
  await button(a,'Conversar').click()
  await b.locator('#rooms button').filter({hasText:pa}).click()
  await Promise.all([a,b].map(p=>visible(p.locator('[data-join=voice]'))))
  const samples=[]
  for (let i=0;i<8;i++) {
    const marker='Realtime '+i
    const t=performance.now()
    await message(a,marker)
    await visible(b.getByText(marker,{exact:true}))
    samples.push(Math.round(performance.now()-t))
    assert.equal(await b.getByText(marker,{exact:true}).count(),1)
  }
  samples.sort((a,b)=>a-b)
  console.log('End-to-end UI send and observe in CI, milliseconds, 8 samples',samples)
  await assertCue(b,'message')
  await checkThread(a)
  await message(b,'Resposta do segundo cliente')
  await visible(a.getByText('Resposta do segundo cliente',{exact:true}))
  await b.context().setOffline(true)
  await visible(b.locator('#network[data-ok=false]'))
  await message(a,'Durante a interrupção')
  await b.context().setOffline(false)
  await visible(b.getByText('Durante a interrupção',{exact:true}))
  await visible(b.locator('#network[data-ok=true]'))
  await message(a,'Após voltar')
  await visible(b.getByText('Após voltar',{exact:true}))
  console.log('Realtime reconnect and catch-up')
  await create(a,'group','Estudo')
  await verifyInviteCall({ a, b, pb })
  for (const name of ['voice','connected','leave']) await assertCue(a,name)
  await create(a,'community','Oficina')
  await create(a,'private','Ensaio')
  await a.click('#members')
  await a.fill('#inviteHandle',pb)
  await button(a,'Enviar convite').click()
  await b.click('#people')
  await button(b,'Entrar na sala').click()
  await visible(b.locator('[data-join=voice]'))
  await a.click('#members')
  await button(a,'Promover').click()
  await visible(b.locator('[data-join=live]'))
  await b.click('[data-join=live]')
  await visible(b.locator('[data-mode=live]'))
  await assertCue(b,'live')
  await a.click('#members')
  await button(a,'Tornar membro').click()
  await visible(b.locator('[data-mode=idle]'))
  assert.equal(await b.locator('[data-join=live]').count(),0)
  await visible(b.locator('[data-join=voice]'))
  await a.click('#sessions')
  await a.fill('#reference','https://youtu.be/0123456789A?si=discard')
  await button(a,'Adicionar à fila').click()
  await visible(b.locator('article a'))
  assert.equal(await b.locator('article a').getAttribute('href'),'https://www.youtube.com/watch?v=0123456789A')
  await b.click('#sessions')
  await visible(b.locator('#queue a'))
  await b.fill('#reference','https://open.spotify.com/album/1234567890123456789012')
  await button(b,'Adicionar à fila').click()
  await visible(a.getByText('Abrir no Spotify'))
  await checkSuggestions(a,b)
  console.log('Group, community, invitation, role revocation and collaborative link queue')
  for (const width of [1440,1024,768,390]) {
    await b.setViewportSize({width,height:844})
    await checkLayout(b)
    await visible(b.locator('#body'))
  }
  await b.setViewportSize({width:1024,height:860})
  await verifyMedia({a,b})
  await assertCue(a,'video')
  await assertCue(b,'watch')
  await b.setViewportSize({width:390,height:844})
  await b.click('[data-join=voice]')
  await visible(b.locator('[data-mode=voice]'))
  await b.setViewportSize({width:1024,height:760})
  await b.keyboard.press('Control+k')
  await b.setViewportSize({width:390,height:844})
  await visible(b.locator('#media[data-mode=voice] [data-action=leave]'))
  await b.click('#back')
  await b.locator('[data-mode=idle]').waitFor({state:'attached'})
  await b.setViewportSize({width:1024,height:860})
  await a.click('#people')
  await button(a,'Bloquear').click()
  await button(a,'Confirmar bloqueio').click()
  await visible(button(a,'Desbloquear'))
  await b.click('#people')
  await button(b,'Conversar').waitFor({state:'detached'})
  assert.equal(await b.locator('#rooms button').filter({hasText:pa}).count(),0)
  assert.deepEqual(errors,[])
  console.log('Block revocation and responsive layouts passed')
}
try {
  await test()
} catch(error) {
  for (const page of pages) {
    if (page.isClosed()) continue
    console.log('Phase',await page.evaluate(()=>({
      screen:['auth','profile','directory','thread'].find(id=>document.getElementById(id)?.getClientRects().length),
      network:document.querySelector('#network')?.textContent,
      notice:document.querySelector('#notice')?.textContent,
      mode:document.querySelector('#media')?.dataset.mode,
      peer:document.querySelector('[data-peer]')?.dataset.state,
      counters:{...document.querySelector('[data-peer] output')?.dataset}
    })))
  }
  throw error
} finally {
  await Promise.all(browsers.map(b=>b.close()))
  server.close()
}
