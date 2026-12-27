import {observeContinuity} from './continuity.mjs'
import { strict as assert } from 'node:assert'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { connect, createServer as tcp } from 'node:net'
import { createServer as tls } from 'node:tls'
import { execFileSync } from 'node:child_process'
import { setTimeout as wait } from 'node:timers/promises'
import { chromium, _android as android } from 'playwright'

const lab=process.env.BW_LAB
const pkg='io.github.luckadev.blackwire.medialab.test'
const adb=(...args)=>execFileSync('adb',['-e',...args],{encoding:'utf8',timeout:16000,stdio:['ignore','pipe','pipe']})
const shell=(...args)=>adb('shell',...args)
const button=(page,name)=>page.getByRole('button',{name,exact:true})
const mode=(page,kind)=>page.locator('#media[data-mode='+kind+']').waitFor({state:'attached'})
const desktop='http://127.0.0.1:4123'
const served={'/':'text/html','/ui.css':'text/css','/media.css':'text/css','/mark.svg':'image/svg+xml','/app.js':'text/javascript'}
const server=createServer(async(req,res)=>{
  if (!Object.hasOwn(served,req.url)) return res.writeHead(404).end()
  const file=await readFile(lab+'/desktop'+(req.url==='/'?'/index.html':req.url))
  res.writeHead(200,{'content-type':served[req.url]+'; charset=utf-8'})
  res.end(file)
})
// The sole TLS upstream is the disposable Kong gateway, including WebSocket upgrades.
const proxy=tls({
  key:await readFile(lab+'/server.key'),cert:await readFile(lab+'/server.crt'),minVersion:'TLSv1.2'
},socket=>{
  const gateway=connect(54321,'127.0.0.1')
  gateway.on('error',()=>socket.destroy())
  socket.on('error',()=>gateway.destroy())
  socket.on('close',()=>gateway.destroy())
  gateway.on('close',()=>socket.destroy())
  socket.pipe(gateway).pipe(socket)
})
// ADB transports TCP to the gateway. Both TURN allocations relay UDP inside the private bridge.
const relay=tcp(socket=>{
  const upstream=connect(3478,process.env.BW_TURN_IP)
  upstream.on('error',()=>socket.destroy())
  socket.on('error',()=>upstream.destroy())
  socket.on('close',()=>upstream.destroy())
  upstream.on('close',()=>socket.destroy())
  socket.pipe(upstream).pipe(socket)
})
let stage, browser, emulator, phone, desktopPage, failures=0
function phase(s){stage=s;console.log(s)}
async function permission(allow){
  const id=allow?'permission_allow_foreground_only_button':'permission_deny_button'
  for(let n=0;n<6;n++){
    await wait(500)
    let xml
    try {
      shell('uiautomator','dump','/sdcard/prompt.xml')
      xml=adb('exec-out','cat','/sdcard/prompt.xml')
      shell('rm','-f','/sdcard/prompt.xml')
    } catch {continue}
    const nodes=xml.match(/<node [^>]*>/g)||[]
    const target=nodes.find(node=>
      /package="com\.(android|google\.android)\.permissioncontroller"/.test(node) &&
      node.includes(':id/'+id+'"') && node.includes('enabled="true"'))
    const bounds=target?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)
    if (!bounds) continue
    const [,l,t,r,b]=bounds.map(Number)
    shell('input','tap',String((l+r)>>1),String((t+b)>>1))
    return
  }
  throw Error('System permission control missing')
}
const grants=()=>{
  const s=shell('dumpsys','package',pkg)
  return ['RECORD_AUDIO','CAMERA'].map(p=>s.includes('android.permission.'+p+': granted=true'))
}

