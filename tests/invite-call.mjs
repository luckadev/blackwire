import { strict as assert } from 'node:assert'
import { setTimeout as delay } from 'node:timers/promises'

async function enterVoice(page) {
  await page.click('[data-join=voice]')
  await page.locator('#media[data-mode=voice]').waitFor()
}

// Allow a full announcement interval. Require audible synthetic input and
// growing inbound RTP at both endpoints, independent of the UI labels.
async function bilateral(pages) {
  const deadline = performance.now() + 45000
  let first
  while (performance.now() < deadline) {
    const now = await Promise.all(pages.map(p => p.evaluate(() => window.inboundAudio())))
    if (!now.every(r => r?.packets > 0 && r.bytes > 0)) {
      first = undefined
    } else if (!first) {
      first = now
    } else {
      const delta = now.map((r, i) => ({
        packets: r.packets - first[i].packets,
        bytes: r.bytes - first[i].bytes,
        seconds: r.duration - first[i].duration,
        energy: r.energy - first[i].energy
      }))
      if (delta.every(d => d.packets > 0 && d.bytes > 0 && d.seconds >= 1 &&
          Math.sqrt(d.energy / d.seconds) > 0.0001)) {
        console.log('Active call invite: bilateral audio RTP', delta)
        return
      }
    }
    await delay(200)
  }
  assert.fail('Invite during active call: no bilateral audio RTP within 45 seconds')
}

// Two friends. The owner is alone in the newly created Estudo group.
export async function verifyInviteCall({ a, b, pb }) {
  await enterVoice(a)
  await a.click('#members')
  await a.fill('#inviteHandle', pb)
  const details = a.locator('#details')
  await details.getByRole('button', { name:'Enviar convite', exact:true }).click()
  await a.locator('#panel').waitFor({ state:'hidden' })

  // Reopening refreshes the owner roster while the invite is still pending.
  await a.click('#members')
  await details.getByText('Convidado', { exact:true }).waitFor()
  await b.click('#people')
  await b.getByRole('button', { name:'Entrar na sala', exact:true }).click()
  await b.locator('#title').filter({ hasText:'Estudo' }).waitFor()
  await details.getByText('Membro', { exact:true }).waitFor()
  await a.click('#close')
  await enterVoice(b)
  for (const p of [a, b]) {
    await p.locator('#network[data-ok=true]').waitFor()
    await p.locator('#media[data-mode=voice]').waitFor()
  }
  console.log('Active call invite: pending then accepted, both clients online in voice')
  await bilateral([a, b])

  // Removal must still close the peer and revoke room access.
  await a.click('#members')
  await details.getByRole('button', { name:'Remover', exact:true }).click()
  await a.locator('#panel').waitFor({ state:'hidden' })
  await a.locator('#media [data-peer]').waitFor({ state:'detached' })
  await b.locator('#directory').waitFor()
  assert.equal(await a.locator('#media').getAttribute('data-mode'), 'voice')
  await a.click('#media [data-action=leave]')
  await a.locator('#media[data-mode=idle]').waitFor()
  console.log('Active call invite: removal revoked access and disconnected the peer')
}
