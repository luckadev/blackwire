import { strict as assert } from 'node:assert'

// Two authenticated Playwright pages, alone in the same room. Page a may present.
// A disposable CI browser supplies synthetic camera, microphone and display inputs.
// These checks require real browser RTP counters. They do not verify human perception.
const root = '.bw-media'
const peer = root + ' [data-peer]'
const timeout = 52000

function control(page, name) {
  return page.locator(root + ' [data-action="' + name + '"]')
}

async function enter(page, mode) {
  await page.locator(root + ' [data-join="' + mode + '"]').click({ timeout: 12000 })
  await page.locator(root + '[data-mode="' + mode + '"]').waitFor({ timeout: 15000 })
}

async function leave(page) {
  if (page.isClosed()) return
  const exit = control(page, 'leave')
  if (await exit.count()) await exit.click({ timeout: 5000 })
  await page.locator(root + '[data-mode="idle"]').waitFor({ timeout: 5000 })
}

async function progress(page, source, previous = 0) {
  const result = await page.waitForFunction(({ peer, source, previous }) => {
    const endpoint = document.querySelector(peer)
    if (endpoint?.dataset.state !== 'connected') return false
    const video = endpoint.querySelector('video')
    const data = endpoint.querySelector('output')?.dataset
    if (!video || video.dataset.source !== source || !data || video.paused) return false
    const audio = Number(data.audioBytes)
    const samples = Number(data.samples)
    const frames = Number(data.frames)
    const videoBytes = Number(data.videoBytes)
    const sent = Number(data.sent)
    if (!(audio > 0 && samples > 0)) return false
    if (source !== 'none' && !(videoBytes > 0 && frames > previous && video.videoWidth > 0)) return false
    return { audio, samples, frames, videoBytes, sent }
  }, { peer, source, previous }, { timeout, polling: 250 })
  try {
    return await result.jsonValue()
  } finally {
    await result.dispose()
  }
}

async function press(page, action, expected) {
  const button = control(page, action)
  await button.click()
  assert.equal(await button.getAttribute('aria-pressed'), String(expected))
}

export async function verifyMedia({ a, b }) {
  try {
    const started = performance.now()
    await enter(a, 'voice')
    await enter(b, 'voice')
    const voice = await Promise.all([progress(a, 'none'), progress(b, 'none')])
    assert.ok(voice.every(r => r.sent > 0 && r.frames === 0))
    console.log('Voice RTP in both directions, synthetic input', voice,
      'elapsed ms including startup and stats interval', Math.round(performance.now() - started))

    await press(a, 'mic', true)
    await press(a, 'mic', false)
    await press(b, 'deafen', true)
    assert.ok(await b.locator(peer + ' video').evaluate(el => el.muted))
    await press(b, 'deafen', false)
    assert.equal(await b.locator(peer + ' video').evaluate(el => el.muted), false)
    await press(a, 'ptt', true)
    await control(a, 'hold').focus()
    await a.keyboard.down('Space')
    try {
      assert.equal(await control(a, 'hold').textContent(), 'Microfone aberto')
    } finally {
      await a.keyboard.up('Space')
    }
    assert.equal(await control(a, 'hold').textContent(), 'Segure para falar')
    await press(a, 'ptt', false)

    // Exercise track replacement inside an established voice session.
    await control(a, 'camera').click()
    const upgraded = await progress(b, 'camera')
    console.log('Voice upgraded to camera, remote decode', upgraded)
    await control(a, 'camera').click()
    await progress(b, 'none')
    await leave(b)
    await a.locator(peer).waitFor({ state: 'detached', timeout: 12000 })
    await leave(a)

    // Reverse the order of entry. Both sides must receive audio and video.
    await enter(b, 'video')
    await enter(a, 'video')
    const cams = await Promise.all([progress(a, 'camera'), progress(b, 'camera')])
    console.log('Bidirectional video RTP, synthetic cameras', cams)

    await a.bringToFront()
    await control(a, 'screen').click()
    await a.locator(root + ' strong[data-source="screen"]').waitFor({ timeout: 15000 })
    const first = await progress(b, 'screen', cams[1].frames)
    const next = await progress(b, 'screen', first.frames)
    assert.ok(next.videoBytes > first.videoBytes)
    console.log('Display capture fixture, decoded frames after source change', next.frames - first.frames)
    await control(a, 'screen').click()
    await progress(b, 'none')
    assert.equal(await a.locator(root + ' .bw-peer:not([data-peer]) video').evaluate(el => el.srcObject === null), true)
    await Promise.all([leave(a), leave(b)])

    await enter(b, 'watch')
    assert.equal(await control(b, 'mic').count(), 0)
    assert.equal(await control(b, 'camera').count(), 0)
    await enter(a, 'live')
    const live = await progress(b, 'camera')
    assert.equal(live.sent, 0, 'Viewer must never publish RTP')
    await a.waitForFunction(peer => {
      const data = document.querySelector(peer + ' output')?.dataset
      return !!data && Number(data.sent) > 0 && Number(data.bytes) === 0
    }, peer, { timeout, polling: 250 })
    console.log('Presenter to viewer, one-way RTP', live)
    await leave(a)
    await b.locator(peer).waitFor({ state: 'detached', timeout: 12000 })
  } finally {
    await Promise.all([leave(a), leave(b)])
  }
}
