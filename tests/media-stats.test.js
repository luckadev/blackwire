import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { summarizeRtp } from '../apps/web/media.js'

// Synthetic RTCStatsReport records test formatting and counter arithmetic only.
const report = (...rows) => new Map(rows.map((row, n) => [row.id || String(n), row]))

test('aggregate rates and voice jitter, classify a relay at either end, omit identifying fields', () => {
  const sample = report(
    { type: 'transport', selectedCandidatePairId: 'pair' },
    { id: 'pair', type: 'candidate-pair', localCandidateId: 'local', remoteCandidateId: 'remote', currentRoundTripTime: 0.018 },
    { id: 'local', type: 'local-candidate', candidateType: 'host', address: 'PRIVATE_LOCAL' },
    { id: 'remote', type: 'remote-candidate', candidateType: 'relay', address: 'PRIVATE_REMOTE' },
    { type: 'inbound-rtp', kind: 'audio', bytesReceived: 3000, totalSamplesReceived: 48000, packetsLost: 2, jitter: 0.006, codecId: 'audio', audioLevel: 0.1, trackIdentifier: 'PRIVATE_TRACK' },
    { id: 'audio', type: 'codec', mimeType: 'audio/opus', sdpFmtpLine: 'PRIVATE_SDP' },
    { type: 'inbound-rtp', kind: 'video', bytesReceived: 9000, framesDecoded: 20, packetsLost: 1, frameWidth: 640, frameHeight: 360, framesPerSecond: 20 },
    { type: 'outbound-rtp', kind: 'audio', bytesSent: 4000 }
  )
  const result = summarizeRtp(sample, 3000, { now: 1000, bytes: 2000, sent: 1000 })
  assert.deepEqual(result.counters, { bytes: 12000, audioBytes: 3000, videoBytes: 9000, samples: 48000, frames: 20, sent: 4000 })
  for (const metric of ['TURN', 'RTT 18 ms', '↓ 40 kb/s', '↑ 12 kb/s', 'Pacotes perdidos 3', 'Jitter de voz 6 ms', 'opus', '640×360', '20 fps']) {
    assert.ok(result.text.includes(metric), metric)
  }
  assert.equal(result.speaking, true)
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE_/)
  sample.get('remote').candidateType = 'srflx'
  assert.match(summarizeRtp(sample, 5000, result.next).text, /P2P/)
  sample.get('local').candidateType = 'relay'
  assert.match(summarizeRtp(sample, 5000, result.next).text, /TURN/)
})

test('do not infer a direct route, loss, codec, or rate when a report is incomplete', () => {
  const sample = report(
    { type: 'transport', selectedCandidatePairId: 'pair' },
    { id: 'pair', type: 'candidate-pair', localCandidateId: 'local' },
    { id: 'local', type: 'local-candidate', candidateType: 'host' },
    { type: 'inbound-rtp', kind: 'audio', bytesReceived: 120, codecId: 'unknown' },
    { id: 'unknown', type: 'codec', mimeType: 'audio/PRIVATE_DETAIL' }
  )
  const first = summarizeRtp(sample, 0)
  assert.equal(first.text, '')
  assert.equal(first.speaking, false)
  assert.equal(summarizeRtp(sample, 100, { now: 0, bytes: 500 }).text, '')
  assert.equal(summarizeRtp(sample, 0, first.next).text, '')
})

test('sender-only stream reports outbound bitrate and codec without claiming reception', () => {
  const sample = report(
    { type: 'outbound-rtp', kind: 'video', bytesSent: 100000, codecId: 'v' },
    { type: 'codec', id: 'v', mimeType: 'video/VP8' },
    { type: 'remote-inbound-rtp', kind: 'audio', jitter: 0.012, packetsLost: 4 }
  )
  const result = summarizeRtp(sample, 2000, { now: 1000, sent: 50000 })
  assert.equal(result.counters.bytes, 0)
  assert.match(result.text, /↑ 400 kb\/s/)
  assert.match(result.text, /VP8/)
  assert.match(result.text, /Perda no destino 4 pacotes/)
  assert.match(result.text, /Jitter de voz no destino 12 ms/)
  assert.doesNotMatch(result.text, /↓/)
})
