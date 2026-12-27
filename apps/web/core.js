/** @param {string} input */
export function reference(input) {
  try {
    const url = new URL(input.trim())
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return null
    const path = url.pathname
    if (url.hostname === 'open.spotify.com' &&
        /^\/(track|artist|album|playlist)\/[a-zA-Z0-9]{22}$/.test(path)) {
      return { kind:'spotify', body:url.origin + path }
    }
    let id
    if (url.hostname === 'youtu.be') id = path.slice(1)
    if (['www.youtube.com','youtube.com','m.youtube.com'].includes(url.hostname) &&
        path === '/watch') id = url.searchParams.get('v')
    if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) {
      return { kind:'youtube', body:'https://www.youtube.com/watch?v=' + id }
    }
  } catch {
    return null
  }
  return null
}

/**
 * Keep ordered history even when a page overlaps an incoming INSERT.
 * @template {{id:number}} T
 * @param {T[]} current
 * @param {T[]} batch
 * @returns {T[]}
 */
export function mergeHistory(current, batch) {
  const byId = new Map()
  for (const row of [...current,...batch]) byId.set(row.id,row)
  return [...byId.values()].sort((a,b)=>a.id-b.id)
}
