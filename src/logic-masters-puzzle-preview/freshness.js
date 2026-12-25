const PAGE_TTL = 7 * 24 * 3600 * 1000
const MISS_TTL = 24 * 3600 * 1000

/**
 * @param {{ src: string | null, checked: number } | undefined} saved the page's entry in the cache, if it has one; src is null for a page with no picture
 * @param {() => Promise<string | null>} lookUp
 * @param {(entry: { src: string | null, checked: number }) => unknown} save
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

// `entries` are [image address, time last used] pairs.
/**
 * @param {[IDBValidKey, number][]} entries
 * @param {number} limit
 */
export function imagesToDrop (entries, limit) {
  const oldestFirst = [...entries].sort((a, b) => a[1] - b[1])
  return oldestFirst.slice(0, Math.max(0, entries.length - limit)).map(([key]) => key)
}
