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

/**
 * Count distinct authors per canonical reference in the visible room history.
 * @template {{id:number, author:string, kind:string, body:string}} T
 * @param {readonly T[]} rows
 * @returns {{first:T, authors:Set<string>}[]}
 */
export function sessionQueue(rows) {
  /** @type {Map<string, {first:T, authors:Set<string>}>} */
  const groups = new Map()
  for (const row of rows) {
    if (!Number.isSafeInteger(row?.id) || row.id < 0 ||
        typeof row.author !== 'string' || !row.author.trim() ||
        (row.kind !== 'youtube' && row.kind !== 'spotify')) continue
    const ref = reference(row.body)
    if (!ref || ref.kind !== row.kind) continue
    const group = groups.get(ref.body)
    if (!group) {
      groups.set(ref.body,{first:{...row,body:ref.body},authors:new Set([row.author])})
    } else {
      group.authors.add(row.author)
      if (row.id < group.first.id) group.first = {...row,body:ref.body}
    }
  }
  return [...groups.values()].sort((a,b) => b.authors.size-a.authors.size || a.first.id-b.first.id)
}
