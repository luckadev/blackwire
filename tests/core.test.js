import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {reference, mergeHistory} from '../apps/web/core.js'

test('Sessions strips tracking parameters without fetching media', () => {
  assert.deepEqual(reference('https://youtu.be/0123456789A?si=tracking'), {
    kind:'youtube', body:'https://www.youtube.com/watch?v=0123456789A'
  })
  for (const kind of ['artist','album','track','playlist']) {
    const body = 'https://open.spotify.com/' + kind + '/1234567890123456789012'
    assert.deepEqual(reference(body+'?si=ignore'), {kind:'spotify',body})
  }
})

test('only exact secure providers and canonical identifiers are accepted', () => {
  for (const link of ['javascript:void(0)','https://open.spotify.com.bad.test/track/a',
    'http://youtu.be/0123456789A','https://youtube.com@bad.test/watch?v=0123456789A',
    'https://youtu.be/tooShort','https://youtu.be:8443/0123456789A','https://youtu.be/0123456789A/more']) {
    assert.equal(reference(link), null)
  }
})

test('history overlaps a realtime batch without losing order or duplicating ids', () => {
  const a = [{id:12},{id:8}]
  const b = [{id:9},{id:8},{id:13}]
  assert.deepEqual(mergeHistory(a,b).map(x=>x.id),[8,9,12,13])
  assert.equal(a.length,2)
})
