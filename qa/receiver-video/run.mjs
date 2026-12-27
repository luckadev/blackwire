// Isolated routing and synthetic sources. Production clients use native WebRTC.
// Never export SDP, media, device labels or network addresses.
import { verifyRate } from './rate.mjs'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'
import {chromium} from 'playwright'

const origin='https://blackwire.invalid/'
const browser=await chromium.launch({args:['--use-fake-device-for-media-stream',
  '--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']})
const page=await browser.newPage({serviceWorkers:'block'})
const errors=[]
page.setDefaultTimeout(12000)
page.on('pageerror',error=>errors.push(error.name))
const peer=(to,from)=>page.locator('#'+to+' [data-peer="'+from+'"]')
const control=(to,from)=>peer(to,from).locator('[data-action=receive-video]')
async function measure(label,timing=false){
  const read=()=>page.evaluate(async()=>{
    const rows=[]
    for(const [pair,pc] of Object.entries(window.paths)){
      const stats=[...await pc.getStats()].map(([,r])=>r)
      const inbound=kind=>stats.find(r=>r.kind===kind&&r.type==='inbound-rtp')
      const camera=inbound('video'),voice=inbound('audio')
      const out=stats.find(r=>r.type==='outbound-rtp'&&r.kind==='video')
      const audio=window.card(pair).querySelector('audio')
      if(pc.connectionState!=='connected'||audio.paused||audio.muted)throw Error('Disconnected or silent '+pair)
      rows.push([pair,{
        inTime:camera?.timestamp,outTime:out?.timestamp,
        frames:camera?.framesDecoded??0,bytes:camera?.bytesReceived??0,
        sent:out?.bytesSent??0,encoded:out?.framesEncoded??0,
        samples:voice.totalSamplesReceived,energy:voice.totalAudioEnergy,
        duration:voice.totalSamplesDuration,time:audio.currentTime
      }])
    }
    return Object.fromEntries(rows)
  })
  await delay(1700)
  const start=await read()
  await delay(timing?4400:2100)
  const end=await read(),result={}
  for(const [path,row] of Object.entries(end)){
    const d=k=>row[k]-start[path][k]
    result[path]=[d('frames'),d('bytes'),d('encoded'),d('sent')]
    assert.ok(d('samples')>0&&d('duration')>0.5&&d('time')>0.5&&
      Math.sqrt(d('energy')/d('duration'))>0.001,'Audio stalled '+path)
  }
  if(timing){
    const cadence=(key,index,field)=>Number((1000*result[key][index]/(end[key][field]-start[key][field])).toFixed(2))
    const rates=Object.fromEntries(['ab','ac','ba','bc','ca','cb'].map(key=>[
      key,[cadence(key,0,'inTime'),cadence(key,2,'outTime')]
    ]))
    console.log('Quality test',label,'[decoded fps, encoded fps]',JSON.stringify(rates))
    return rates
  }
  console.log(label,'[decoded,received,encoded,sent]',JSON.stringify(result))
  return result
}

