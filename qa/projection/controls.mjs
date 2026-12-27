// Local control regression. The lab with two clients verifies WebRTC transport.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'

const origin='https://appassets.androidplatform.net'
const modules=['media','camera','quality','projection','audio']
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
} finally {
  await browser.close()
}
