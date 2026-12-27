// Only this disposable lab, with an explicit, visible Android chooser.
// No screenshots, UI dumps in logs, changes to AppOps or pregranted display access.
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'

export async function realDisplay({a,b,pkg,androidAsync,phase,sample,projectionPrompt,projectionIdle,snapshot,grants}){
  const env=process.env
  assert.equal(env.RUNNER_ENVIRONMENT,'github-hosted')
  assert.equal(env.GITHUB_ACTIONS,'true')
  assert.equal(env.GITHUB_REPOSITORY,'luckadev/blackwire')
  assert.equal(env.GITHUB_ACTOR,'luckadev')
  assert.equal(env.GITHUB_EVENT_NAME,'push')
  assert.equal(env.GITHUB_REF,'refs/heads/qa/projection-system-stop')
  assert.equal(env.GITHUB_RUN_ATTEMPT,'1')
  assert.equal(env.BW_PATTERNS,'0')
  assert.equal(pkg,'io.github.luckadev.blackwire.medialab.test')
  assert.equal(b.url(),'https://appassets.androidplatform.net/index.html')
  assert.equal(new URL(a.url()).origin,'http://127.0.0.1:4123')
  const sh=(...args)=>androidAsync('shell',...args)
  assert.equal((await sh('getprop','ro.kernel.qemu')).trim(),'1')
  assert.equal((await sh('getprop','ro.build.version.sdk')).trim(),'36')
  const empty=(await sh('dumpsys','account')).match(/Accounts:\s*\d+/g)
  assert.ok(empty?.length&&empty.every(line=>/:\s*0$/.test(line)))
  const sys='com.android.systemui'
  const focus=async (system,popup=false)=>{
    const lines=(await sh('dumpsys','window')).split('\n')
    const component=system?/com\.android\.systemui\/[.\w]*MediaProjectionPermissionActivity\b/:
      /io\.github\.luckadev\.blackwire\.medialab\.test\/[.\w]*MainActivity\b/
    return lines.some(l=>l.includes('mFocusedApp=')&&component.test(l))&&
      lines.some(l=>l.includes('mCurrentFocus=')&&(l.includes(system?sys:pkg)||(system&&popup&&l.includes('PopupWindow'))))
  }
  const ui=async (system,popup=false)=>{
    const file='/sdcard/bw-projection-controls.xml'
    assert.ok(await focus(system,popup))
    try {
      await sh('uiautomator','dump',file)
      const xml=await androidAsync('exec-out','cat',file)
      const attr=(n,key)=>n.match(new RegExp(' '+key+'="([^"]*)"'))?.[1]||''
      return (xml.match(/<node [^>]+>/g)||[]).filter(n=>attr(n,'package')===(system?sys:pkg))
        .map(n=>({label:attr(n,'text').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').trim().toLowerCase(),
          id:attr(n,'resource-id'),kind:attr(n,'class'),active:attr(n,'enabled')==='true',
          click:attr(n,'clickable')==='true',rect:attr(n,'bounds')}))
    }finally{await sh('rm','-f',file)}
  }
  const tap=async (node,system,popup=false)=>{
    assert.ok(node?.active)
    const m=node.rect.match(/^\[(\d+),(\d+)\]\[(\d+),(\d+)\]$/)
    assert.ok(m)
    const [,l,t,r,bottom]=m.map(Number)
    assert.ok(r>l&&bottom>t&&await focus(system,popup))
    await sh('input','tap',String((l+r)>>1),String((t+bottom)>>1))
    await wait(700)
  }
  const select=async()=>{
    for(let i=0;i<40&&!(await focus(true));i++)await wait(300)
    const whole=n=>/^(entire screen|share entire screen|your entire screen)$/.test(n.label)
    const app=n=>/^(a single app|single app|one app|share one app)$/.test(n.label)
    const label=n=>n.label.includes('blackwire a6')
    const button=n=>n.click&&n.active&&/^(start|start now|share screen|share|share entire screen)$/.test(n.label)&&
      (n.id==='android:id/button1'||n.kind==='android.widget.Button')
    let nodes=await ui(true)
    const mode=nodes.find(n=>(n.kind==='android.widget.Spinner'||n.id===sys+':id/screen_share_mode_options'||n.id===sys+':id/screen_share_mode_spinner')&&n.active&&n.click)
    console.log('Official chooser flags: app name, single, entire, spinner, confirm',
      nodes.some(label),nodes.some(app),nodes.some(whole),!!mode,nodes.some(button))
    assert.ok(nodes.some(label))
    if(!nodes.some(whole)){
      assert.ok(nodes.some(app)&&mode)
      phase('Choose Entire screen on the clean Android 16 emulator')
      await tap(mode,true)
      const choices=await ui(true,true)
      const target=choices.filter(n=>whole(n)&&n.active)
      console.log('Picker verified app and entire choices',choices.some(app),target.length)
      assert.ok(target.length===1&&choices.some(app))
      await tap(target[0],true,true)
      nodes=await ui(true)
    }
    phase('Require a selected Entire screen and the lab app name before confirming')
    console.log('Picker validated lab heading, selected entire, confirm',nodes.some(label),nodes.some(whole)&&!nodes.some(app),nodes.some(button))
    assert.ok(nodes.some(label)&&nodes.some(whole)&&!nodes.some(app))
    const buttons=nodes.filter(button)
    assert.equal(buttons.length,1)
    await tap(buttons[0],true)
  }
  async function marker(color){
    const ready=await b.evaluate(async color=>{
      let m=document.getElementById('lab-pattern')
      if(!m){
        m=document.createElement('div')
        m.id='lab-pattern'
        document.body.append(m)
      }
      Object.assign(m.style,{position:'fixed',inset:'20%',pointerEvents:'none',zIndex:'2147483647',backgroundColor:color})
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const box=m.getBoundingClientRect()
      return !document.hidden&&!document.querySelector('dialog[open]')&&box.width>innerWidth*0.48&&
        box.height>innerHeight*0.48&&getComputedStyle(m).backgroundColor===color
    },color)
    assert.ok(ready)
  }
  async function color(index){
    await a.waitForFunction(index=>{
      const v=document.querySelector('[data-peer] video[data-source=screen]')
      if(!v||v.hidden||v.paused||v.readyState<2||!v.videoWidth||!v.videoHeight)return false
      const c=document.createElement('canvas')
      c.width=c.height=1
      const ctx=c.getContext('2d')
      ctx.drawImage(v,Math.floor(v.videoWidth/2),Math.floor(v.videoHeight/2),1,1,0,0,1,1)
      const rgb=ctx.getImageData(0,0,1,1).data
      return rgb[index]>180&&rgb[2-index]<70&&rgb[1]<70
    },index,{polling:200,timeout:16000})
  }
  const active=async()=>{
    const projection=await sh('dumpsys','media_projection')
    const services=await sh('dumpsys','activity','services',pkg)
    const owns=projection.includes('('+pkg+',')
    const service=services.split('\n').some(l=>l.includes('ServiceRecord{')&&l.includes(pkg+'/')&&l.includes('ProjectionService'))
    console.log('Lab owns the projection, service present',owns,service)
    assert.ok(owns&&service)
    assert.deepEqual(grants(),[true,false])
  }

  // Only use the foreground SystemUI status chip while the test app owns
  // the projection. Never send screen coordinates calculated by guessing.
  async function systemNodes(allWindows){
    const file='/sdcard/bw-android-stop.xml'
    try {
      await sh('uiautomator','dump',...(allWindows?['--windows']:[]),file)
      const xml=await androidAsync('exec-out','cat',file)
      const attr=(n,key)=>n.match(new RegExp(' '+key+'="([^"]*)"'))?.[1]||''
      const raw=xml.match(/<node [^>]+>/g)||[]
      // A regular dump reads UiAutomation.getRootInActiveWindow().
      if(!allWindows)assert.ok(raw.length&&attr(raw[0],'package')===sys)
      return raw.filter(n=>attr(n,'package')===sys)
        .map(n=>({label:attr(n,'text').trim().toLowerCase(),id:attr(n,'resource-id'),
          active:attr(n,'enabled')==='true',click:attr(n,'clickable')==='true',rect:attr(n,'bounds')}))
    }finally{await sh('rm','-f',file)}
  }
  async function pressSystem(node,isDialog){
    const m=node?.rect.match(/^\[(\d+),(\d+)\]\[(\d+),(\d+)\]$/)
    assert.ok(m&&node.active)
    const [,l,t,r,bottom]=m.map(Number)
    assert.ok(r>l&&bottom>t)
    await active()
    if(isDialog){
      const wm=await sh('dumpsys','window')
      const focused=wm.split('\n').find(l=>l.includes('mCurrentFocus='))
      // Window titles may be opaque. Resolve its token to the WM owner,
      // then verify the actual active accessibility window a second time.
      const token=focused?.match(/mCurrentFocus=Window\{([a-f0-9]+)\s/i)?.[1]
      const entries=wm.split(/\n\s*Window #\d+ Window\{/).slice(1)
      const owner=token&&entries.find(section=>section.startsWith(token+' '))
      const packageName=owner?.match(/mOwnerUid=\d+[^\n]* package=([\w.]+)/)?.[1]
      console.log('Focus token, owner known, owner is SystemUI',!!token,!!packageName,packageName===sys)
      if(packageName)assert.equal(packageName,sys)
      const current=await systemNodes(false)
      assert.ok(current.some(n=>['stop sharing screen?','stop sharing?','stop sharing your screen?'].includes(n.label)))
      const actions=current.filter(n=>n.active&&n.click&&n.label==='stop sharing')
      assert.equal(actions.length,1)
      assert.equal(actions[0].id,node.id)
      assert.equal(actions[0].rect,node.rect)
      await active()
    }else assert.ok(await focus(false))
    await sh('input','tap',String((l+r)>>1),String((t+bottom)>>1))
    await wait(900)
  }
  async function revoke(){
    phase('Locate the official SystemUI screen-sharing chip on a clean emulator')
    assert.ok(await focus(false))
    const nodes=await systemNodes(true)
    const chips=nodes.filter(n=>n.active&&n.id.startsWith(sys+':id/')&&
      /:id\/ongoing_activity_chip(?:_primary|_secondary|_background|_icon|_time)?$/.test(n.id))
    const known=nodes.filter(n=>/:id\/\w*(?:ongoing_activity|share_screen|screen_share|projection|cast_chip|recording_chip)\w*$/.test(n.id))
    console.log('Known SystemUI chip view types',Array.from(new Set(known.map(n=>n.id.split('/')[1]))).slice(0,18))
    const clickable=chips.filter(n=>n.click)
    console.log('SystemUI, chip nodes, clickable chip nodes',nodes.length>0,chips.length,clickable.length)
    const roots=chips.filter(n=>/:id\/ongoing_activity_chip(?:_primary|_secondary)?$/.test(n.id))
    const icons=chips.filter(n=>n.id.endsWith('_icon'))
    const buttons=clickable.length===1?clickable:roots.length?roots:icons
    assert.equal(buttons.length,1)
    await pressSystem(buttons[0],false)
    phase('Confirm Stop sharing in the Android SystemUI dialog')
    const dialog=await systemNodes(false)
    console.log('SystemUI has a positive stop control',dialog.some(n=>n.id==='android:id/button1'&&n.active))
    const title=dialog.some(n=>['stop sharing screen?','stop sharing?','stop sharing your screen?'].includes(n.label))
    const confirm=dialog.filter(n=>n.active&&n.click&&n.label==='stop sharing')
    console.log('SystemUI dialog, stop heading, actions',dialog.length>0,title,confirm.length)
    assert.ok(title&&confirm.length===1)
    await pressSystem(confirm[0],true)
  }
  const share=b.locator('#media [data-action=screen]')
  try{
    phase('Require isolated lab accounts, voice, idle system and visible Android test target')
    await projectionIdle()
    assert.ok((await snapshot(a)).route==='relay'&&(await snapshot(b)).route==='relay')
    await marker('rgb(255, 0, 0)')
    await share.click()
    await projectionPrompt(true)
    phase('Read the official Android system picker for BLACKWIRE A6')
    await select()
    phase('Wait for a native projection on the same Android session')
    await b.waitForFunction(()=>document.querySelector('[data-action=screen]')?.textContent==='Parar transmissão da tela',
      null,{polling:200,timeout:17000})
    await active()
    assert.ok(await b.evaluate(()=>{
      window.shareTrack=window.labPeer()?.getSenders().find(s=>s.track?.kind==='video')?.track
      return window.shareTrack?.readyState==='live'&&window.shareTrack.enabled&&
        !document.querySelector('video[aria-label="Prévia local"]')?.srcObject
    }))
    phase('Require red from the projected emulator display in peer video')
    await color(0)
    const before=await snapshot(a)
    await marker('rgb(0, 0, 255)')
    phase('Require blue in Chromium, incremental decoded frames, voice and the native service')
    await color(2)
    await wait(600)
    const after=await snapshot(a)
    assert.ok(after.frames>before.frames&&after.videoBytes>before.videoBytes)
    console.log('Real Android screen, decoded color transition, frames and bytes',after.frames-before.frames,after.videoBytes-before.videoBytes)
    assert.ok((await sample()).every(s=>s.rms>0.001))
    await active()
    phase('Open the remote display full screen before revoking')
    await a.locator('[data-peer] [data-action=fullscreen]').click()
    await a.waitForFunction(()=>document.fullscreenElement===document.querySelector('[data-peer] video'))
    await revoke()
    phase('Verify the Android stop clears remote video and exits full screen')
    await a.waitForFunction(()=>{
      const v=document.querySelector('[data-peer] video')
      return v&&v.dataset.source==='none'&&v.hidden&&!v.getClientRects().length&&
        !v.srcObject&&v.paused&&v.readyState===0&&document.fullscreenElement!==v&&document.pictureInPictureElement!==v
    },null,{polling:200,timeout:16000})
    await b.waitForFunction(()=>window.shareTrack.readyState==='ended'&&
      !window.labPeer().getSenders().some(s=>s.track?.kind==='video'))
    for(const p of [a,b])assert.ok(await p.evaluate(()=>window.labPeer()===window.sharePeer))
    await projectionIdle()
    assert.ok((await sample()).every(s=>s.rms>0.001))
    console.log('PASS: official Android projection reached Chromium. SystemUI revoked it, cleared full screen and preserved bidirectional audio.')
  } finally {
    await b.evaluate(()=>document.getElementById('lab-pattern')?.remove()).catch(()=>{})
  }
}
