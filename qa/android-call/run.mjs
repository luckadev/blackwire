import {receiveExperiment} from './playout.mjs'
import {emptyVideo} from './denial.mjs'
import { strict as assert } from 'node:assert'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { connect, createServer as tcp } from 'node:net'
import { createServer as tls } from 'node:tls'
import {observeContinuity} from './continuity.mjs'
import {switchTiming} from './markers.mjs'
import {promisify} from 'node:util'
import { execFile, execFileSync } from 'node:child_process'
import { setTimeout as wait } from 'node:timers/promises'
import { chromium, _android as android } from 'playwright'

const lab=process.env.BW_LAB
const pkg='io.github.luckadev.blackwire.medialab.test'
const adb=(...args)=>execFileSync('adb',['-e',...args],{encoding:'utf8',timeout:16000,stdio:['ignore','pipe','pipe']})
const runAsync=promisify(execFile)
async function androidAsync(...args){
  try {
    return (await runAsync('adb',['-e',...args],{encoding:'utf8',timeout:16000})).stdout
  } catch {throw Error('Android automation failed')}
}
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
async function requestLens(p){
  const preview='video[aria-label="Prévia local"]'
  const count=await p.evaluate(async selector=>{
    window.previousCamera=document.querySelector(selector).srcObject.getVideoTracks()[0]
    window.previousSettings=window.previousCamera.getSettings()
    return (await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput').length
  },preview)
  console.log('Number of Android camera inputs',count)
  assert.ok(count>=2)
  const flip=p.locator('[data-action=flip-camera]')
  const select=p.locator('select[data-device=videoinput]')
  const orientation=await flip.isVisible()
  console.log('Lens action available',orientation?'flip':'selector')
  if(orientation)await flip.click()
  else{
    await select.waitFor()
    const index=await select.evaluate(el=>el.selectedIndex===0?1:0)
    await select.selectOption({index})
    await p.click('[data-action=switch-camera]')
  }
  console.log('Lens action submitted')
  return {preview,orientation}
}

async function appConsent({required=false,microphone=false,note=()=>{},accept=true}={}){
  // Reading the accessibility tree can itself take several seconds per poll.
  const started=performance.now()
  for(let i=0;required?performance.now()-started<30000:i<4;i++){
    await wait(500)
    let xml
    try{
      await androidAsync('shell','uiautomator','dump','/sdcard/consent.xml')
      xml=await androidAsync('exec-out','cat','/sdcard/consent.xml')
      await androidAsync('shell','rm','-f','/sdcard/consent.xml')
    }catch{continue}
    const target=(xml.match(/<node [^>]*>/g)||[]).find(node=>node.includes('package="'+pkg+'"')&&node.includes('resource-id="android:id/button1"'))
    if(!target){
      if(required){
        console.log('Consent poll: sample, elapsed ms, app, title',i+1,Math.round(performance.now()-started),
          xml.includes('package="'+pkg+'"'),xml.includes('Permitir acesso nesta chamada?'))
        continue
      }
      return
    }
    assert.ok(xml.includes('Permitir acesso nesta chamada?')&&xml.includes('câmera'))
    if(microphone)assert.ok(xml.includes('microfone'))
    console.log('Native consent observed after ms',Math.round(performance.now()-started))
    if(!accept)return
    const [,l,t,r,b]=target.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/).map(Number)
    note()
    await androidAsync('shell','input','tap',String((l+r)>>1),String((t+b)>>1))
    return
  }
  if(required)throw Error('Native consent not observed')
}

async function switchLens(p,note=()=>{}){
  const {preview,orientation}=await requestLens(p)
  const started=performance.now()
  // A second capture uses the Android permissions granted in this same
  // call. The application still requires its own camera consent dialog.
  await appConsent({required:true,note:()=>{
    console.log('Observed app camera consent, elapsed ms',Math.round(performance.now()-started))
    note()
  }})
  console.log('Camera consent submitted, elapsed ms',Math.round(performance.now()-started))
  await p.waitForFunction(({preview,orientation})=>{
    const track=document.querySelector(preview)?.srcObject?.getVideoTracks()[0]
    if(!track||track.readyState!=='live'||!track.enabled||window.previousCamera.readyState!=='ended')return false
    const key=orientation?'facingMode':'deviceId'
    return !!track.getSettings()[key]&&!!window.previousSettings[key]&&track.getSettings()[key]!==window.previousSettings[key]
  },{preview,orientation},{timeout:15000})
  console.log('Old Android track ended. Different camera via',orientation?'orientation':'selector','elapsed ms',Math.round(performance.now()-started))
}

