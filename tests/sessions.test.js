import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import * as core from '../apps/web/core.js'

const video = 'https://www.youtube.com/watch?v=0123456789A'
const short = 'https://youtu.be/0123456789A?si=ignore'
const track = 'https://open.spotify.com/track/1234567890123456789012'
const album = track.replace('/track/', '/album/')

test('Sessions counts each author once and preserves the earliest message without changing history', () => {
  const first = Object.freeze({id:3,author:'b',kind:'youtube',body:short,created_at:'earliest'})
  const rows = Object.freeze([
    Object.freeze({id:7,author:'a',kind:'youtube',body:video}),
    first,
    Object.freeze({id:5,author:'b',kind:'youtube',body:video+'&t=3'}),
    first
  ])
  const items = core.sessionQueue(rows)
  assert.deepEqual(items,[{first:{...first,body:video},authors:new Set(['a','b'])}])
  assert.notEqual(items[0].first,first)
  assert.equal(first.body,short)
  items[0].authors.clear()
  assert.equal(core.sessionQueue(rows)[0].authors.size,2)
})

test('Sessions sorts by distinct authors then first id and keeps Spotify resource types distinct', () => {
  const rows = [
    {id:7,author:'b',kind:'spotify',body:track},
    {id:5,author:'a',kind:'youtube',body:video},
    {id:3,author:'b',kind:'spotify',body:album},
    {id:6,author:'a',kind:'spotify',body:track+'?si=discard'},
    {id:4,author:'b',kind:'spotify',body:album}
  ]
  assert.deepEqual(core.sessionQueue(rows),[
    {first:{...rows[3],body:track},authors:new Set(['a','b'])},
    {first:rows[2],authors:new Set(['b'])},
    {first:rows[1],authors:new Set(['a'])}
  ])
  assert.notEqual(core.sessionQueue(rows)[1].first,rows[2])
})

test('Sessions ignores text, malformed entries and mismatches between provider and link', () => {
  const row = {id:1,author:'a',kind:'youtube',body:video}
  assert.deepEqual(core.sessionQueue([]),[])
  assert.deepEqual(core.sessionQueue([
    {...row,kind:'text'}, {...row,kind:'spotify'}, {...row,body:track},
    {...row,body:'https://youtube.com.example.org/watch?v=0123456789A'},
    {...row,body:null}, {...row,author:''}, {...row,id:NaN}
  ]),[])
})
