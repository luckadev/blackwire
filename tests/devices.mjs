import {strict as assert} from 'node:assert'

// Only used with Chromium synthetic inputs on a disposable server. Keep handles
// in the test page and read lifecycle flags, never labels, IDs or raw samples.
export async function checkMeter(page) {
  await page.evaluate(() => {
    const devices=navigator.mediaDevices
    const capture=devices.getUserMedia.bind(devices)
    const inputs=[]
    devices.getUserMedia=async options => {
      const stream=await capture(options)
      inputs.push(...stream.getAudioTracks())
      return stream
    }
    window.micTrackStates = () => inputs.map(track=>[track.readyState,track.enabled])
  })
  const panel = page.locator('#media details.bw-sound')
  await panel.locator('summary').click()
  await page.waitForFunction(()=>document.querySelector('#media details.bw-sound').open)
  assert.deepEqual(await page.evaluate(()=>window.micTrackStates()),[])
  const desktop=page.viewportSize()
  const entry=page.locator('#media [data-voice=mode]')
  await entry.selectOption('ptt')
  for(const width of [320,390,768,1280]) {
    await page.setViewportSize({width,height:844})
    assert.ok(await page.locator('#media .bw-entry').evaluate(row=>
      row.scrollWidth<=row.clientWidth+1 && row.getBoundingClientRect().right<=innerWidth+1 &&
      [...row.querySelectorAll('select')].length===2 && [...row.querySelectorAll('select')].every(s=>s.offsetWidth>0)))
  }
  await entry.selectOption('')
  for(const width of [390,768,1280]) {
    await page.setViewportSize({width,height:844})
    assert.ok(await panel.evaluate(p=>p.scrollWidth <= p.clientWidth+1 && p.getBoundingClientRect().right <= innerWidth+1))
    assert.ok(await page.locator('#media').evaluate(p=>p.scrollWidth <= p.clientWidth+1))
  }
  await page.setViewportSize(desktop)
  const button=panel.locator('[data-action=test-mic]')
  const requests=[]
  const audit=req=>{ if(req.url().endsWith('/rpc/signal')) requests.push(req.method()) }
  page.on('request',audit)
  try {
    await button.click()
    await panel.getByText('Sinal detectado').waitFor({timeout:10000})
    assert.ok(await panel.locator('meter').evaluate(el=>el.value>0))
    await button.click()
    assert.deepEqual(await page.evaluate(()=>window.micTrackStates().map(t=>t[0])),['ended'])
    await button.click()
    await panel.getByText('Sinal detectado').waitFor({timeout:10000})
    await panel.locator('summary').click()
    await page.waitForFunction(()=>window.micTrackStates().every(([s])=>s==='ended'))
    // Permission can resolve after cancellation. Discard the late stream before metering.
    await panel.locator('summary').click()
    await page.evaluate(()=>{
      const devices=navigator.mediaDevices
      const capture=devices.getUserMedia.bind(devices)
      devices.getUserMedia=async options=>{
        const stream=await capture(options)
        await new Promise(resolve=>{window.endPrompt=resolve})
        return stream
      }
      window.restoreCapture=()=>{devices.getUserMedia=capture}
    })
    await button.click()
    await page.waitForFunction(()=>!!window.endPrompt)
    await button.click()
    await page.evaluate(()=>{window.endPrompt();window.restoreCapture()})
    await page.waitForFunction(()=>window.micTrackStates().every(([s])=>s==='ended'))
    await panel.locator('summary').click()
    assert.deepEqual(requests,[])
    console.log('Local microphone meter · nonzero synthetic signal, stopped on demand, on collapse and after late permission, no signaling')
  } finally {
    page.off('request',audit)
  }
}

export async function checkSwitch(page) {
  const panel = page.locator('#media details.bw-sound')
  const input = panel.locator('[data-device=audioinput]')
  await panel.locator('summary').waitFor({state:'visible',timeout:7000})
  await panel.locator('summary').click()
  await input.waitFor({state:'visible',timeout:6000})
  assert.ok(await input.locator('option').count()>=2,'No concrete audio input offered by test browser')
  const previous=await page.evaluate(()=>window.micTrackStates().length)
  await input.selectOption({index:1})
  await page.waitForFunction(n=>{
    const states=window.micTrackStates()
    return states.length===n+1 && states.at(-2)[0]==='ended' &&
      states.at(-1)[0]==='live' && states.at(-1)[1]===false
  },previous,{timeout:10000})
  assert.equal(await page.locator('[data-action=mic]').getAttribute('aria-pressed'),'true')
  const output=panel.locator('[data-device=audiooutput]')
  if(await output.isVisible()) {
    await output.selectOption({index:1})
    await page.waitForFunction(()=>{
      const v=document.querySelector('#media [data-peer] audio')
      return v && !!v.sinkId && !v.muted
    },undefined,{timeout:8000})
    await panel.locator('[data-action=default-output]').click()
    await page.waitForFunction(()=>{
      const v=document.querySelector('#media [data-peer] audio')
      return v && !v.sinkId && !v.muted
    },undefined,{timeout:8000})
    console.log('Remote media routed to a synthetic output and back to system default')
  } else console.log('No alternate authorized audio output on this runner')
  await panel.locator('summary').click()
  console.log('Live voice sender replaced microphone, previous track ended and mute remained set')
}
