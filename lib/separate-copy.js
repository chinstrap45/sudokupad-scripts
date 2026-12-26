/* eslint-env browser */
// Both forms of a script installed: the Megapack wins (ADR 0016, spec #1933). The two cannot see each other except through the page, so they agree on three things there.
// - The Megapack sets `data-megapack-parts` on the page's root to the parts it runs here, and leaves a saved note of them in the page's own storage.
// - A separate copy that is running sets its id in `data-separate-running`, and one that stood aside sets it in `data-separate-idle`.
// - A copy with no note starts at once, as it always did; one that finds its part in the note waits for the page's scripts to have started (for the loaded page when it came after that), and starts, clearing its part of the note, only if the Megapack has not shown itself by then.

export const NOTE_KEY = 'puzzle-megapack-parts'
export const PARTS_ATTRIBUTE = 'data-megapack-parts'
export const RUNNING_ATTRIBUTE = 'data-separate-running'
export const IDLE_ATTRIBUTE = 'data-separate-idle'

/** @param {Element} root @param {string} attribute @returns {string[]} */
export const idsOn = (root, attribute) => {
  const value = root.getAttribute(attribute)
  return typeof value === 'string' ? value.split(' ').filter(Boolean) : []
}

/** @param {Element} root @param {string} attribute @param {string} id */
function addId (root, attribute, id) {
  const ids = idsOn(root, attribute)
  if (!ids.includes(id)) root.setAttribute(attribute, [...ids, id].join(' '))
}

// The page's own storage, where it is allowed: a page that refuses it has no note, so a copy starts at once.
/** @returns {Pick<Storage, 'getItem' | 'setItem'> | null} */
function pageStorage () {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

// The note is the page's own storage, which any page script can write: what is not a list of ids is no note.
/** @param {Pick<Storage, 'getItem'> | null} storage @returns {string[]} */
export function readPartsNote (storage) {
  try {
    const note = JSON.parse(storage?.getItem(NOTE_KEY) ?? 'null')
    return Array.isArray(note) ? note.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

// Best effort: a page whose storage is full or refused has no note, and a copy then starts at once.
/** @param {Pick<Storage, 'setItem'> | null} storage @param {string[]} ids */
function writePartsNote (storage, ids) {
  try {
    storage?.setItem(NOTE_KEY, JSON.stringify(ids))
  } catch {}
}

// A page whose root cannot hold attributes has no root.
/** @param {Document} doc */
const hasRoot = (doc) => typeof doc.documentElement?.getAttribute === 'function'

// A page at `document-start` may have no root yet: the callbacks then run in the order they asked, as the root appears.
/** @param {Document} doc @param {(root: HTMLElement) => void} then */
function withRoot (doc, then) {
  if (hasRoot(doc)) return then(doc.documentElement)
  // Without MutationObserver there is no browser page to watch for a root.
  if (typeof MutationObserver === 'undefined') return
  const rootWatch = new MutationObserver(() => {
    if (!hasRoot(doc)) return
    rootWatch.disconnect()
    then(doc.documentElement)
  })
  rootWatch.observe(doc, { childList: true })
}

/**
 * The Megapack's side, at its start and again when a look finds an old copy gone and its part starts. `note` is every part it would run here, so a separate copy of one waits for it on the next load even when this load held the part back;
 * `running` is the parts it starts now.
 * @param {{ note: string[], running: string[] }} parts
 * @param {{ doc?: Document, storage?: Pick<Storage, 'getItem' | 'setItem'> | null }} [page]
 */
export function announceParts ({ note, running }, { doc = document, storage = pageStorage() } = {}) {
  writePartsNote(storage, note)
  withRoot(doc, (root) => root.setAttribute(PARTS_ATTRIBUTE, running.join(' ')))
}

/**
 * The first run's side: parts switched on after this load began, which a copy that starts first on the next one has to wait for.
 * @param {string[]} ids
 * @param {{ storage?: Pick<Storage, 'getItem' | 'setItem'> | null }} [page]
 */
export function addToPartsNote (ids, { storage = pageStorage() } = {}) {
  const note = readPartsNote(storage)
  writePartsNote(storage, [...note, ...ids.filter((id) => !note.includes(id))])
}

/** @param {Document} [doc] @returns {string[]} the separate copies that started on this page and are running */
export const copiesRunning = (doc = document) => (hasRoot(doc) ? idsOn(doc.documentElement, RUNNING_ATTRIBUTE) : [])

/** @param {Document} [doc] @returns {string[]} the separate copies that stood aside for the Megapack */
export const copiesIdle = (doc = document) => (hasRoot(doc) ? idsOn(doc.documentElement, IDLE_ATTRIBUTE) : [])

/**
 * A separate copy's start: `start` runs unless the Megapack runs `id` on this page.
 * @param {string} id the script's id, as the Megapack's part has it
 * @param {() => unknown} start
 * @param {{ doc?: Document, storage?: Pick<Storage, 'getItem' | 'setItem'> | null }} [page]
 */
export function startUnlessMegapack (id, start, { doc = document, storage = pageStorage() } = {}) {
  if (!hasRoot(doc) && typeof MutationObserver === 'undefined') return start()
  // Both forms read the page's root, which may not exist yet at `document-start`: whichever asked first is told first.
  withRoot(doc, (root) => {
    const run = () => {
      addId(root, RUNNING_ATTRIBUTE, id)
      return start()
    }
    const megapackRuns = () => idsOn(root, PARTS_ATTRIBUTE).includes(id)
    if (megapackRuns()) return addId(root, IDLE_ATTRIBUTE, id)
    if (!readPartsNote(storage).includes(id)) return run()
    let decided = false
    const decide = () => {
      if (decided) return
      decided = true
      if (megapackRuns()) return addId(root, IDLE_ATTRIBUTE, id)
      writePartsNote(storage, readPartsNote(storage).filter((other) => other !== id))
      run()
    }
    if (doc.readyState === 'complete') return decide()
    // `interactive` begins before DOMContentLoaded, and nothing on the page says whether that has passed, so a copy waits for it or for the loaded page (#2181).
    doc.addEventListener('DOMContentLoaded', decide, { once: true })
    doc.addEventListener('readystatechange', () => { if (doc.readyState === 'complete') decide() })
  })
}
