import { strict as assert } from 'node:assert'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { chromium } from 'playwright'
import { publish } from './publisher.mjs'

const lab = process.env.BW_RENDER_LAB
const binary = join(lab,'receiver','Blackwire.exe')
const events = async () => readFile(join(lab,'receiver','events.txt'),'utf8').catch(() => '')
const snapshot = () => receiver.evaluate(() => window.lab.snapshot())
let app, webview, receiver, edge, sender, phase, errors = 0

function step(name) {
  phase = name
  console.log(name)
}

async function open() {
  const server = createServer()
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
  const port = server.address().port
  await new Promise(resolve => server.close(resolve))
  app = spawn(binary,[],{stdio:'ignore',env:{
    ...process.env, WEBVIEW2_USER_DATA_FOLDER:join(lab,'profile'),
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port='+port
  }})
  for (let i=0;i<60;i++) {
    assert.equal(app.exitCode,null)
    try {
      webview = await chromium.connectOverCDP('http://127.0.0.1:'+port,{timeout:3500})
      break
    } catch { await wait(300) }
  }
  assert.ok(webview)
  for (let i=0;i<120;i++) {
    receiver = webview.contexts().flatMap(context => context.pages())
      .find(p => p.url() === 'https://blackwire.local/index.html')
    if (receiver) break
    await wait(250)
  }
  assert.ok(receiver)
  receiver.setDefaultTimeout(12000)
  receiver.on('pageerror',() => { errors++ })
  await receiver.waitForFunction(() => isSecureContext && !!window.lab)
  edge = await chromium.launch({channel:'msedge',headless:true})
  sender = await edge.newPage()
  sender.setDefaultTimeout(12000)
  sender.on('pageerror',() => { errors++ })
  await sender.setContent('<button>Publish</button>')
  await sender.evaluate(publish)
  await sender.click('button')
  await sender.waitForFunction(() => !!window.publisher)
}

async function measure(source, silence=false) {
  let start
  for (let i=0;i<90;i++) {
    await wait(250)
    const s = await snapshot()
    assert.equal(s.errors + errors,0)
    if (!s.played || s.ready < 2 || s.paused || s.muted || !s.samples || !s.duration || s.source !== source) continue
    if (source==='camera' && (!s.frames || !s.visual)) continue
    assert.ok(s.separate && s.audio === 1 && s.tracks === 1)
    if (!start) start = s
    const duration = s.duration-start.duration
    const diff = {
      playerMs:Math.round(1000*(s.time-start.time)),samples:s.samples-start.samples,
      packets:s.packets-start.packets,bytes:s.bytes-start.bytes,
      rms:Math.sqrt((s.energy-start.energy)/duration),frames:s.frames-start.frames
    }
    if (duration < 2.2 || diff.playerMs < 350 || !(diff.samples>0 && diff.bytes>0 && diff.packets>0)) continue
    if (source==='camera' && !(diff.frames > 0 && s.videoBytes > start.videoBytes)) continue
    console.log('Windows receive',JSON.stringify(diff))
    assert.ok(silence ? diff.rms < 0.0001 : diff.rms > 0.001)
    return
  }
  throw Error('Playback timeout')
}

async function test() {
  assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted')
  assert.equal(process.platform,'win32')
  step('Open disposable WebView2 and independent Edge publisher')
  await open()
  step('Start viewer and offer audio with an empty video transceiver')
  await receiver.click('[data-join=watch]')
  await receiver.locator('#media[data-mode=watch]').waitFor()
  const [hello] = await receiver.evaluate(() => window.lab.drain())
  assert.equal(hello.type,'hello')
  const session = {mode:'live',source:'none',session:randomUUID(),target:hello.session,exchange:randomUUID()}
  const deliver = message => receiver.evaluate(m => window.lab.receive(m),{...session,...message})
  const description = await sender.evaluate(() => window.publisher.offer())
  await deliver({type:'description',description})
  for (let i=0;i<100;i++) {
    const messages = await receiver.evaluate(() => window.lab.drain())
    if (messages.length) await sender.evaluate(m => window.publisher.accept(m),messages)
    if (['connected','completed'].includes((await snapshot()).ice)) break
    await wait(180)
  }
  const play = receiver.locator('[data-action=play]')
  if (await play.isVisible()) await play.click()
  step('Require active audio playback before any video frame')
  await measure('none')
  assert.equal((await snapshot()).frames,0)
  step('Mute only the synthetic sender')
  await sender.evaluate(() => window.publisher.mute(true))
  await wait(1600)
  await measure('none',true)
  step('Restore signal without restarting the peer')
  await sender.evaluate(() => window.publisher.mute(false))
  await wait(750)
  await measure('none')
  step('Add and remove a canvas stream while voice continues')
  await sender.evaluate(() => window.publisher.video(true))
  await deliver({type:'hello',source:'camera'})
  await measure('camera')
  await sender.evaluate(() => window.publisher.video(false))
  await deliver({type:'hello',source:'none'})
  await measure('none')
  step('Check native playback, receiver mute control and shutdown')
  assert.ok((await events()).includes('playing'))
  await receiver.click('[data-action=deafen]')
  assert.equal((await snapshot()).muted,true)
  await receiver.click('[data-action=deafen]')
  assert.equal((await snapshot()).muted,false)
  await receiver.click('[data-action=leave]')
  await receiver.locator('#media[data-mode=idle]').waitFor()
  assert.equal((await snapshot()).ice,'closed')
  assert.equal(await receiver.locator('[data-peer]').count(),0)
  assert.equal(await sender.evaluate(() => window.publisher.close()),'closed')
  assert.equal(errors,0)
  assert.doesNotMatch(await events(),/permission|screen/)
  console.log('PASS: Native WebView2 signaled playback. No sensor prompts. Both peers closed.')
}

const deadline = setTimeout(() => {
  console.error('Windows test timed out at',phase)
  app?.kill()
  process.exit(1)
},150000)
try {
  await test()
} catch (err) {
  console.error('Failed phase',phase,'type',err.name,'page errors',errors)
  console.error('Native events',(await events()).trim().split('\n').slice(0,12))
  if (receiver) console.error('Receiver',await snapshot().catch(() => null))
  if (sender) console.error('Publisher',await sender.evaluate(() => window.publisher?.state()).catch(() => null))
  process.exitCode = 1
} finally {
  await edge?.close().catch(() => {})
  await webview?.close().catch(() => {})
  app?.kill()
  clearTimeout(deadline)
}
