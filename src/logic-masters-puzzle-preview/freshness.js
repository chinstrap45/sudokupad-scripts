// When a saved answer is still good, and which saved images go first. Pure: no storage, no request.
const PAGE_TTL = 7 * 24 * 3600 * 1000
const MISS_TTL = 24 * 3600 * 1000

/**
 * @param {any} saved
 * @param {() => Promise<any>} lookUp
 * @param {(entry: { src: any, checked: number }) => unknown} save
 */
export async function currentAddress (saved, lookUp, save) {
  const ttl = saved && saved.src ? PAGE_TTL : MISS_TTL
  if (saved && Date.now() - saved.checked < ttl) return saved.src
  try {
    const src = await lookUp()
    await save({ src, checked: Date.now() })
    return src
  } catch (error) {
    // Nothing is saved on an error, so a later visit tries again.
    // A saved miss is not an answer to fall back on: the error goes on, so the row can offer a retry.
    if (saved && saved.src) return saved.src
    throw error
  }
}

// ---- pruning ----
// `entries` are [image address, time last used] pairs.
/**
 * @param {[any, number][]} entries
 * @param {number} limit
 */
export function imagesToDrop (entries, limit) {
  const oldestFirst = [...entries].sort((a, b) => a[1] - b[1])
  return oldestFirst.slice(0, Math.max(0, entries.length - limit)).map(([key]) => key)
}
