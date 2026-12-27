// Production media module and two WebRTC endpoints, with in-page signaling.
// Synthetic microphones. Only aggregate receiver counters leave the page.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'
import {chromium} from 'playwright'

const origin='https://blackwire.invalid/'
const browser=await chromium.launch({args:[
  '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',
  '--autoplay-policy=no-user-gesture-required'
]})
const page=await browser.newPage({serviceWorkers:'block'})
page.setDefaultTimeout(10000)
const errors=[]
page.on('pageerror',err=>errors.push(err.name))
const control=name=>page.locator('#a [data-action="'+name+'"]')

async function sample(){
  return page.evaluate(async()=>{
    const stats=await window.receiver.getStats()
    const inbound=[...stats.values()].find(r=>r.type==='inbound-rtp' && r.kind==='audio')
    if(inbound)return [inbound.totalAudioEnergy,inbound.totalSamplesDuration]
  })
}
async function level(seconds=1.3){
  const start=await sample()
  assert.ok(start)
  for(let i=0;i<60;i++){
    await delay(150)
    const end=await sample()
    if(end && end[1]-start[1]>=seconds)return Math.sqrt((end[0]-start[0])/(end[1]-start[1]))
  }
  throw Error('No inbound audio progress')
}

try{
  await page.route('**/*',async route=>{
    const url=route.request().url()
    if(url===origin)return route.fulfill({contentType:'text/html',
      body:'<!doctype html><meta charset="utf-8"><main id="a"></main><div id="b"></div><textarea></textarea>'})
    if(!url.startsWith(origin) || !/^[a-z]+\.js$/.test(url.slice(origin.length)))return route.abort()
    const body=await readFile(new URL('../../apps/web/'+url.slice(origin.length),import.meta.url),'utf8')
    return route.fulfill({contentType:'text/javascript',body})
  })
  await page.goto(origin)
  await page.evaluate(async()=>{
    const {createMedia}=await import('/media.js')
    const capture=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia=async options=>{
      const stream=await capture(options)
      window.localMic=stream.getAudioTracks()[0]
      return stream
    }
    const replace=RTCRtpSender.prototype.replaceTrack
    RTCRtpSender.prototype.replaceTrack=function(track){
      if(track?.kind==='audio' && track===window.localMic)window.micAudit?.push(['attach',track.enabled])
      return replace.call(this,track)
    }
    const Native=window.RTCPeerConnection
    window.RTCPeerConnection=class extends Native{
      constructor(config){
        super({...config,iceServers:[]})
        this.addEventListener('track',event=>{
          if(event.track.kind!=='audio')return
          setTimeout(()=>{
            if(document.querySelector('#b audio')?.srcObject?.getAudioTracks().includes(event.track))
              window.receiver=this
          },100)
        })
      }
    }
    const client=(userId,other)=>createMedia({
      userId,root:document.getElementById(userId),notify:()=>{},label:id=>id,
      send:async(_,msg)=>{
        if(userId==='a'&&msg.type==='hello')window.micAudit?.push(['hello',window.localMic.enabled])
        queueMicrotask(()=>window[other].receive(userId,structuredClone(msg)))
      }
    })
    window.senderCall=client('a','listenerCall')
    window.listenerCall=client('b','senderCall')
    await window.listenerCall.join('voice')
    await window.senderCall.join('voice')
  })
  await page.waitForFunction(()=>window.receiver?.connectionState==='connected')
  await delay(750)
  const speech=await level()
  console.log('Open mic RMS',speech)
  assert.ok(speech>0.001)
  async function check(name,open){
    await level(0.8)
    const rms=await level()
    console.log(name,'RMS',rms)
    if(open?rms<speech*0.12:rms>speech*0.05)errors.push(name)
  }
  for(const action of ['mic','ptt']){
    await control(action).focus()
    await page.keyboard.down('Enter')
    assert.equal(await control(action).getAttribute('aria-pressed'),'true')
    await page.keyboard.down('Enter')
    await page.keyboard.up('Enter')
    await check('Enter repeat on '+action,false)
    if(await control(action).getAttribute('aria-pressed')==='true')await control(action).click()
  }
  await control('ptt').click()
  await control('hold').focus()
  await page.keyboard.down('Space')
  await page.keyboard.press('Shift')
  await check('Shift release while holding Space',true)
  await control('mic').focus()
  await control('hold').focus()
  await page.keyboard.down('Space')
  await check('Space repeat after blur',false)
  await page.keyboard.up('Space')
  async function quietJoin(mode){
    await page.evaluate(async()=>{
      await window.senderCall.leave()
      await window.listenerCall.leave()
      window.receiver=null
      window.micAudit=[]
    })
    await page.locator('#a [data-voice=mode]').selectOption(mode)
    if(mode==='ptt')await page.locator('#a [data-voice=key]').selectOption('F8')
    await page.evaluate(async()=>{
      await window.listenerCall.join('voice')
      await window.senderCall.join('voice')
    })
    await page.waitForFunction(()=>window.receiver?.connectionState==='connected')
    await delay(1200)
    const [energy,duration]=await sample()
    const observed=await page.evaluate(()=>window.micAudit)
    console.log(mode,'from first sample',{energy,duration,observed})
    assert.ok(duration>0 && Math.sqrt(energy/duration)<speech*0.05)
    assert.deepEqual(observed,[['hello',false],['attach',false]])
  }

  await control('hold').focus()
  await page.keyboard.down('Space')
  await control('ptt').focus()
  await page.keyboard.down('Space')
  await page.keyboard.up('Space')
  await check('Repeated Space lands on mode switch',false)
  await quietJoin('muted')
  const audio=page.locator('#a details.bw-sound')
  await audio.locator('summary').click()
  await page.evaluate(()=>{
    const devices=navigator.mediaDevices
    const next=devices.getUserMedia
    devices.getUserMedia=async options=>{
      devices.getUserMedia=next
      await new Promise(resolve=>{window.acceptInput=resolve})
      return next(options)
    }
  })
  await audio.locator('[data-device=audioinput]').selectOption({index:1})
  await page.waitForFunction(()=>!!window.acceptInput)
  await control('mic').evaluate(button=>button.click())
  await check('Pending input does not open old muted microphone',false)
  if(await control('mic').getAttribute('aria-pressed')==='false')await control('mic').click()
  await page.evaluate(()=>window.acceptInput())
  await page.waitForFunction(()=>!document.querySelector('#a [data-device=audioinput]').hasAttribute('aria-busy'))
  await check('Switched microphone remains muted',false)
  await control('mic').click()
  await check('First explicit unmute',true)
  await page.evaluate(()=>{
    const devices=navigator.mediaDevices
    const next=devices.getUserMedia
    devices.getUserMedia=async()=>{
      devices.getUserMedia=next
      throw new DOMException('Test denial','NotAllowedError')
    }
  })
  await audio.locator('[data-device=audioinput]').selectOption({index:0})
  await page.waitForFunction(()=>!document.querySelector('#a [data-device=audioinput]').hasAttribute('aria-busy'))
  await check('Failed switch leaves previous input silent',false)
  assert.equal(await control('mic').getAttribute('aria-pressed'),'true')
  await quietJoin('ptt')
  await control('mic').focus()
  await page.keyboard.down('F8')
  await check('Chosen shortcut',true)
  await page.locator('textarea').focus()
  await page.keyboard.down('F8')
  await check('Typing cancels a held shortcut',false)
  await page.keyboard.up('F8')
  await page.keyboard.down('F8')
  await check('Typing blocks a new shortcut',false)
  await page.keyboard.up('F8')
  await control('hold').focus()
  await page.keyboard.down('F9')
  await check('Unassigned shortcut',false)
  await page.keyboard.up('F9')
  await page.keyboard.down('F8')
  await page.keyboard.press('Escape')
  await page.keyboard.down('F8')
  await check('Escape and repeat',false)
  await page.keyboard.up('F8')
  const box=await control('hold').boundingBox()
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
  await page.mouse.down()
  await page.keyboard.press('Shift')
  await check('Pointer press and unrelated key release',true)
  await page.mouse.move(0,0)
  await page.mouse.up()
  await check('Release outside button',false)
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
  await page.mouse.down()
  await page.mouse.down({button:'middle'})
  await page.mouse.up({button:'left'})
  await page.mouse.move(box.x+box.width/2+1,box.y+box.height/2)
  await check('Primary released while middle button stays down',false)
  await page.mouse.up({button:'middle'})
  await page.evaluate(async()=>{
    await window.senderCall.leave()
    await window.listenerCall.leave()
  })
  assert.equal(await page.locator('#a [data-voice=mode]').inputValue(),'ptt')
  assert.equal(await page.locator('#a [data-voice=key]').inputValue(),'F8')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