// Observe native peers and their real getStats reports. No injection of media,
// custom peers, fake counters, captured samples, addresses or signaling data.
function instrument(){
  const peers=new Set()
  const Native=window.RTCPeerConnection
  window.RTCPeerConnection=class extends Native {
    constructor(...args){super(...args);peers.add(this)}
    close(){peers.delete(this);super.close()}
  }
  window.labPeer=()=>[...peers][0]
  window.readLab=async()=>{
    const pc=[...peers][0]
    const state={count:peers.size,ice:pc?.iceConnectionState,mode:document.querySelector('#media')?.dataset.mode,
      clock:document.querySelector('[data-peer] audio')?.currentTime,
      visual:[...document.querySelectorAll('[data-peer] video')].some(v=>!v.paused&&v.muted&&v.videoWidth>0&&v.readyState>=2),
      playing:[...document.querySelectorAll('[data-peer] audio')].some(v=>!v.paused&&!v.muted&&v.readyState>=2)}
    if(!pc) return state
    Object.assign(state,{gathering:pc.iceGatheringState,signal:pc.signalingState,
      local:pc.localDescription?.type,remote:pc.remoteDescription?.type,candidates:0,remoteCandidates:0})
    const stats=await pc.getStats()
    for(const r of stats.values()){
      if(r.type==='media-source'&&r.kind==='audio')state.sourceEnergy=r.totalAudioEnergy
      if(r.type==='local-candidate')state.candidates++
      if(r.type==='remote-candidate')state.remoteCandidates++
      if(r.type==='inbound-rtp'&&r.kind==='audio')Object.assign(state,{
        packets:r.packetsReceived,bytes:r.bytesReceived,duration:r.totalSamplesDuration,energy:r.totalAudioEnergy,
        samples:r.totalSamplesReceived,lost:r.packetsLost,jitter:r.jitter
      })
      if(r.type==='inbound-rtp'&&r.kind==='video')Object.assign(state,{frames:r.framesDecoded,videoBytes:r.bytesReceived})
      if(r.type==='transport'&&r.selectedCandidatePairId){
        const pair=stats.get(r.selectedCandidatePairId)
        state.route=stats.get(pair?.localCandidateId)?.candidateType
        state.rtt=pair?.currentRoundTripTime
      }
    }
    return state
  }
}
const snapshot=p=>p.evaluate(()=>window.readLab?.())
async function readPair(){
  return Promise.all([desktopPage,phone].map(snapshot))
}
async function sample(video=false){
  const deadline=performance.now()+42000
  let start
  while(performance.now()<deadline){
    const data=await readPair()
    if(data.every(s=>s.count===1&&s.playing&&s.bytes>0&&s.packets>0&&Number.isFinite(s.energy)&&(!video||(s.visual&&s.frames>0)))){
      if(!start)start=data
      const diff=data.map((s,i)=>{
        const duration=s.duration-start[i].duration
        return {playerMs:Math.round(1000*(s.clock-start[i].clock)),sourceEnergy:s.sourceEnergy-start[i].sourceEnergy,ms:Math.round(duration*1000),rms:Math.sqrt((s.energy-start[i].energy)/duration),
          packets:s.packets-start[i].packets,bytes:s.bytes-start[i].bytes,samples:s.samples-start[i].samples,
          frames:video?s.frames-start[i].frames:0,videoBytes:video?s.videoBytes-start[i].videoBytes:0,
          route:s.route,rtt:s.rtt,jitter:s.jitter}
      })
      if(diff.every(s=>s.playerMs>350&&s.ms>=2200&&s.packets>0&&s.samples>0&&s.bytes>0&&(!video||s.frames>0&&s.videoBytes>0))){
        console.log('Received in Chromium and Android',JSON.stringify(diff))
        assert.ok(diff.every(s=>s.route==='relay'))
        return diff
      }
    }
    await wait(300)
  }
  throw Error('No simultaneous media progress')
}
async function signIn(page,handle){
  await page.fill('#email',handle+'@example.org')
  await page.fill('#password',randomUUID()+'!aA')
  await page.click('#signup')
  await page.fill('#display',handle)
  await page.fill('#handle',handle)
  await button(page,'Salvar perfil').click()
  await page.locator('#network[data-ok=true]').waitFor()
}
async function deliver(from,to) {
  const message='Probe'+randomUUID().slice(0,8)
  await from.fill('#body',message)
  await button(from,'Enviar').click()
  await to.getByText(message,{exact:true}).waitFor()
}
async function expectDirection(page,role){
  await page.waitForFunction(role=>{
    const peer=window.labPeer()
    const local=document.querySelector('video[aria-label="Prévia local"]')
    const remote=document.querySelector('[data-peer] video')
    if(!peer||!local||!remote)return false
    if(!window.directionPeer)window.directionPeer=peer
    if(peer!==window.directionPeer)return false
    const track=peer.getSenders().find(s=>s.track?.kind==='video')?.track
    if(role==='send'){
      if(!track||track.readyState!=='live'||!track.enabled||local.srcObject?.getVideoTracks()[0]!==track)return false
      window.labCamera=track
    }else if(track||local.srcObject||(window.labCamera&&window.labCamera.readyState!=='ended'))return false
    if(role==='receive'){
      return !remote.hidden&&remote.dataset.source==='camera'&&!remote.paused&&remote.readyState>=2&&remote.videoWidth>0
    }
    return remote.hidden&&remote.dataset.source==='none'
  },role,{timeout:18000})
}

