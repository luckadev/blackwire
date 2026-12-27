import {observeContinuity} from './continuity.mjs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'

// Run exclusively in the disposable Android lab. Only aggregate counters leave
// the test pages. No frames, device names, IP addresses or user data.
async function emulatorClock(){
  try {
    const pids=execFileSync('pgrep',['-x','qemu-system-x86'],{encoding:'utf8'}).trim()
    if(!/^\d+$/.test(pids))return
    const ticks=Number(execFileSync('getconf',['CLK_TCK'],{encoding:'utf8'}))
    const row=await readFile('/proc/'+pids+'/stat','utf8')
    const fields=row.slice(row.lastIndexOf(')')+2).split(' ')
    return {started:fields[19],seconds:(Number(fields[11])+Number(fields[12]))/ticks}
  }catch{return undefined}
}

export async function receiveExperiment(a,b,readPair){
  const toggle='[data-peer] [data-action=receive-video]'
  for(const page of [a,b])await page.evaluate(()=>{
    const pc=window.labPeer()
    const video=pc.getSenders().find(s=>s.track?.kind==='video')
    window.receiverProbe={pc,video,track:video.track,audio:document.querySelector('[data-peer] audio').srcObject}
  })
  async function check(page,pausedReceiver,pausedSender){
    const state=await page.evaluate(()=>{
      const {pc,video,track,audio}=window.receiverProbe
      const player=document.querySelector('[data-peer] video')
      return {
        same:pc===window.labPeer()&&pc.connectionState==='connected'&&
          video.track===track&&track.readyState==='live'&&track.enabled&&
          document.querySelector('[data-peer] audio').srcObject===audio,
        detached:player.paused&&player.hidden&&!player.srcObject,
        active:video.getParameters().encodings.some(e=>e.active!==false),
        choice:document.querySelector('[data-peer] [data-action=receive-video]').dataset.receive
      }
    })
    assert.ok(state.same)
    assert.equal(state.detached,pausedReceiver)
    assert.equal(state.active,!pausedSender)
    assert.equal(state.choice,pausedReceiver?'paused':'active')
  }
  async function windowStats(stage,paused=false){
    await delay(2400)
    await check(a,false,paused)
    await check(b,paused,false)
    const cpu=await emulatorClock(),start=await readPair(),time=performance.now()
    await delay(12000)
    const end=await readPair(),wall=performance.now()-time,after=await emulatorClock()
    const rows=end.map((s,i)=>{
      const d=k=>s[k]-start[i][k]
      return {frames:d('frames'),payload:d('videoBytes'),samples:d('samples'),ms:Math.round(1000*d('duration')),
        playerMs:Math.round(1000*d('clock')),rms:Math.sqrt(d('energy')/d('duration'))}
    })
    const cpuSeconds=cpu&&after&&cpu.started===after.started?Number((after.seconds-cpu.seconds).toFixed(2)):null
    console.log('Receiver trial',JSON.stringify({stage,wallMs:Math.round(wall),cpuSeconds,chromium:rows[0],android:rows[1]}))
    assert.ok(rows.every(r=>r.samples>0&&r.ms>2200&&r.playerMs>1400&&r.rms>0.001))
    assert.ok(end.every(r=>r.playing&&r.route==='relay'))
    assert.ok(rows[0].frames>0&&rows[0].payload>0&&end[0].visual)
    if(paused)assert.ok(rows[1].frames===0&&rows[1].payload===0&&!end[1].visual)
    else assert.ok(rows[1].frames>0&&rows[1].payload>0&&end[1].visual)
    await check(a,false,paused)
    await check(b,paused,false)
  }
  await windowStats('preview')
  await b.click('[data-action=preview]')
  await windowStats('no-preview')
  await b.click(toggle)
  await b.locator('[data-receive=paused]').waitFor({timeout:12000})
  await windowStats('no-preview-paused',true)
  await b.click(toggle)
  await b.locator('[data-receive=active]').waitFor({timeout:12000})
  await b.waitForFunction(()=>document.querySelector('[data-peer] video').readyState>=2,null,{timeout:12000})
  await windowStats('no-preview-restored')
  await b.click('[data-action=preview]')
  await windowStats('preview-restored')
  console.log('PASS: receiver pause, uninterrupted audio and return on original tracks')

  // Keep the Android camera at 12 fps and the preview visible. Exercise
  // each sender, including restoration without a track change.
  const button='[data-peer] [data-action=limit-video]'
  async function toggleRate(page,low){
    await page.click(button)
    await page.locator('[data-rate='+(low?'limited':'normal')+']').waitFor({timeout:12000})
  }
  async function rateWindow(stage,limited){
    await delay(2400)
    await check(a,false,false)
    await check(b,false,false)
    const snapshot=page=>page.evaluate(async()=>{
      const {video}=window.receiverProbe
      const config=video.getParameters().encodings
      const row=[...(await video.getStats()).values()].find(r=>r.type==='outbound-rtp'&&r.kind==='video')
      return {time:row.timestamp,frames:row.framesEncoded,bytes:row.bytesSent,cap:config[0].maxFramerate??null}
    })
    const start=await snapshot(a)
    const [desktop,device]=await observeContinuity([a,b])
    const end=await snapshot(a)
    const out=await snapshot(b)
    const fps=1000*(end.frames-start.frames)/(end.time-start.time)
    const {wallMs,decoded,dropped,freezes,frozenMs,playoutMs,videoBytes}=device.total
    console.log('Receiver rate',JSON.stringify({stage,fps,cap:end.cap,reverseCap:out.cap,wallMs,decoded,
      dropped,freezes,frozenMs,playoutMs,videoBytes,sizes:device.sizes,reverseFrames:desktop.total.decoded}))
    assert.ok(fps>0 && end.bytes>start.bytes && (!limited || fps<=13))
    assert.equal(start.cap,limited?12:null)
    assert.equal(end.cap,start.cap)
    assert.equal(out.cap,limited?12:null)
    await check(a,false,false)
    await check(b,false,false)
  }
  await rateWindow('original',false)
  await toggleRate(b,true)
  await toggleRate(a,true)
  await rateWindow('limited',true)
  await toggleRate(a,false)
  await toggleRate(b,false)
  await rateWindow('restored',false)
  console.log('PASS: negotiated and restored video rate in both directions')
}
