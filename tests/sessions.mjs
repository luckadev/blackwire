import { strict as assert } from 'node:assert'

export async function checkSuggestions(a,b) {
  const youtube='https://www.youtube.com/watch?v=0123456789A'
  const spotify='https://open.spotify.com/album/1234567890123456789012'
  const queue = p => p.locator('#queue [data-suggestion]')
  const verify = async (p,url,n) => {
    const first=queue(p).first()
    await first.locator('a[href="'+url+'"]').waitFor({timeout:12000})
    await first.locator('[data-supporters="'+n+'"]').waitFor({timeout:12000})
    assert.equal(await queue(p).count(),2)
    assert.equal(await first.locator('a').getAttribute('rel'),'noopener noreferrer')
  }
  const choose = (p,url) => queue(p).filter({has:p.locator('a[href="'+url+'"]')})
  const submit = p => p.getByRole('button',{name:'Adicionar à fila',exact:true})
  const shared = p => p.locator('#messages article a')
  await Promise.all([a,b].map(p=>p.click('#sessions')))
  assert.equal(await a.locator('#queue [data-suggest]').count(),1,
    'Each listener can back the other suggestion, never their own')
  for (const p of [a,b]) await verify(p,youtube,1)
  await b.fill('#reference','https://youtu.be/')
  await choose(a,spotify).locator('[data-suggest]').click()
  for (const p of [a,b]) {
    await verify(p,spotify,2)
    assert.equal(await choose(p,spotify).locator('[data-suggest]').count(),0)
  }
  assert.equal(await b.inputValue('#reference'),'https://youtu.be/')
  await a.waitForFunction(url=>document.activeElement?.getAttribute('href')===url,spotify,{timeout:5000})
  await a.context().setOffline(true)
  try {
    await a.locator('#network[data-ok=false]').waitFor({state:'attached'})
    await choose(b,youtube).locator('[data-suggest]').click()
    await verify(b,youtube,2)
  } finally {
    await a.context().setOffline(false)
  }
  await a.locator('#network[data-ok=true]').waitFor({state:'attached',timeout:22000})
  await verify(a,youtube,2)
  for (const p of [a,b]) {
    assert.equal(await p.locator('#queue [data-suggest]').count(),0)
    assert.equal(await shared(p).count(),4)
  }
  await b.fill('#reference','https://youtu.be/0123456789A?si=ignored')
  await submit(b).click()
  await b.locator('#queueStatus').filter({hasText:'Você já sugeriu'}).waitFor({timeout:5000})
  assert.equal(await shared(b).count(),4)
  await b.setViewportSize({width:320,height:700})
  assert.ok(await b.locator('#panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  await Promise.all([a,b].map(p=>p.click('#close')))
  console.log('Sessions: two authors per reference, stable ordering, no duplicate post, draft, focus and offline recovery')
}
