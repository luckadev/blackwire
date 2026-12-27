// Local control regression. The lab with two clients verifies WebRTC transport.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'

const origin='https://appassets.androidplatform.net'
const modules=['media','rate','receive','camera','quality','projection','audio']
const browser=await chromium.launch({headless:true,args:[
  '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'
]})
try {
  const page=await browser.newPage({serviceWorkers:'block'})
  page.setDefaultTimeout(8000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.name))
  await page.route('**/*',async route=>{
    const url=route.request().url()
    if(url===origin+'/index.html')return route.fulfill({
      contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><main id="media"></main><div id="notice" hidden></div>'
    })
    const name=modules.find(n=>url===origin+'/'+n+'.js')
    if(!name)return route.abort()
    const body=await readFile(new URL('../../apps/web/'+name+'.js',import.meta.url),'utf8')
    return route.fulfill({contentType:'text/javascript',body})
  })
  await page.goto(origin+'/index.html')
  await page.evaluate(async()=>{
    const {createMedia}=await import('/media.js')
    const ready=new Promise(resolve=>window.addEventListener('blackwire-projection-ready',resolve,{once:true}))
    const {port1,port2}=new MessageChannel()
    window.stopAndroid=()=>port2.postMessage('ended:'+window.session)
    window.commands=[]
    window.sendFrame=()=>{
      const picture=document.createElement('canvas')
      picture.getContext('2d').fillRect(0,0,300,150)
      port2.postMessage('frame:'+window.session+':'+picture.toDataURL('image/jpeg').split(',')[1])
    }
    port2.onmessage=({data})=>{
      const [kind,id]=data.split(':')
      window.commands.push(kind)
      if(kind!=='start')return
      window.session=id
      if(!window.accept)port2.postMessage('denied:'+id)
      else window.sendFrame()
    }
    window.postMessage('blackwire-projection-v1',location.origin,[port1])
    port2.postMessage('ready')
    await ready
    const root=document.querySelector('#media'),notice=document.querySelector('#notice')
    const call=createMedia({root, userId:'local',send:async()=>{},label:()=>'',notify:message=>{
      document.body.append(notice)
      notice.textContent=message
      notice.hidden=false
    }})
    await call.join('voice')
  })
  const share=page.locator('#media [data-action=screen]')
  await share.click()
  await page.waitForFunction(()=>window.commands.includes('stop'))
  const result=await page.evaluate(()=>({
    commands:window.commands,mode:document.querySelector('#media').dataset.mode,
    notice:document.querySelector('#notice').textContent
  }))
  assert.deepEqual(result,{commands:['start','stop'],mode:'voice',notice:'A captura foi cancelada ou a permissão foi negada.'})
  assert.equal(await share.textContent(),'Compartilhar tela')
  await page.evaluate(()=>{window.accept=true})
  await share.click()
  await page.waitForFunction(()=>window.commands.includes('ack')&&
    document.querySelector('[data-action=screen]').textContent==='Parar transmissão da tela')
  assert.equal(await page.locator('video[aria-label="Prévia local"]').evaluate(v=>v.hidden&&v.srcObject===null),true)
  await share.click()
  await page.waitForFunction(()=>window.commands.filter(c=>c==='stop').length===2)
  assert.equal(await share.textContent(),'Compartilhar tela')
  await page.locator('[data-action=leave]').click()
  assert.deepEqual(errors,[])
  console.log('Screen buttons in a local voice session: rejection, synthetic frame, no preview, stop')
  // Two local peer connections with in-page signaling, real tracks and an
  // emulated Android port. A native stop must clear more than the source label.
  await page.evaluate(async()=>{
    const {createMedia}=await import('/media.js')
    const Peer=window.RTCPeerConnection
    window.RTCPeerConnection=class extends Peer {
      constructor(options){super({...options,iceServers:[]})}
    }
    const calls={}
    for(const id of ['a','b']){
      const root=document.createElement('section')
      root.id=id
      document.body.append(root)
      const other=id==='a'?'b':'a'
      calls[id]=createMedia({root,userId:id,notify:()=>{},label:()=>other,
        send:async(to,message)=>{
          if(id==='a'&&window.skipStop&&message.type==='hello'&&message.source==='none'){
            window.skipStop=false
            window.stopLost=true
            return
          }
          setTimeout(()=>calls[other].receive(id,message),0)
        }})
    }
    await calls.a.join('voice')
    await calls.b.join('voice')
  })
  const remote='#b [data-peer] video'
  await page.waitForFunction(()=>document.querySelector('#b [data-peer]')?.dataset.state==='connected')
  await page.locator('#a [data-action=screen]').click()
  await page.waitForFunction(()=>document.querySelector('#a [data-source=screen]'))
  await page.evaluate(()=>{window.framesTimer=setInterval(window.sendFrame,260)})
  await page.waitForFunction(sel=>{
    const el=document.querySelector(sel)
    return el.dataset.source==='screen'&&!el.hidden&&!el.paused&&el.readyState>=2&&el.videoWidth>0
  },remote)
  await page.evaluate(sel=>{
    const v=document.querySelector(sel)
    window.remoteTrack=v.srcObject.getVideoTracks()[0]
    window.audioMix=document.querySelector('#b [data-peer] audio').srcObject
  },remote)
  await page.locator('#b [data-action=fullscreen]').click()
  await page.waitForFunction(sel=>document.fullscreenElement===document.querySelector(sel),remote)
  await page.evaluate(()=>{clearInterval(window.framesTimer);window.stopAndroid()})
  await page.waitForFunction(sel=>document.querySelector(sel)?.dataset.source==='none',remote)
  // Give the browser time to complete asynchronous fullscreen exit and load reset.
  await page.waitForFunction(sel=>{
    const v=document.querySelector(sel)
    return v.hidden&&!v.srcObject&&v.paused&&v.readyState===0&&document.fullscreenElement!==v
  },remote,{polling:80,timeout:4000})
  const detached=await page.evaluate(sel=>{
    const v=document.querySelector(sel)
    return {hidden:v.hidden,visible:v.getClientRects().length>0,linked:!!v.srcObject,
      playing:!v.paused,ready:v.readyState,full:document.fullscreenElement===v,
      pip:document.pictureInPictureElement===v,track:window.remoteTrack.readyState}
  },remote)
  console.log('Remote video after native stop',detached)
  assert.deepEqual(detached,{hidden:true,visible:false,linked:false,playing:false,ready:0,full:false,pip:false,track:'live'})
  await page.locator('#a [data-action=camera]').click()
  await page.waitForFunction(sel=>{
    const video=document.querySelector(sel)
    const audio=document.querySelector('#b [data-peer] audio')
    return video.dataset.source==='camera'&&!video.paused&&video.readyState>=2&&video.videoWidth>0&&
      video.srcObject?.getVideoTracks()[0]===window.remoteTrack&&audio.srcObject===window.audioMix&&!audio.paused
  },remote)
  await page.evaluate(sel=>{
    const pip=document.createElement('button')
    pip.id='pip-test'
    pip.textContent='PiP'
    pip.onclick=async()=>{
      const v=document.querySelector(sel)
      if(!document.pictureInPictureEnabled||!v.requestPictureInPicture){
        window.pipStatus='unsupported'
        return
      }
      try {
        await v.requestPictureInPicture()
        window.pipStatus=document.pictureInPictureElement===v?'active':'unavailable'
      }catch(e){window.pipStatus=e.name}
    }
    document.body.prepend(pip)
    window.skipStop=true
    window.trackMuted=false
    window.remoteTrack.addEventListener('mute',()=>{window.trackMuted=true},{once:true})
  },remote)
  await page.locator('#pip-test').click()
  await page.waitForFunction(()=>window.pipStatus)
  console.log('PiP capability',await page.evaluate(()=>window.pipStatus))
  await page.locator('#a [data-action=camera]').click()
  await page.waitForFunction(()=>window.stopLost)
  const elapsed=Date.now()
  let observation
  do{
    observation=await page.evaluate(sel=>{
      const v=document.querySelector(sel)
      return {muted:window.trackMuted,cleared:v.hidden&&v.paused&&!v.srcObject&&v.readyState===0,
        pip:document.pictureInPictureElement===v,voice:!document.querySelector('#b [data-peer] audio').paused}
    },remote)
    if(observation.cleared&&!observation.pip)break
    await page.waitForTimeout(150)
  }while(Date.now()-elapsed<11000)
  console.log('Lost source stop signal, state and ms',observation,Date.now()-elapsed)
  assert.ok(observation.cleared&&!observation.pip&&observation.voice)
  await page.locator('#a [data-action=camera]').click()
  await page.waitForFunction(sel=>{
    const v=document.querySelector(sel)
    const audio=document.querySelector('#b [data-peer] audio')
    return v.dataset.source==='camera'&&!v.hidden&&!v.paused&&v.readyState>=2&&
      v.srcObject?.getVideoTracks()[0]===window.remoteTrack&&!audio.paused&&audio.srcObject===window.audioMix
  },remote,{timeout:12000,polling:200})
  console.log('Camera resumed on the same receiver after a missing stop message')
  await page.locator('#a [data-action=leave]').click()
  await page.locator('#b [data-action=leave]').click()
  assert.deepEqual(errors,[])
  console.log('The same receiver resumed with camera and the original audio stream')
} finally {
  await browser.close()
}
