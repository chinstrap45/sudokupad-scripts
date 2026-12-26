// Separate copies of the Megapack's parts. A copy new enough to have the check says so on the page (`lib/separate-copy.js`); an older one is found by what it adds to the page,
// and its part is held back from the next load on, until a look finds the copy gone or updated. A copy found by what it adds to the page can only be seen after it has started, so on the load that finds it the copy and the part both run once.

export const OLD_COPIES_KEY = 'megapack-old-copies'

/** @returns {string[]} the ids of the parts the last looks found an older copy of */
export function savedOldCopies () {
  const saved = typeof GM_getValue === 'function' ? GM_getValue(OLD_COPIES_KEY, null) : null
  return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []
}

/** @param {string[]} ids */
export const saveOldCopies = (ids) => GM_setValue(OLD_COPIES_KEY, ids)

/**
 * Which of these parts has an older separate copy running on this page. A part the Megapack runs here puts one entry or one set of controls there itself, so only more than that is a copy.
 * A set of controls that is many (a preview on each link) cannot be told from the Megapack's own once the Megapack runs the part, so it is read only while the part is held back.
 * A page that cannot list the settings entries (`entries` null, as Logic Masters) says nothing about a part that is found by its entry.
 * @param {{ parts: { id: string, entry?: string, controls?: { selector: string, single: boolean } }[], running: string[], aware: string[], entries: string[] | null, count: (selector: string) => number }} look
 * @returns {{ checked: string[], old: string[] }} the parts this page can say anything about, and the older copies among them
 */
export function findOldCopies ({ parts, running, aware, entries, count }) {
  const checked = []
  const old = []
  for (const { id, entry, controls } of parts) {
    const own = running.includes(id)
    const seen = entry !== undefined ? entries?.filter((name) => name === entry).length ?? null : controls ? count(controls.selector) : null
    if (seen === null) continue
    if (controls && !controls.single && own) continue
    checked.push(id)
    if (!aware.includes(id) && seen > (own && (entry !== undefined || controls?.single) ? 1 : 0)) old.push(id)
  }
  return { checked, old }
}