// Establish the same test settings once on the existing track. A cap is a
// fallback only if the WebView rejects an exact camera request.
async function fixPhoneCamera(page){
  const settings=await page.evaluate(async()=>{
    const sender=window.labPeer().getSenders().find(s=>s.track?.kind==='video')
    const track=sender?.track
    if(!track||track!==window.labCamera||track.readyState!=='live')throw Error('No test camera')
    window.labSender=sender
    const apply=size=>track.applyConstraints({...track.getConstraints(),
      width:size(480),height:size(270),frameRate:size(12)})
    let exact=true
    try{await apply(value=>({exact:value}))}
    catch(error){
      if(error.name!=='OverconstrainedError')throw error
      exact=false
      await apply(value=>({ideal:value,max:value}))
    }
    // Ask WebRTC to hold resolution under load. An implementation may still
    // adapt, so both endpoints measure the effective sizes independently.
    const params=sender.getParameters()
    if(params.encodings?.length===1){
      params.degradationPreference='maintain-resolution'
      params.encodings[0].maxFramerate=12
      try{await sender.setParameters(params)}catch{ /* Inspect actual parameters below. */ }
    }
    const accepted=sender.getParameters()
    const {width,height,frameRate}=track.getSettings()
    return {exact,width,height,frameRate,
      maintainResolution:accepted.degradationPreference==='maintain-resolution',
      senderMaxFps:accepted.encodings?.[0]?.maxFramerate??null}
  })
  console.log('Fixed camera settings',JSON.stringify(settings))
  assert.ok(Math.max(settings.width,settings.height)<=480&&Math.min(settings.width,settings.height)<=270)
  assert.ok(settings.frameRate>0&&settings.frameRate<=12)
}

// Keep the sender and source untouched. Only the test WebView's local
// HTMLVideoElement loses and regains its original, muted preview stream.
async function setPhonePreview(page,attached){
  await page.evaluate(async attached=>{
    const preview=document.querySelector('video[aria-label="Prévia local"]')
    const track=window.labPeer().getSenders().find(s=>s.track?.kind==='video')?.track
    if(!preview?.muted||!track||track!==window.labCamera||!track.enabled||track.readyState!=='live'){
      throw Error('Local camera or preview unavailable')
    }
    const initial=!window.labPreview
    if(initial)window.labPreview=preview.srcObject
    const stream=window.labPreview
    if(stream?.getVideoTracks()[0]!==track||preview.srcObject!==(!initial&&attached?null:stream)){
      throw Error('Unexpected preview stream')
    }
    if(!initial)preview.srcObject=attached?stream:null
    if(attached)await preview.play()
  },attached)
  await page.waitForFunction(attached=>{
    const preview=document.querySelector('video[aria-label="Prévia local"]')
    if(!preview)return false
    if(!attached)return preview.srcObject===null
    return preview.srcObject===window.labPreview&&!preview.paused&&preview.readyState>=2&&preview.videoWidth>0
  },attached,{timeout:18000})
}

