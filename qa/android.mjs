import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { chromium } from 'playwright'
import {execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'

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

const pkg='io.github.luckadev.blackwire.alpha5.test'
const adb=(...args)=>execFileSync('adb',['-e',...args],{encoding:'utf8',timeout:15000,stdio:['ignore','pipe','pipe']})
const sh=(...args)=>adb('shell',...args)
const action=(...args)=>sh('input',...args)
const speak=message=>console.log(message)
let step='Preflight'
const phase=value=>{step=value;speak(value)}
let count=0, controls=0
const seen=new Set()
async function getNode(accept) {
  for (let i=0;i<7;i++){
    await delay(550)
    let ui
    try {
      sh('uiautomator','dump','/sdcard/qa.xml')
      ui=adb('exec-out','cat','/sdcard/qa.xml')
      sh('rm','-f','/sdcard/qa.xml')
    } catch {continue}
    const nodes=[...ui.matchAll(/<node ([^>]*?)\/?>/g)].map(m=>Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(a=>[a[1],a[2]]))).filter(n=>n.package===pkg)
    count=nodes.length
    if(step.startsWith('Android · confirm')||step.startsWith('Android · wait for profile')){
      for(const n of nodes)for(const s of [n.text,n['content-desc']]) {
        for(const [key,label] of Object.entries({limit:'Limite atingido.',auth:'A autenticação falhou.',offline:'Sem conexão.',
          retry:'Não foi possível concluir.',dialog:'Criar acesso temporário',login:'Entrar como convidado',profile:'Salvar perfil'})) {
          if(s?.trim().startsWith(label))seen.add(key)
        }
      }
    }
    controls=nodes.filter(n=>n.clickable==='true').length
    for(const n of nodes) {
      if(!accept(n)) continue
      const [l,t,r,b]=(n.bounds.match(/\d+/g)||[]).map(Number)
      if(r>l&&b>t) return {...n,x:String((l+r)>>1),y:String((t+b)>>1)}
    }
  }
  throw new Error('Control unavailable')
}
const find=label=>getNode(n=>[n.text,n['content-desc']].some(x=>x?.trim()===label))
const tap=async label=>{const n=await find(label);action('tap',n.x,n.y)}
const fill=async value=>{
  if(!/^[A-Za-z0-9]+$/.test(value)) throw Error()
  const n=await getNode(n=>n.class==='android.widget.EditText')
  action('tap',n.x,n.y)
  await delay(300)
  action('text',value)
  if(/mInputShown=true|mIsInputViewShown=true/.test(sh('dumpsys','input_method'))) action('keyevent','KEYCODE_BACK')
}
let browser,page
try {
  if(process.env.GITHUB_ACTIONS!=='true'||sh('getprop','ro.kernel.qemu').trim()!=='1') throw Error()
  phase('Android · open and cancel guest consent before creating a test account')
  await tap('Entrar como convidado')
  await find('Criar acesso temporário')
  await tap('Fechar')
  await find('Entrar como convidado')
  if(/android.permission.(CAMERA|RECORD_AUDIO): granted=true/.test(sh('dumpsys','package',pkg))) throw Error()
  phase('Android · confirm dialog ready after previous dismissal')
  await delay(1200)
  await tap('Entrar como convidado')
  await find('Criar acesso temporário')
  await delay(1100)
  phase('Android · confirm exactly one guest request')
  const confirm=await getNode(n=>n.enabled==='true'&&n.clickable==='true'&&[n.text,n['content-desc']].some(s=>s?.trim()==='Criar acesso temporário'))
  action('tap',confirm.x,confirm.y)
  phase('Android · wait for profile after one tap')
  seen.clear()
  await find('Salvar perfil')
  phase('Android · display name')
  const tag=randomUUID().replaceAll('-','').slice(0,8)
  await fill('Mobile'+tag)
  await tap('Salvar perfil')
  phase('Android · wait for Realtime')
  await find('Online')
  await tap('Salas')
  const handle=await getNode(n=>/^@guest_[a-f0-9]{16}$/.test(n.text)||/^@guest_[a-f0-9]{16}$/.test(n['content-desc']))
  const id=handle.text||handle['content-desc']
  await tap('Pessoas')
  phase('Chromium · independent guest on the hosted project')
  browser=await chromium.launch({headless:true})
  page=await browser.newPage({viewport:{width:1280,height:880}})
  page.setDefaultTimeout(22000)
  const click=async name=>page.getByRole('button',{name,exact:true}).click()
  await page.goto(host)
  await page.click('#guest')
  await click('Criar acesso temporário')
  await page.fill('#display','Desktop'+tag)
  await click('Salvar perfil')
  await page.waitForSelector('#network[data-ok=true]')
  if(await page.locator('#me').textContent()===id) throw Error()
  phase('Chromium to Android · request friendship and accept')
  await page.fill('#friendHandle',id)
  await click('Adicionar')
  await tap('Aceitar')
  await click('Conversar')
  await tap('Conversar')
  await find('Enviar')
  phase('Chromium to Android · observe new message')
  const first='Pilot'+tag
  await page.fill('#body',first)
  await click('Enviar')
  await find(first)
  phase('Android to Chromium · observe reply')
  const second='Reply'+tag
  await fill(second)
  await tap('Enviar')
  await page.getByText(second,{exact:true}).waitFor()
  phase('Both directions verified · restart Android and check guest persistence')
  sh('am','force-stop',pkg)
  sh('am','start','-W','-n',pkg+'/io.github.luckadev.blackwire.MainActivity')
  await find('Online')
  await tap('Conversar')
  await find(first)
  await find(second)
  if(/android.permission.(CAMERA|RECORD_AUDIO): granted=true/.test(sh('dumpsys','package',pkg))) throw Error()
  phase('History restored · disconnect test accounts')
  await tap('Salas')
  await tap('Sair')
  await tap('Sair mesmo assim')
  await find('Entrar como convidado')
  await page.click('#people')
  await click('Remover')
  await page.click('#logout')
  await click('Sair mesmo assim')
  await page.waitForSelector('#guest')
  phase('PASS · Android WebView and independent Chromium, synthetic accounts, no microphone or camera')
} catch {
  console.error('Observed states without content',Array.from(seen))
  console.error('Failed phase',step,'Android app nodes (last observation)',count,'interactive',controls)
  process.exitCode=1
} finally {
  await browser?.close()
  server.close()
  try {adb('uninstall',pkg)}catch{process.exitCode=1}
}
