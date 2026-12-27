// Disposable Android WebViews and loopback Auth only. No profiles, tokens, URLs,
// screenshots or dumps are exported. Compare only the server-generated handle.
import {strict as assert} from 'node:assert'
import {execFileSync} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import {once} from 'node:events'
import {connect} from 'node:net'
import {createServer as tls} from 'node:tls'
import {setTimeout as wait} from 'node:timers/promises'
import {_android as android} from 'playwright'

const lab=process.env.BW_GUEST_LAB
const app='io.github.luckadev.blackwire'
const pkg=slot=>app+'.isolation.'+slot+'.test'
const adb=(...args)=>execFileSync('adb',['-e',...args],{encoding:'utf8',timeout:20000,stdio:['ignore','pipe','pipe']})
const shell=(...args)=>adb('shell',...args)
const proxy=tls({
  key:await readFile(lab+'/server.key'),cert:await readFile(lab+'/server.crt'),minVersion:'TLSv1.2'
},socket=>{
  const gateway=connect(54321,'127.0.0.1')
  gateway.on('error',()=>socket.destroy())
  socket.on('error',()=>gateway.destroy())
  gateway.on('close',()=>socket.destroy())
  socket.on('close',()=>gateway.destroy())
  socket.pipe(gateway).pipe(socket)
})
let device,step='Preflight',errors=0
function phase(value){step=value;console.log(value)}

async function launch(slot){
  shell('am','start','-W','-n',pkg(slot)+'/'+app+'.MainActivity')
  const devices=await android.devices({omitDriverInstall:true})
  assert.equal(devices.length,1)
  device=devices[0]
  const view=await device.webView({pkg:pkg(slot)},{timeout:30000})
  const page=await view.page()
  page.setDefaultTimeout(25000)
  page.on('pageerror',()=>errors++)
  await page.locator('#guest').waitFor({state:'attached'})
  assert.ok(page.url()==='https://appassets.androidplatform.net/index.html')
  assert.ok(await page.evaluate(()=>isSecureContext&&
    document.querySelector('meta[http-equiv="Content-Security-Policy"]').content.includes(
      'connect-src https://localhost:4443 wss://localhost:4443;')))
  return page
}
function noMedia(slot){
  const status=shell('dumpsys','package',pkg(slot))
  assert.ok(status.includes(pkg(slot))&&!/android.permission.(CAMERA|RECORD_AUDIO): granted=true/.test(status))
}
async function stop(slot){
  noMedia(slot)
  await device.close()
  device=null
  shell('am','force-stop',pkg(slot))
  await wait(1400)
  assert.ok(!shell('ps','-A','-o','NAME').split(/\s+/).includes(pkg(slot)))
}
async function clean(page){
  await page.locator('#guest').waitFor()
  await wait(2500)
  assert.ok(await page.evaluate(()=>{
    const hidden=id=>document.getElementById(id).hidden
    return !hidden('entry')&&!hidden('auth')&&!hidden('guest')&&hidden('home')&&hidden('profile')
  }))
}
async function handle(page){
  await page.locator('#network[data-ok=true]').waitFor({state:'attached'})
  await page.waitForFunction(()=>!document.querySelector('#home').hidden&&
    /^@guest_[a-f0-9]{16}$/.test(document.querySelector('#me').textContent))
  return page.locator('#me').textContent()
}

try{
  assert.ok(process.env.RUNNER_ENVIRONMENT==='github-hosted'&&shell('getprop','ro.kernel.qemu').trim()==='1')
  proxy.listen(4443,'127.0.0.1')
  await once(proxy,'listening')
  phase('Install lab A from the alpha.5 tag and require a clean start')
  adb('install',lab+'/a.apk')
  const a=await launch('a')
  await clean(a)
  phase('Confirm a single local anonymous sign-in through the guest dialog on A')
  await a.click('#guest')
  await a.getByRole('button',{name:'Criar acesso temporário',exact:true}).click()
  await a.fill('#display','Laboratorio')
  await a.getByRole('button',{name:'Salvar perfil',exact:true}).click()
  const identity=await handle(a)
  assert.ok(identity)
  await wait(1200)
  await stop('a')

  phase('Cold restart A and compare the online guest in memory')
  const restored=await launch('a')
  assert.ok(await handle(restored)===identity)
  await stop('a')
  phase('Install B without replacing A and verify a clean, independent login')
  adb('install',lab+'/b.apk')
  const b=await launch('b')
  await clean(b)
  await b.click('#guest')
  await b.getByRole('button',{name:'Criar acesso temporário',exact:true}).waitFor()
  await b.click('#close')
  await clean(b)
  await stop('b')

  phase('Reopen A and compare its online identity with the original while B remains installed')
  const again=await launch('a')
  assert.ok(await handle(again)===identity)
  for(const slot of ['a','b']){
    assert.ok(shell('pm','path',pkg(slot)).startsWith('package:'))
    noMedia(slot)
  }
  assert.equal(errors,0)
  await stop('a')
  phase('PASS: same guest on A after both restarts, clean B, no microphone or camera permissions.')
}catch(error){
  console.error('Failed stage:',step,'category',error.name,'line',error.stack?.match(/probe[.]mjs:(\d+)/)?.[1]||'unknown')
  process.exitCode=1
}finally{
  if(device)await device.close().catch(()=>{})
  proxy.close()
}
