import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'

// The only emulator belongs to this disposable CI job. Never export its UI tree.
const a1='io.github.luckadev.blackwire.test'
const a2='io.github.luckadev.blackwire.alpha2.test'
let pkg
const adb=(...args)=>execFileSync('adb',['-e',...args],{encoding:'utf8',timeout:15000,stdio:['ignore','pipe','pipe']})
const sh=(...args)=>adb('shell',...args)
const action=(...args)=>sh('input',...args)
const speak=message=>console.log(message)
let step='Preflight'
const phase=value=>{step=value;speak(value)}
let count=0, controls=0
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
  if(!/^(?:[A-Za-z0-9]+|guest_[a-f0-9]{16})$/.test(value)) throw Error()
  const n=await getNode(n=>n.class==='android.widget.EditText')
  action('tap',n.x,n.y)
  await delay(300)
  action('text',value)
  if(/mInputShown=true|mIsInputViewShown=true/.test(sh('dumpsys','input_method'))) action('keyevent','KEYCODE_BACK')
}

const noGrants = () => {
  if (/android.permission.(CAMERA|RECORD_AUDIO): granted=true/.test(sh('dumpsys','package',pkg))) throw Error()
}
const launch = next => {
  if (pkg) sh('am','force-stop',pkg)
  pkg=next
  sh('am','start','-W','-n',pkg+'/io.github.luckadev.blackwire.MainActivity')
}
const profile = async () => {
  await find('Online')
  await tap('Salas')
  const match = x => /^@guest_[a-f0-9]{16}$/.test(x)
  const handle=await getNode(n => match(n.text)||match(n['content-desc']))
  return match(handle.text)?handle.text:handle['content-desc']
}
const create = async (next, name) => {
  launch(next)
  await tap('Entrar como convidado')
  await find('Criar acesso temporário')
  await tap('Fechar')
  await tap('Entrar como convidado')
  noGrants()
  await tap('Criar acesso temporário')
  await find('Salvar perfil')
  await fill(name)
  await tap('Salvar perfil')
  const id=await profile()
  await tap('Pessoas')
  return id
}
const resume=async (next,expected) => {
  launch(next)
  if(await profile()!==expected) throw Error()
  noGrants()
  const button=await getNode(n=>[n.text,n['content-desc']].some(x=>/^Pessoas( \(\d+\))?$/.test(x?.trim())))
  action('tap',button.x,button.y)
}
async function logout(){
  noGrants()
  await tap('Salas')
  await tap('Sair')
  await tap('Sair mesmo assim')
  await find('Entrar como convidado')
}
try {
  if(process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted'||sh('getprop','ro.kernel.qemu').trim()!=='1') throw Error()
  const tag=randomUUID().replaceAll('-','').slice(0,10)
  const name1='One'+tag, name2='Two'+tag
  phase('Install first published APK and set up one temporary test guest')
  adb('install','alpha1.apk')
  const one=await create(a1,name1)
  sh('am','force-stop',a1)
  phase('Install second published APK and check new sign-in plus separate guest')
  adb('install','alpha2.apk')
  const two=await create(a2,name2)
  if(one===two) throw Error()
  phase('Confirm original guest survived the second installation')
  await resume(a1,one)
  phase('Confirm independent second profile after restarting both clients')
  await resume(a2,two)
  phase('Send one friendship request to the verified first test handle')
  const target=one.slice(1)
  await fill(target)
  await getNode(n=>n.class==='android.widget.EditText' && n.text===target)
  await tap('Adicionar')
  await find(name1)
  phase('Check the exact synthetic peer before accepting')
  await resume(a1,one)
  await find(name2)
  await tap('Aceitar')
  await tap('Conversar')
  await find(name2)
  const first='AlphaOne'+tag, second='AlphaTwo'+tag
  phase('First client sends a unique message before the second client restarts')
  await fill(first)
  await tap('Enviar')
  await find(first)
  await delay(1300)
  phase('Second client restores delivered message and replies')
  await resume(a2,two)
  await tap('Conversar')
  await find(first)
  await fill(second)
  await tap('Enviar')
  await find(second)
  await delay(1300)
  phase('First client checks both messages from the server')
  await resume(a1,one)
  await tap('Conversar')
  await find(first)
  await find(second)
  phase('End friendship and sign out of both test clients')
  await tap('Salas')
  await tap('Pessoas')
  await tap('Remover')
  await delay(1500)
  await find('Adicionar')
  await logout()
  await resume(a2,two)
  await logout()
  phase('PASS: two published APKs, two isolated guest profiles and offline delivery both ways. No media grants.')
} catch {
  console.error('Failed phase',step,'app nodes',count,'controls',controls)
  process.exitCode=1
} finally {
  for(const id of [a2,a1]) { try {adb('uninstall',id)} catch {} }
}
