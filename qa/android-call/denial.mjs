// RTCStats counts RTP payload and header/padding separately. A negotiated
// video transceiver may exchange padding before a camera is ever attached.
// https://www.w3.org/TR/webrtc-stats/#dom-rtcinboundrtpstreamstats-headerbytesreceived
export function emptyVideo(row) {
  if (row.bytes !== 0 || row.frames !== 0 || row.processed !== 0 || row.keyframes !== 0) return false
  if (row.retransmitted != null && row.retransmitted !== 0) return false
  if (!Number.isSafeInteger(row.packets) || row.packets < 0) return false
  if (!Number.isSafeInteger(row.headers) || row.headers < 0) return false
  // RFC 3550 §5.1 has a minimum RTP header of 12 bytes.
  return row.packets === 0 ? row.headers === 0 : row.headers >= 12 * row.packets
}