async function test(){
  assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted')
  assert.equal(shell('getprop','ro.kernel.qemu').trim(),'1')
  phase('Start both private endpoints and attach Playwright only to the disposable test package')
  assert.ok(process.env.BW_TURN_IP)
  relay.listen(3478,'127.0.0.1')
  server.listen(4123,'127.0.0.1')
  proxy.listen(4443,'127.0.0.1')
  await Promise.all([once(server,'listening'),once(proxy,'listening'),once(relay,'listening')])
  shell('am','start','-W','-n',pkg+'/io.github.luckadev.blackwire.MainActivity')
  const devices=await android.devices({omitDriverInstall:true})
  assert.equal(devices.length,1)
  emulator=devices[0]
  const view=await emulator.webView({pkg},{timeout:30000})
  phone=await view.page()
  phone.setDefaultTimeout(24000)
  await phone.locator('#email').waitFor()
  assert.equal(phone.url(),'https://appassets.androidplatform.net/index.html')
  assert.equal(await phone.evaluate(()=>isSecureContext),true)
  assert.deepEqual(grants(),[false,false])
  browser=await chromium.launch({headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']})
  desktopPage=await browser.newPage({viewport:{width:1360,height:900}})
  desktopPage.setDefaultTimeout(24000)
  const a=desktopPage,b=phone
  await a.goto(desktop)
  for(const page of [a,b]){
    page.on('pageerror',()=>{failures++})
    page.on('requestfailed',r=>{
      const reason=/^net::ERR_[A-Z0-9_]+$/.test(r.failure()?.errorText)?r.failure().errorText:'other'
      console.log('Network failure',page===a?'Chromium':'WebView',reason)
    })
    await page.evaluate(instrument)
  }
  const id=randomUUID().slice(0,8)
  phase('Register two accounts through the UI and await two realtime subscriptions')
  await Promise.all([signIn(a,'desk_'+id),signIn(b,'phone_'+id)])
  phase('Friend request, acceptance and bidirectional delivery')
  await a.fill('#friendHandle','phone_'+id)
  await button(a,'Adicionar').click()
  await button(b,'Aceitar').click()
  for(const p of [a,b])await button(p,'Conversar').click()
  await deliver(a,b)
  await deliver(b,a)

  phase('Enter a private room by invitation during an active call')
  await a.click('#newRoom')
  await a.fill('#roomName','Laboratório')
  await a.selectOption('#roomKind','private')
  await button(a,'Criar sala').click()
  await a.locator('#title').filter({hasText:'Laboratório'}).waitFor()
  await a.click('[data-join=voice]')
  await mode(a,'voice')
  await a.click('#members')
  await a.fill('#inviteHandle','phone_'+id)
  await button(a,'Enviar convite').click()
  await b.click('#back')
  await b.click('#people')
  await button(b,'Entrar na sala').click()
  await b.locator('#title').filter({hasText:'Laboratório'}).waitFor()
  phase('Refuse microphone through Android, verify no peer and no media permissions')
  await b.click('[data-join=voice]')
  await permission(false)
  await mode(b,'idle')
  assert.deepEqual(grants(),[false,false])
  assert.equal((await snapshot(b)).count,0)
  phase('Grant only the virtual microphone while using the app')
  await b.click('[data-join=voice]')
  await permission(true)
  await mode(b,'voice')
  assert.deepEqual(grants(),[true,false])
  phase('Measure real WebRTC audio at both peers')
  const audioState=shell('dumpsys','audio')
  console.log('Android microphone mute flags',audioState.match(/mMic(?:rophone)?Mute\w*\s*[:=]\s*(?:true|false)/gi)||[])
  console.log('Number of silenced recordings',(audioState.match(/silenced:\s*true/gi)||[]).length)
  const speech=await sample()
  phase('Check Android mute and recovery')
  await b.click('[data-action=mic]')
  await wait(1450)
  const muted=await sample()
  await b.click('[data-action=mic]')
  await wait(800)
  const resumed=await sample()
  assert.deepEqual(grants(),[true,false])
  await Promise.all([expectDirection(a,'idle'),expectDirection(b,'idle')])
  phase('Grant Android camera and measure Android video to Chromium with audio both ways')
  await b.click('[data-action=camera]')
  await permission(true)
  assert.deepEqual(grants(),[true,true])
  await Promise.all([expectDirection(a,'receive'),expectDirection(b,'send')])
  phase('Fix the Android camera settings once for all three windows')
  await fixPhoneCamera(b)
  for(const attached of [true,false,true]){
    phase(attached?'Measure the visible Android preview on the original track':'Disconnect only the Android local preview')
    await setPhonePreview(b,attached)
    await expectDirection(a,'receive')
    assert.deepEqual(grants(),[true,true])
    await wait(1600)
    await observeContinuity([a,b],0,attached)
  }
  phase('Stop Android camera and verify the original preview track ended with the sender')
  await b.click('[data-action=camera]')
  await Promise.all([expectDirection(a,'idle'),expectDirection(b,'idle')])
  assert.equal(await b.evaluate(()=>window.labPreview.getVideoTracks()[0]===window.labCamera&&
    window.labCamera.readyState==='ended'&&!window.labPreview.active),true)
  assert.deepEqual(grants(),[true,true])
  phase('Leave from Android and verify the two real peers close')
  await b.click('[data-action=leave]')
  await mode(b,'idle')
  await a.locator('[data-peer]').waitFor({state:'detached'})
  await a.click('[data-action=leave]')
  await mode(a,'idle')
  assert.ok((await readPair()).every(s=>s.count===0))
  assert.equal(failures,0)
  phase('Require nonzero audio energy before and after mute and silence only in the muted direction')
  for(const pair of [speech,resumed])assert.ok(pair.every(s=>s.rms>0.001))
  assert.ok(muted[0].rms<0.0001&&muted[1].rms>0.001)
  console.log('PASS: Android WebView and Chromium carried bidirectional audio during continuous Android camera send with local preview visible, hidden and visible. The original camera track ended.')
}
try{
  await test()
}catch(error){
  console.error('Failed stage:',stage,'category',error.name,'page errors',failures)
  for(const p of [desktopPage,phone])if(p&&!p.isClosed()){
    console.log('Aggregate client state',await snapshot(p).catch(()=>null))
  }
  console.log('Android permission counts',grants())
  process.exitCode=1
}finally{
  await browser?.close().catch(()=>{})
  await emulator?.close().catch(()=>{})
  try {shell('am','force-stop',pkg)} catch {}
  relay.close()
  proxy.close()
  server.close()
}
