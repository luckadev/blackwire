import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'

const types={'/':'text/html','/mark.svg':'image/svg+xml','/ui.css':'text/css','/media.css':'text/css','/app.js':'text/javascript'}
const server=createServer(async(req,res)=>{
  if (!Object.hasOwn(types,req.url)) return res.writeHead(404).end()
  const file=await readFile('dist'+(req.url==='/'?'/index.html':req.url))
  res.writeHead(200,{'Content-Type':types[req.url]}).end(file)
})
server.listen(4133,'127.0.0.1')
await once(server,'listening')
const browsers=[]
let phase='login'
const click=(p,name)=>p.getByRole('button',{name,exact:true}).click()
async function create(name) {
  const browser=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']})
  browsers.push(browser)
  const p=await browser.newPage({viewport:{width:1060,height:760}})
  p.setDefaultTimeout(22000)
  p.on('response',r=>{if (r.status()>=400) console.log('HTTP',r.status(),new URL(r.url()).pathname.split('/').at(-1))})
  p.on('pageerror',e=>console.log('Page error',e.name))
  await p.goto('http://127.0.0.1:4133/')
  await p.click('#guest')
  await click(p,'Criar acesso temporário')
  await p.fill('#display',name)
  await click(p,'Salvar perfil')
  await p.waitForSelector('#network[data-ok=true]')
  return p
}
try {
  const a=await create('QA Norte'), b=await create('QA Sul')
  const handle=await b.textContent('#me')
  assert.ok(handle.startsWith('@guest_')&&handle!==await a.textContent('#me'))
  console.log('Two distinct signed-in guests on hosted Auth')
  phase='friends'
  await a.fill('#friendHandle',handle)
  await click(a,'Adicionar')
  await click(b,'Aceitar')
  await click(a,'Conversar')
  await b.locator('#rooms button').filter({hasText:'QA Norte'}).click()
  phase='chat'
  for (const [src,dst,marker] of [[a,b,'QA-1'],[b,a,'QA-2']]) {
    const start=performance.now()
    await src.fill('#body',marker)
    await click(src,'Enviar')
    await dst.getByText(marker,{exact:true}).waitFor()
    console.log('Hosted UI delivery in ms',Math.round(performance.now()-start))
  }
  phase='media'
  for (const p of [a,b]) {
    await p.click('[data-join="video"]')
    await p.waitForSelector('[data-mode="video"]')
  }
  await Promise.all([a,b].map(p=>p.waitForFunction(()=>{
    const stats=document.querySelector('[data-peer] output')?.dataset
    return Number(stats?.audioBytes)>0 && Number(stats?.samples)>0 && Number(stats?.frames)>0
  },null,{timeout:50000})))
  console.log('Both clients received audio samples and decoded video frames over peer connections using synthetic devices')
  for (const p of [a,b]) await p.click('[data-action=leave]')
  phase='close'
  await a.click('#people')
  await click(a,'Remover')
  await b.locator('#rooms button').filter({hasText:'QA Norte'}).waitFor({state:'detached'})
  for (const p of [a,b]) {
    await p.click('#logout')
    await click(p,'Sair mesmo assim')
    await p.waitForSelector('#auth')
  }
  console.log('DM access withdrawn and both guest sessions signed out')
} catch(e) {
  console.error('Hosted check failed at',phase,e.name)
  process.exitCode=1
} finally {
  await Promise.all(browsers.map(b=>b.close()))
  server.close()
}
