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
  const panel = page.locator('#media details')
  await panel.locator('summary').click()
  await page.waitForFunction(()=>document.querySelector('#media details').open)
  assert.deepEqual(await page.evaluate(()=>window.micTrackStates()),[])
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
    assert.deepEqual(requests,[])
    console.log('Local microphone meter · nonzero synthetic signal, stopped twice, no signaling')
  } finally {
    page.off('request',audit)
  }
}

export async function checkSwitch(page) {
  const panel = page.locator('#media details')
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
      const v=document.querySelector('#media [data-peer] video')
      return v && !!v.sinkId && !v.muted
    },undefined,{timeout:8000})
    await panel.locator('[data-action=default-output]').click()
    await page.waitForFunction(()=>{
      const v=document.querySelector('#media [data-peer] video')
      return v && !v.sinkId && !v.muted
    },undefined,{timeout:8000})
    console.log('Remote media routed to a synthetic output and back to system default')
  } else console.log('No alternate authorized audio output on this runner')
  await panel.locator('summary').click()
  console.log('Live voice sender replaced microphone, previous track ended and mute remained set')
}
