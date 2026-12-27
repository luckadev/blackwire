// Synthetic cameras only. No image, signal payload or source identifier leaves the page.
import {strict as assert} from 'node:assert'
import {setTimeout as wait} from 'node:timers/promises'

function detect(phone) {
  const player=document.querySelector(phone?'video[aria-label="Prévia local"]':'[data-peer] video')
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const record={start:performance.now()}
  let enabled=true, previous, handle
  function hit(key) {
    if (enabled && !(key in record)) {
      record[key]=performance.now()
      window.reportSwitch(key)
    }
  }
  function frame(now,meta) {
    if(!enabled)return
    if(!player.hidden&&player.videoWidth&&player.readyState>=2) {
      ctx.drawImage(player,0,0,1,1)
      const [r,g,b]=ctx.getImageData(0,0,1,1).data
      ctx.clearRect(0,0,1,1)
      const tone=r>g+45&&r>b+45?1:b>g+45&&b>r+45?2:0
      if(tone&&!previous){previous=tone;hit('baseline')}
      if(tone&&tone!==previous&&!record.changed) {
        hit('changed')
        if(Number.isFinite(meta.receiveTime))record.fromReceipt=now-meta.receiveTime
        if(Number.isFinite(meta.processingDuration))record.decoding=meta.processingDuration*1000
      }
    }
    handle=player.requestVideoFrameCallback(frame)
  }
  handle=player.requestVideoFrameCallback(frame)
  const listeners=new AbortController()
  const nativeGum=navigator.mediaDevices.getUserMedia
  const nativeSwap=RTCRtpSender.prototype.replaceTrack
  const observe=new MutationObserver(()=>{
    if(player.hidden)hit('hidden')
    else if(record.hidden)hit('visible')
  })
  if(phone){
    document.addEventListener('click',event=>{
      if(event.target.closest('[data-action=flip-camera],[data-action=switch-camera]')) hit('click')
    },{capture:true,signal:listeners.signal})
    navigator.mediaDevices.getUserMedia=function(config){
      const capture=nativeGum.call(this,config)
      if(config.video&&record.click){
        hit('request')
        capture.then(()=>hit('captured'),()=>hit('refused'))
      }
      return capture
    }
    RTCRtpSender.prototype.replaceTrack=function(track){
      const event=record.click&&(track?.kind==='video'?'attached':!track&&this.track?.kind==='video'?'detached':null)
      const change=nativeSwap.call(this,track)
      if(event)change.then(()=>hit(event),()=>hit('failed'))
      return change
    }
  } else observe.observe(player,{attributes:true,attributeFilter:['hidden']})
  const peer=window.labPeer()
  let baseline, timeout
  async function poll(){
    if(!enabled)return
    const stats=await peer.getStats()
    const video=Array.from(stats.values()).find(r=>r.kind==='video'&&r.type===(phone?'outbound-rtp':'inbound-rtp'))
    if(video){
      if(phone ? !record.attached : !record.visible)baseline=video
      if(baseline&&baseline.id===video.id){
        if(phone&&record.attached) {
          if(video.framesEncoded>baseline.framesEncoded)hit('encoded')
          if(video.framesSent>baseline.framesSent)hit('sent')
        } else if(!phone&&record.visible) {
          if(video.framesReceived>baseline.framesReceived)hit('received')
          if(video.framesDecoded>baseline.framesDecoded)hit('decoded')
        }
      }
    }
    if(enabled)timeout=setTimeout(poll,130)
  }
  poll()
  window.markerCheck=()=>({base:previous||0,moved:!!record.changed})
  window.endMarkerCheck=()=>{
    enabled=false
    clearTimeout(timeout)
    listeners.abort()
    player.cancelVideoFrameCallback(handle)
    observe.disconnect()
    if(phone) {
      navigator.mediaDevices.getUserMedia=nativeGum
      RTCRtpSender.prototype.replaceTrack=nativeSwap
    }
    return {receiveToCallbackMs:Math.round(record.fromReceipt??-1),decodeMs:Math.round(record.decoding??-1),
      localBeforeRequestMs:phone?Math.round(record.request-record.click):undefined,
      localCaptureWaitMs:phone?Math.round(record.captured-record.request):undefined,
      localAttachMs:phone?Math.round(record.attached-record.captured):undefined,
      localVisibleAfterCaptureMs:phone?Math.round(record.changed-record.captured):undefined}
  }
}

export async function switchTiming(pages,change){
  assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted')
  const events=[{},{}]
  await Promise.all(pages.map(async (p,i)=>{
    await p.exposeFunction('reportSwitch',key=>{
      if(/^(click|request|detached|captured|refused|attached|failed|encoded|sent|received|decoded|baseline|changed|visible|hidden)$/.test(key))events[i][key]=performance.now()
    })
    await p.evaluate(detect,i===1)
  }))
  try{
    await Promise.all(pages.map(p=>p.waitForFunction(()=>window.markerCheck().base,null,{timeout:10000})))
    const codes=await Promise.all(pages.map(p=>p.evaluate(()=>window.markerCheck().base)))
    assert.ok(codes[0]&&codes[0]===codes[1])
    const note=()=>{events[1].consentTap=performance.now()}
    await change(pages[1],note)
    await Promise.all(pages.map(p=>p.waitForFunction(()=>window.markerCheck().moved,null,{timeout:15000})))
    // Let the final polling sample and async browser bindings drain.
    await wait(400)
    assert.ok(events[1].click && events[1].request && events[1].captured && events[1].attached)
    assert.ok(events[0].changed>events[1].click && events[1].changed>events[1].click)
  } finally {
    const local=await Promise.all(pages.map(p=>p.evaluate(()=>window.endMarkerCheck())))
    const timeline=events.map(obj=>Object.fromEntries(Object.entries(obj).filter(([k])=>k!=='baseline').map(([key,time])=>[key,Math.round(time-events[1].click)])))
    console.log('Camera markers at baseline',events.map(e=>Boolean(e.baseline)))
    console.log('Switch observer ms from Android click, Chromium then Android',JSON.stringify(timeline))
    console.log('Local durations in ms (-1 unavailable)',JSON.stringify(local))
  }
}