// The second call uses the Android permissions granted in the first call.
// Observe real capture promises without changing when or how they settle.
async function backgroundCall(a,b){
  phase('Start a second video call after normal hangup and confirm in the Android app')
  assert.deepEqual(grants(),[true,true])
  await a.click('[data-join=video]')
  await mode(a,'video')
  await b.evaluate(()=>{
    const devices=navigator.mediaDevices
    const capture=devices.getUserMedia
    window.rejoinState='not requested'
    devices.getUserMedia=function(options){
      devices.getUserMedia=capture
      window.rejoinState='requested'
      const result=capture.call(this,options)
      result.then(()=>{window.rejoinState='granted'},()=>{window.rejoinState='denied'})
      return result
    }
  })
  await b.click('[data-join=video]')
  await appConsent({required:true,microphone:true})
  await mode(b,'video')
  const second=await sample(true)
  assert.ok(second.every(r=>r.rms>0.001))

  phase('Observe a pending Android camera change without pressing Allow')
  await b.evaluate(()=>{
    const pc=window.labPeer()
    const tracks=pc.getSenders().map(s=>s.track)
    const mic=tracks.find(t=>t?.kind==='audio'), camera=tracks.find(t=>t?.kind==='video')
    if(!mic?.enabled||!camera?.enabled||tracks.some(t=>t?.readyState!=='live'))throw Error('Missing live capture')
    const state=window.backgroundProbe={pc,mic,camera,stops:0,requests:0,granted:0,denied:0}
    window.addEventListener('blackwire-background',()=>state.stops++,{once:true})
    const devices=navigator.mediaDevices
    const capture=devices.getUserMedia
    devices.getUserMedia=function(options){
      const result=capture.call(this,options)
      state.requests++
      result.then(()=>state.granted++,()=>state.denied++)
      return result
    }
    state.restore=()=>{devices.getUserMedia=capture}
  })
  await requestLens(b)
  await appConsent({required:true,accept:false})
  assert.ok(await b.evaluate(()=>{
    const s=window.backgroundProbe
    return s.pc===window.labPeer()&&s.mic.readyState==='live'&&s.camera.readyState==='ended'&&
      s.requests===1&&s.granted===0&&s.denied===0&&s.stops===0&&
      !document.querySelector('[data-action=cancel-camera]').hidden
  }))

  phase('Press HOME during the native prompt and require remote disconnect before resume')
  const start=performance.now()
  await androidAsync('shell','input','keyevent','KEYCODE_HOME')
  const left=await a.locator('[data-peer]').waitFor({state:'detached',timeout:18000}).then(()=>true,()=>false)
  const elapsed=Math.round(performance.now()-start)
  // Keep HOME in front through the activity transition even on a fast disconnect.
  await wait(2000)
  const remote=await snapshot(a)
  console.log('Peer removed before Android return',left,'elapsed ms',elapsed,'remaining peers',remote.count)

  phase('Return to the same WebView and verify denied request, closed peer and stopped tracks')
  await androidAsync('shell','am','start','-W','--activity-reorder-to-front','--activity-single-top',
    '-n',pkg+'/io.github.luckadev.blackwire.MainActivity')
  await b.waitForFunction(()=>!document.hidden&&window.backgroundProbe?.stops===1,
    null,{timeout:12000})
  await mode(b,'idle')
  await wait(2000)
  const outcome=await b.evaluate(()=>{
    const s=window.backgroundProbe
    s.restore()
    return {requests:s.requests,granted:s.granted,denied:s.denied,closed:s.pc.connectionState==='closed',
      cameraEnded:s.camera.readyState==='ended',microphoneEnded:s.mic.readyState==='ended',
      idle:document.querySelector('#media')?.dataset.mode==='idle',noPeer:!window.labPeer()}
  })
  console.log('Android HOME while camera consent pending',JSON.stringify(outcome))
  assert.deepEqual(outcome,{requests:1,granted:0,denied:1,closed:true,cameraEnded:true,
    microphoneEnded:true,idle:true,noPeer:true})
  assert.ok(left&&remote.count===0&&remote.mode==='video')
  assert.deepEqual(grants(),[true,true])
  await a.click('[data-action=leave]')
  await mode(a,'idle')
  assert.ok((await readPair()).every(s=>s.count===0))
  assert.equal(failures,0)
  console.log('PASS: HOME cancelled a pending lens request and no capture resumed on return.')
}