try{
  await page.route('**/*',async route=>{
    const url=route.request().url()
    if(url===origin)return route.fulfill({contentType:'text/html',
      body:'<!doctype html><meta charset="utf-8"><main id="a"></main><div id="b"></div><div id="c"></div>'})
    if(!url.startsWith(origin)||!/^[a-z-]+\.js$/.test(url.slice(origin.length)))return route.abort()
    const body=await readFile(new URL('../../apps/web/'+url.slice(origin.length),import.meta.url),'utf8')
    return route.fulfill({contentType:'text/javascript',body})
  })
  await page.goto(origin)
  await page.evaluate(async()=>{
    const {createMedia}=await import('/media.js')
    const Native=window.RTCPeerConnection,pcs=[],calls={}
    window.RTCPeerConnection=class extends Native{
      constructor(options){super({...options,iceServers:[]});pcs.push(this)}
    }
    window.calls=calls
    window.requests=[]
    for(const id of ['a','b','c']){
      calls[id]=createMedia({
        userId:id,root:document.getElementById(id),label:other=>other.toUpperCase(),notify:()=>{},
        send:async(to,msg)=>{
          // A↔C supports pause only. B↔C predates both preference controls.
          if(msg.type==='description' && (id==='c'||to==='c')){
            delete msg.videoRate
            if(id==='b'||to==='b')delete msg.videoControl
          }
          // Simulate the advertisement of a viewer without the native
          // sender setter. Its receive-side controls still work.
          if(msg.type==='description' && id==='b' && to==='a' && !window.bSender){
            if('canLimitVideo' in msg)msg.canLimitVideo=false
            else msg.videoRate=false
          }
          if(msg.videoRateRequest)window.lastRate={id,to,msg:structuredClone(msg)}
          if(msg.videoRateReceipt && window.dropRateReceipt)return
          if(msg.videoReceipt && window.loseResume && !msg.videoReceipt.pause)return
          if(msg.videoView)window.requests.push({from:id,to,msg:structuredClone(msg)})
          if(window.delayAnswer && id==='b' && to==='a' && msg.description?.type==='answer'){
            window.delayAnswer=false
            await new Promise(resolve=>{window.answerNow=resolve})
          }
          if(msg.videoView && window.holdPreference)await new Promise(resolve=>setTimeout(resolve,1500))
          for(const [other,receiver] of Object.entries(calls)){
            if(other===id||to&&other!==to)continue
            queueMicrotask(()=>receiver.receive(id,structuredClone(msg)))
          }
        }
      })
    }
    window.card=pair=>document.querySelector('#'+pair[1]+' [data-peer="'+pair[0]+'"]')
    window.record=()=>{
      window.paths={}
      for(const pair of ['ab','ac','ba','bc','ca','cb']){
        const voice=window.card(pair).querySelector('audio').srcObject.getAudioTracks()[0]
        const pc=pcs.find(c=>c.getReceivers().some(r=>r.track===voice))
        if(!pc)throw Error('No peer for '+pair)
        window.paths[pair]=pc
      }
      if(new Set(Object.values(window.paths)).size!==6)throw Error('Same peer twice')
    }
    for(const call of Object.values(calls))await call.join('video')
  })
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-peer] video')].filter(v=>
    v.readyState>=2&&v.videoWidth>0&&!v.paused).length===6)
  await page.evaluate(()=>window.record())
  const baseline=await measure('All enabled')
  assert.ok(Object.values(baseline).every(r=>r.every(n=>n>0)))
  await verifyRate({page,peer,control,measure})
  await page.evaluate(()=>{window.bSender=true})
  // A returning sender gets a new transport. Hold back the follow-up
  // preference by 1.5 s to detect video sent before it arrives.
  const bursts=[]
  for(const [from,to] of [['a','b'],['b','a']]){
    const pair=from+to
    const toggle=control(to,from)
    await toggle.click()
    await peer(to,from).locator('[data-receive=paused]').waitFor()
    await page.evaluate(async id=>{window.holdPreference=true;await window.calls[id].leave()},from)
    await peer(to,from).waitFor({state:'detached'})
    await page.evaluate(id=>window.calls[id].join('video'),from)
    await peer(to,from).locator('[data-receive=paused]').waitFor()
    await page.waitForFunction(()=>[...document.querySelectorAll('[data-peer] audio')].filter(a=>
      a.srcObject && a.currentTime>0.2 && !a.paused).length===6)
    const total=await page.evaluate(async pair=>{
      const old=window.paths[pair]
      window.record()
      if(old===window.paths[pair]||old.connectionState!=='closed')throw Error('Original peer survived')
      const pc=window.paths[pair[1]+pair[0]]
      const sender=pc.getSenders().find(s=>s.track?.kind==='video')
      const stats=[...(await sender.getStats()).values()]
      if(sender.getParameters().encodings.some(e=>e.active!==false))throw Error('Sender still active')
      if(window.card(pair).querySelector('video').srcObject)throw Error('Hidden video attached')
      const sent=stats.filter(r=>r.type==='outbound-rtp'&&r.kind==='video')
      const sum=k=>sent.reduce((n,r)=>n+(r[k]??0),0)
      window.holdPreference=false
      return {pair,frames:sum('framesEncoded'),bytes:sum('bytesSent')}
    },pair)
    bursts.push(total)
    await toggle.click()
    await peer(to,from).locator('[data-receive=active]').waitFor()
    await page.waitForFunction(()=>[...document.querySelectorAll('[data-peer] video')].filter(v=>
      v.readyState>=2 && v.videoWidth>0 && !v.paused).length===6)
  }
  console.log('First video on replacement while paused',JSON.stringify(bursts))
  assert.ok(bursts.every(r=>r.frames===0&&r.bytes===0),'A returning sender published before applying the pause')
  // Resume on the offerer while the answer and capability flag are pending.
  const incoming=peer('a','b').locator('[data-action=limit-video]')
  await incoming.click()
  await peer('a','b').locator('[data-rate=limited]').waitFor()
  await control('a','b').click()
  await peer('a','b').locator('[data-receive=paused]').waitFor()
  await page.evaluate(async()=>{window.delayAnswer=true;await window.calls.b.leave()})
  await peer('a','b').waitFor({state:'detached'})
  await page.evaluate(()=>window.calls.b.join('video'))
  await page.waitForFunction(()=>!!window.answerNow)
  await incoming.click()
  await control('a','b').click()
  assert.equal(await control('a','b').getAttribute('aria-pressed'),'false')
  await page.evaluate(()=>window.answerNow())
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-peer] video')].filter(v=>
    v.readyState>=2 && v.videoWidth>0 && !v.paused).length===6)
  await peer('a','b').locator('[data-receive=active]').waitFor()
  await page.evaluate(()=>{window.record();window.requests=[]})
  await peer('a','b').locator('[data-rate=normal]').waitFor()
  const checkBound=(key,cap)=>page.evaluate(({key,cap})=>{
    const sender=window.paths[key].getSenders().find(s=>s.track?.kind==='video')
    return sender.getParameters().encodings.every(e=>(e.maxFramerate??null)===cap)
  },{key,cap})
  assert.ok(await checkBound('ab',null))
  const pause=control('b','a')
  const older=control('b','c')
  await older.click()
  assert.equal(await older.getAttribute('data-receive'),'local')
  assert.equal(await page.evaluate(()=>window.requests.length),0)
  const detached=await measure('No capability from C, local hide only')
  assert.ok(detached.cb[1]>0&&detached.bc[3]>0)
  await older.click()
  await pause.click()
  assert.equal(await pause.getAttribute('aria-pressed'),'true')
  await peer('b','a').locator('[data-receive=paused]').waitFor()
  await page.evaluate(async()=>{
    const seen=window.requests[0]
    if(seen.from!=='b'||seen.to!=='a'||!seen.msg.videoView.pause)throw Error('Not a directed pause')
    const stale={...seen.msg,videoView:{revision:52,pause:false}}
    for(const override of [{exchange:'old'},{target:'old'},{session:'old'},{videoView:{revision:1,pause:false}}]){
      await window.calls.a.receive('b',{...stale,...override})
    }
    window.loseResume=true
  })
  assert.ok(await peer('b','a').locator('video').evaluate(v=>v.paused&&!v.srcObject&&v.hidden))
  const paused=await measure('Only A to B suspended')
  assert.deepEqual(paused.ab.slice(0,2),[0,0])
  assert.deepEqual(paused.ba.slice(2),[0,0])
  assert.ok(paused.ab.slice(2).every(n=>n>0)&&paused.ba.slice(0,2).every(n=>n>0))
  for(const key of ['ac','bc','ca','cb'])assert.ok(paused[key].every(n=>n>0))
  await pause.click()
  await page.waitForFunction(()=>window.card('ab').querySelector('video').readyState>=2)
  const resumed=await measure('Resumed, same six endpoints')
  assert.ok(Object.values(resumed).every(r=>r.every(n=>n>0)))
  await peer('b','a').locator('[data-action=retry-video]').waitFor({timeout:12000})
  await page.evaluate(()=>{window.loseResume=false})
  await pause.click()
  assert.equal(await pause.getAttribute('aria-pressed'),'true','A missing receipt must not disable pause')
  await peer('b','a').locator('[data-receive=paused]').waitFor()
  await peer('b','a').locator('[data-action=limit-video]').click()
  await peer('b','a').locator('[data-rate=limited]').waitFor()
  await page.locator('#a [data-action=camera]').click()
  await page.waitForFunction(()=>window.card('ac').querySelector('video').hidden)
  await page.locator('#a [data-action=camera]').click()
  await page.waitForFunction(()=>window.card('ac').querySelector('video').readyState>=2)
  const switched=await measure('Paused across camera restart')
  assert.equal(switched.ab[1],0)
  assert.equal(switched.ba[3],0)
  assert.ok(switched.ac[1]>0)
  assert.ok(await checkBound('ba',12))
  // Include the transition itself. A post-switch drain could hide a burst.
  const pausedOutput=()=>page.evaluate(async()=>{
    const stats=await window.paths.ba.getStats()
    const video=[...stats.values()].find(r=>r.type==='outbound-rtp'&&r.kind==='video')
    return [video.ssrc,video.bytesSent,video.framesEncoded]
  })
  const atSwitch=await pausedOutput()
  assert.ok(atSwitch.every(n=>n>0))
  await page.locator('#a [data-action=screen]').click()
  await page.waitForFunction(()=>{
    const video=window.card('ac').querySelector('video')
    return video.dataset.source==='screen' && video.readyState>=2 && !video.paused
  })
  const shared=await measure('Paused across camera to display')
  assert.ok(shared.ac[0]>0&&shared.ac[1]>0)
  assert.deepEqual(await pausedOutput(),atSwitch)
  assert.ok(await peer('b','a').locator('video').evaluate(v=>v.paused&&!v.srcObject&&v.hidden))
  assert.ok(await checkBound('ba',12))
  await pause.click()
  await peer('b','a').locator('[data-receive=active]').waitFor()
  const screen=await measure('Screen with limit after replacing the track',true)
  assert.ok(screen.ab[0]>0 && screen.ab[0]<=13 && screen.ba[1]>0 && screen.ba[1]<=13)
  assert.ok(await checkBound('ca',null))
  await pause.click()
  await peer('b','a').locator('[data-receive=paused]').waitFor()
  await page.evaluate(()=>{
    const now=Date.now()
    Date.now=()=>now+91000
    document.querySelector('#b [data-action=receive-video][aria-pressed=true]').click()
  })
  assert.equal(await page.locator('#b').getAttribute('data-mode'),'idle')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
