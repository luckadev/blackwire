// qa './sessions.mjs'
// import { strict as assert } from 'node:assert'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { chromium } from 'playwright'
// qa './media.mjs'
// qa './invite-call.mjs'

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

async function shoot(page,id) {
  await page.waitForTimeout(400)
  const data=(await page.screenshot({type:'jpeg',quality:76})).toString('base64')
  for(let i=0;i<data.length;i+=5000)console.log('BWJPEG:'+id+':'+i+':'+data.slice(i,i+5000))
  console.log('VIEW',id,await page.evaluate(()=>[...document.querySelectorAll('#entry,#gate,#home,#desk,#sidebar,#rooms,#details,#messages,#thread,#composer,#media,#directory,#context,#inbox,body')].filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+1).map(e=>[e.id,e.scrollWidth,e.clientWidth])))
}
try {
 const a=await pageFor(1440),b=await pageFor(1040)
 await shoot(a,'entry')
 await Promise.all([user(a,'orion'),user(b,'iris')])
 await shoot(a,'start')
 await a.fill('#friendHandle','iris')
 await button(a,'Adicionar').click()
 await button(b,'Aceitar').click()
 await visible(button(a,'Conversar'))
 await create(a,'group','Design de som')
 await create(a,'community','Estúdio Norte')
 await create(a,'music','Clube do disco')
 await shoot(a,'music')
 await a.click('#people')
 await button(a,'Conversar').click()
 await b.locator('#rooms button').filter({hasText:'orion'}).click()
 await Promise.all([a,b].map(p=>visible(p.locator('[data-join=voice]'))))
 await message(a,'Oi! Vamos testar o microfone novo?')
 await message(a,'Acabei de preparar a sala.')
 await message(b,'Vamos! Já estou com os fones.')
 await shoot(a,'desk')
 await a.setViewportSize({width:375,height:812})
 await shoot(a,'phone')
 await a.setViewportSize({width:320,height:640})
 await shoot(a,'small')
 await a.setViewportSize({width:375,height:812})
 await a.click('#fold')
 await shoot(a,'chat')
 await a.click('#back')
 await shoot(a,'nav')
 if(await a.locator('#settings').count()){
   await a.click('#settings')
   await shoot(a,'prefs')
 }
 console.log('BROWSER ERRORS',errors)
} finally {
 await Promise.all(browsers.map(b=>b.close()))
 server.close()
}