// The only permitted action in Android's projection selector is BACK.
// No input is issued to a system button, even if the layout or locale changes.
async function projectionPrompt(openPicker){
  for(let i=0;i<6;i++){
    await wait(500)
    let xml
    try{
      await androidAsync('shell','uiautomator','dump','/sdcard/bw-share.xml')
      xml=await androidAsync('exec-out','cat','/sdcard/bw-share.xml')
    }catch{continue}
    finally{await androidAsync('shell','rm','-f','/sdcard/bw-share.xml')}
    const nodes=(xml.match(/<node [^>]*>/g)||[]).filter(n=>n.includes('package="'+pkg+'"'))
    if(!nodes.some(n=>n.includes('text="Compartilhar a tela?"')))continue
    const action=(id,text)=>nodes.find(n=>n.includes('resource-id="android:id/'+id+'"')&&
      n.toLowerCase().includes('text="'+text.toLowerCase()+'"')&&n.includes('enabled="true"')&&n.includes('clickable="true"'))
    const cancel=action('button2','Cancelar'),open=action('button1','Abrir seletor')
    if(!cancel||!open)continue
    const selected=openPicker==='pattern'?action('button3','Testar cores'):openPicker?open:cancel
    if(!selected)continue
    const bounds=selected.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)
    assert.ok(bounds)
    const [,l,t,r,b]=bounds.map(Number)
    assert.ok(r>l&&b>t)
    const windows=(await androidAsync('shell','dumpsys','window')).split('\n')
    const focus=windows.some(l=>l.includes('mCurrentFocus=')&&l.includes(pkg))
    const app=windows.some(l=>l.includes('mFocusedApp=')&&l.includes(pkg+'/'))
    if(!focus||!app){
      console.log('App confirmation focus, component',focus,app)
      continue
    }
    await androidAsync('shell','input','tap',String((l+r)>>1),String((t+b)>>1))
    return
  }
  throw Error('Missing BLACKWIRE projection explanation or labels')
}
async function dismissProjection(){
  const deadline=performance.now()+15000
  while(performance.now()<deadline){
    const windows=(await androidAsync('shell','dumpsys','window')).split('\n')
    if(windows.some(l=>l.includes('mCurrentFocus=')&&l.includes('com.android.systemui'))&&
      windows.some(l=>l.includes('mFocusedApp=')&&/com\.android\.systemui\/[.\w]*MediaProjectionPermissionActivity\b/.test(l))){
      await androidAsync('shell','input','keyevent','KEYCODE_BACK')
      console.log('Observed SystemUI MediaProjection permission, dismissed with BACK')
      return
    }
    await wait(300)
  }
  throw Error('No focused Android projection activity')
}
async function projectionIdle(){
  const projection=await androidAsync('shell','dumpsys','media_projection')
  const idle=/Media\s*Projection:\s*null\b/i.test(projection)
  const services=await androidAsync('shell','dumpsys','activity','services',pkg)
  const running=services.split('\n').filter(line=>line.includes('ServiceRecord{')&&line.includes(pkg+'/'))
  const screen=running.some(line=>line.includes('ProjectionService'))
  console.log('OS checks: manager idle, expected heading, projection service running, other service records',
    idle,/MEDIA PROJECTION MANAGER/i.test(projection),screen,running.length-Number(screen))
  assert.ok(idle)
  assert.ok(!screen)
  assert.deepEqual(grants(),[true,false])
}
async function denyProjection(a,b){
  phase('Require Android screen control in a real audio-only call')
  const selector='#media [data-action=screen]'
  const share=b.locator(selector)
  const available=await share.isVisible()
  if(!available)console.log('Projection APIs present',await b.evaluate(()=>[typeof HTMLCanvasElement.prototype.captureStream,typeof createImageBitmap,typeof crypto.randomUUID]))
  assert.ok(available,'Missing Android screen sharing')
  assert.equal((await share.textContent()).trim(),'Compartilhar tela')
  assert.ok(await share.isEnabled())
  await b.evaluate(()=>{
    const notice=document.querySelector('#notice')
    window.shareResults=[]
    window.shareObserver=new MutationObserver(()=>{
      if(notice.hidden)return
      const message=notice.textContent.trim()
      window.shareResults.push(
        message==='A captura foi cancelada ou a permissão foi negada.'?'denied':
        message.startsWith('O dispositivo está ocupado')?'unavailable':
        message.startsWith('Falha ao iniciar')?'other error':
        message.startsWith('Pedido cancelado')?'cancelled':'unrelated')
    })
    window.shareObserver.observe(notice,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden']})
  })
  for(const openPicker of [false,true]){
    phase(openPicker?'Open Android projection selector and use BACK only':'Cancel projection at the native app explanation')
    await projectionIdle()
    const baseline=await b.evaluate(()=>window.shareResults.length)
    await share.click()
    phase('Look for the native disclosure with both app controls')
    await projectionPrompt(openPicker)
    if(openPicker){
      phase('Wait for a focused MediaProjection selector, then use BACK')
      await dismissProjection()
    }
    phase('Verify the denied request returns to voice')
    await b.waitForFunction(selector=>{
      const el=document.querySelector(selector)
      return el&&!el.disabled&&el.textContent.trim()==='Compartilhar tela'
    },selector,{timeout:15000,polling:200})
    const results=await b.evaluate(start=>window.shareResults.slice(start),baseline)
    console.log('App feedback after dismissal',results)
    assert.ok(results.includes('denied'))
    phase('Require ongoing bidirectional speech on the same peers without video or projection')
    const voice=await sample()
    assert.ok(voice.every(s=>s.rms>0.001))
    const checks=await Promise.all([a,b].map(p=>p.evaluate(async()=>{
      const pc=window.labPeer()
      if(!pc)return {result:{exists:false},video:[]}
      const v=document.querySelector('[data-peer] video')
      const result={
        exists:true,original:pc===window.sharePeer,connected:pc.connectionState==='connected',
        senderClear:!pc.getSenders().some(s=>s.track?.kind==='video'),
        micActive:pc.getSenders().some(s=>s.track?.kind==='audio'&&s.track.readyState==='live'&&s.track.enabled),
        voice:document.querySelector('#media')?.dataset.mode==='voice',
        sourceNone:v?.dataset.source==='none',detached:!!v&&!v.srcObject&&v.hidden&&v.paused,
        noPreview:!document.querySelector('video[aria-label="Prévia local"]')?.srcObject
      }
      const video=[]
      for(const r of (await pc.getStats()).values()){
        if(r.kind!=='video'||!['outbound-rtp','inbound-rtp'].includes(r.type))continue
        const outbound=r.type==='outbound-rtp'
        video.push({outbound,bytes:outbound?r.bytesSent:r.bytesReceived,
          headers:outbound?r.headerBytesSent:r.headerBytesReceived,
          packets:outbound?r.packetsSent:r.packetsReceived,
          processed:outbound?r.framesEncoded:r.framesDecoded,
          frames:outbound?r.framesSent:r.framesReceived,
          keyframes:outbound?r.keyFramesEncoded:r.keyFramesDecoded,
          retransmitted:outbound?r.retransmittedBytesSent:r.retransmittedBytesReceived})
      }
      return {result,video}
    })))
    console.log('Capture denial by endpoint: Chromium, Android',JSON.stringify(checks))
    for(const {result,video} of checks){
      for(const [name,ok] of Object.entries(result))assert.equal(ok,true,name)
      assert.ok(video.some(r=>r.outbound),'Expected video transceiver statistics')
      assert.ok(video.every(emptyVideo),'Video payload, frames or inconsistent RTP counters after denial')
    }
    await projectionIdle()
    assert.ok(await share.isEnabled())
    assert.equal((await share.textContent()).trim(),'Compartilhar tela')
    console.log('Projection denied, voice preserved on original peers, no video or active projection',openPicker?'SystemUI':'app')
  }
  await b.evaluate(()=>window.shareObserver.disconnect())
}

async function checkPattern(a,b){
  phase('Feed a synthetic Android surface without granting display access')
  await projectionIdle()
  const share=b.locator('#media [data-action=screen]')
  await share.click()
  await projectionPrompt('pattern')
  const testColor=async channel=>{
    await a.waitForFunction(index=>{
      const video=document.querySelector('[data-peer] video[data-source=screen]')
      if(!video||video.readyState<2||video.paused||video.hidden||video.videoWidth<1)return false
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=1
      const ctx=canvas.getContext('2d')
      ctx.drawImage(video,0,0,1,1)
      const rgb=ctx.getImageData(0,0,1,1).data
      return rgb[index]>180&&rgb[2-index]<70&&rgb[1]<70
    },channel,{timeout:12000,polling:100})
  }
  phase('Require decoded red from the Android surface in Chromium')
  await testColor(0)
  const before=await snapshot(a)
  assert.ok(before.frames>0)
  assert.equal(await b.evaluate(()=>{
    const t=window.labPeer().getSenders().find(s=>s.track?.kind==='video')?.track
    window.sharedTrack=t
    return t?.readyState==='live'&&t.enabled&&
      !document.querySelector('video[aria-label="Prévia local"]')?.srcObject
  }),true)
  phase('Require the last blue change, then no further surface updates for 11 seconds')
  await testColor(2)
  const after=await snapshot(a)
  assert.ok(after.frames>before.frames&&after.videoBytes>before.videoBytes)
  await wait(11000)
  await testColor(2)
  assert.equal((await share.textContent()).trim(),'Parar transmissão da tela')
  assert.ok(await b.evaluate(()=>window.sharedTrack.readyState==='live'&&window.sharedTrack.enabled))
  assert.ok((await sample()).every(s=>s.rms>0.001))
  console.log('Synthetic Android surface decoded, additional frames and bytes',after.frames-before.frames,after.videoBytes-before.videoBytes)
  phase('Stop sending a synthetic screen without closing the voice connection')
  await share.click()
  await a.waitForFunction(()=>{
    const v=document.querySelector('[data-peer] video')
    return v?.dataset.source==='none'&&v.hidden&&!v.getClientRects().length&&v.paused&&
      v.readyState===0&&!v.srcObject&&document.fullscreenElement!==v&&document.pictureInPictureElement!==v
  },null,{polling:150,timeout:12000})
  await b.waitForFunction(()=>window.sharedTrack.readyState==='ended'&&
    !window.labPeer().getSenders().some(s=>s.track?.kind==='video'))
  for(const p of [a,b])assert.ok(await p.evaluate(()=>window.labPeer()===window.sharePeer))
  await projectionIdle()
  assert.ok((await sample()).every(s=>s.rms>0.001))
  console.log('PASS: synthetic surface to WebRTC, no MediaProjection or camera in use')
}


// The Android viewer receives a synthetic camera before granting any sensor
// permission. Both clients are authenticated and use the disposable relay.
async function liveBeforePermissions(a,b){
  phase('Join a live in a direct conversation without Android sensor grants')
  assert.deepEqual(grants(),[false,false])
  await b.evaluate(()=>{
    const devices=navigator.mediaDevices
    window.cameraRequests=0
    const original=devices.getUserMedia
    window.restoreProbe=()=>{devices.getUserMedia=original}
    devices.getUserMedia=(...args)=>{window.cameraRequests++;return original.apply(devices,args)}
  })
  await b.click('[data-join=watch]')
  await mode(b,'watch')
  for(const action of ['mic','camera','screen','test-mic','flip-camera'])
    assert.equal(await b.locator('#media [data-action='+action+']').count(),0)
  await a.click('[data-join=live]')
  await mode(a,'live')
  await b.waitForFunction(()=>{
    const p=document.querySelector('[data-peer]')
    const video=p?.querySelector('video'),audio=p?.querySelector('audio')
    return video?.readyState>=2&&!video.paused&&audio?.readyState>=2&&!audio.paused
  },null,{timeout:42000})
  await b.evaluate(()=>{window.liveReceiver=window.labPeer()})
  async function observe(stage,paused=false){
    await wait(1850)
    const start=await snapshot(b)
    const since=performance.now()
    await wait(5500)
    const end=await snapshot(b)
    const seconds=(performance.now()-since)/1000
    const duration=end.duration-start.duration
    const rms=Math.sqrt((end.energy-start.energy)/duration)
    const frames=end.frames-start.frames
    const bytes=end.videoBytes-start.videoBytes
    const transport=await b.evaluate(async()=>{
      const pc=window.labPeer()
      const stats=[...(await pc.getStats()).values()]
      const outgoing=stats.filter(r=>r.type==='outbound-rtp')
      return {
        same:pc===window.liveReceiver && pc.connectionState==='connected',
        tracks:pc.getSenders().filter(s=>s.track).length,
        bytes:outgoing.reduce((sum,r)=>sum+(r.bytesSent||0),0),
        requested:window.cameraRequests
      }
    })
    const cap=await a.evaluate(()=>window.labPeer().getSenders().find(s=>s.track?.kind==='video')
      .getParameters().encodings[0].maxFramerate??null)
    console.log('Receiver rate live',JSON.stringify({stage,frames,seconds,bytes,rms,cap,transport,
      samples:end.samples-start.samples,playerMs:Math.round(1000*(end.clock-start.clock))}))
    assert.deepEqual(grants(),[false,false])
    assert.deepEqual(transport,{same:true,tracks:0,bytes:0,requested:0})
    assert.ok(start.count===1 && end.count===1 && end.route==='relay' && end.playing)
    assert.ok(end.clock>start.clock+0.5 && duration>1.4 && rms>0.001 && end.samples>start.samples)
    if(paused)assert.ok(!end.visual && frames===0 && bytes===0)
    else assert.ok(end.visual && frames>0 && bytes>0)
    if(['limited','paused','resumed'].includes(stage)){
      assert.equal(cap,12)
      assert.ok(frames/seconds<=13)
    }else assert.equal(cap,null)
  }
  const change=async(action,state)=>{
    await b.click('[data-peer] [data-action='+action+']')
    await b.locator('[data-peer] ['+state+']').waitFor({timeout:14000})
  }
  await observe('original')
  await change('limit-video','data-rate=limited')
  await observe('limited')
  await change('receive-video','data-receive=paused')
  await observe('paused',true)
  await change('receive-video','data-receive=active')
  await observe('resumed')
  await change('limit-video','data-rate=normal')
  await observe('restored')
  phase('End the live at its source and confirm the Android viewer closes its peer')
  await a.click('[data-action=leave]')
  await mode(a,'idle')
  await b.locator('[data-peer]').waitFor({state:'detached'})
  await b.waitForFunction(()=>window.liveReceiver.connectionState==='closed' && !window.labPeer())
  if(await b.locator('#media[data-mode=watch]').count())await b.click('[data-action=leave]')
  await mode(b,'idle')
  assert.ok((await readPair()).every(s=>s.count===0))
  assert.deepEqual(grants(),[false,false])
  assert.equal(await b.evaluate(()=>window.cameraRequests),0)
  await b.evaluate(()=>window.restoreProbe())
  console.log('PASS: Android live viewer played synthetic input with zero outbound media and zero camera or microphone grants')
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
  await liveBeforePermissions(a,b)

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
  if(process.env.BW_MARKERS!=='1'){
    for(const p of [a,b])await p.evaluate(()=>{window.sharePeer=window.labPeer()})
    if(process.env.BW_PATTERNS==='1')await checkPattern(a,b)
    else await denyProjection(a,b)
  }
  phase('Start both cameras and accept the Android system request')
  await a.click('[data-action=camera]')
  await b.click('[data-action=camera]')
  await permission(true)
  assert.deepEqual(grants(),[true,true])
  phase('Require increasing frame and audio counts at both receivers')
  const av=await sample(true)
  phase('Switch the Android camera during video and check both playback clocks')
  const markers=process.env.BW_MARKERS==='1'
  if(markers)await switchTiming([a,b],switchLens)
  else await switchLens(b)
  const switched=await sample(true)
  if(!markers){
    phase('Sample playback, buffers and compositor after camera change')
    await observeContinuity([a,b])
    phase('Switch back in the same call and repeat on the original camera')
    await switchLens(b)
    const back=await sample(true)
    assert.ok(back.every(r=>r.rms>0.001))
    await observeContinuity([a,b])
    phase('Adjust the active Android camera without replacing the track or the connection')
    const local='video[aria-label="Prévia local"]'
    await b.evaluate(css=>{
      window.profileTrack=document.querySelector(css).srcObject.getVideoTracks()[0]
      window.profilePeer=window.labPeer()
    },local)
    await b.click('#media .bw-quality summary')
    const quality='#media [data-quality=camera]'
    await b.selectOption(quality,'economy')
    await b.waitForFunction(css=>!document.querySelector(css).hasAttribute('aria-busy'),quality,{timeout:12000})
    const settings=await b.evaluate(css=>{
      const {width,height,frameRate}=window.profileTrack.getSettings()
      return {width,height,frameRate,choice:document.querySelector(css).value}
    },quality)
    console.log('Android camera after choosing economy',settings)
    assert.equal(settings.choice,'economy')
    assert.ok(Math.max(settings.width,settings.height)<=480&&Math.min(settings.width,settings.height)<=270&&settings.frameRate<=12)
    phase('Five windows of receive direction and preview choices')
    await receiveExperiment(a,b,readPair)
    phase('Detach just the local Android preview and verify reception in both directions')
    await b.click('[data-action=preview]')
    assert.ok(await b.evaluate(css=>{
      const video=document.querySelector(css),track=window.profileTrack
      return video.hidden&&!video.srcObject&&track.readyState==='live'&&track.enabled&&
        window.profilePeer===window.labPeer()&&window.labPeer().getSenders().some(s=>s.track===track)
    },local))
    const hidden=await sample(true)
    assert.ok(hidden.every(r=>r.rms>0.001))
    await b.click('[data-action=preview]')
    await b.waitForFunction(css=>{
      const video=document.querySelector(css)
      return !video.hidden&&video.videoWidth>0&&video.srcObject?.getVideoTracks()[0]===window.profileTrack
    },local,{timeout:12000})
  }
  phase('Leave from Android and verify the two real peers close')
  assert.ok(await b.evaluate(()=>{
    const tracks=window.firstCallTracks=window.labPeer().getSenders().map(s=>s.track).filter(Boolean)
    return ['audio','video'].every(kind=>tracks.some(t=>t.kind===kind&&t.readyState==='live'))
  }))
  await b.click('[data-action=leave]')
  await mode(b,'idle')
  assert.ok(await b.evaluate(()=>window.firstCallTracks.every(t=>t.readyState==='ended')))
  console.log('All Android send tracks ended before rejoining')
  await a.locator('[data-peer]').waitFor({state:'detached'})
  await a.click('[data-action=leave]')
  await mode(a,'idle')
  assert.ok((await readPair()).every(s=>s.count===0))
  assert.equal(failures,0)
  phase('Require nonzero audio energy before and after mute and silence only in the muted direction')
  for(const pair of [speech,resumed,av,switched])assert.ok(pair.every(s=>s.rms>0.001))
  assert.ok(muted[0].rms<0.0001&&muted[1].rms>0.001)
  console.log('PASS: Android WebView and Chromium transported audio and video over WebRTC with virtual devices.')
  await backgroundCall(a,b)
}
try{
  await test()
}catch(error){
  const line=error.stack?.match(/qa\/android-call\/run\.mjs:(\d+):\d+/)
  console.error('Failed stage:',stage,'category',error.name,'page errors',failures,'runner line',line?.[1])
  for(const p of [desktopPage,phone])if(p&&!p.isClosed()){
    console.log('Aggregate client state',await snapshot(p).catch(()=>null))
  }
  if(phone&&!phone.isClosed())console.log('Projection state',await phone.evaluate(()=>{
    const el=document.querySelector('#media [data-action=screen]')
    return {capture:window.rejoinState,registering:document.querySelector('#media')?.textContent.includes('Confirmando acesso à sala…'),
      knownNotices:window.shareResults,enabled:el&&!el.disabled,
      ready:el?.textContent.trim()==='Compartilhar tela',
      pending:el?.textContent.trim()==='Cancelar pedido de tela'}
  }).catch(()=>null))
  if(phone&&!phone.isClosed())console.log('Lens state',await phone.evaluate(()=>{
    const track=document.querySelector('video[aria-label="Prévia local"]')?.srcObject?.getVideoTracks()[0]
    const old=window.previousCamera
    return {old:old?.readyState,now:track?.readyState,enabled:track?.enabled,
      changed:!!(track&&old&&track!==old),cancelVisible:document.querySelector('[data-action=cancel-camera]')?.hidden===false,
      disabled:document.querySelector('[data-action=camera]')?.disabled}
  }).catch(()=>null))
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
