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
      send:async(_,msg)=>{queueMicrotask(()=>window[other].receive(userId,structuredClone(msg)))}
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
  assert.deepEqual(errors,[])
}finally{await browser.close()}
