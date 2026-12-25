import { writeStyle } from './basics.js'
import { startUnlessMegapack } from './separate-copy.js'

// Each wait starts nothing where there is no document, so a test that imports a script only reads its exports.
/** @param {() => unknown} start */
export function inBrowser (start) {
  if (typeof document !== 'undefined') start()
}

// SudokuPad's snow (December and January) is off on a page where one of the scripts runs, alone or as a Megapack part that is on (Chris, 2026-12-25). Its button is the only thing that
// starts it, and SudokuPad can add the button after a script has started, so a style hides it; `removeSnow` is SudokuPad's own and stops a snow already on. No setting is changed, so without
// the scripts the snow is back. No guard feature (ADR 0006): every script shares this step, so a notice bar would blame one of them for it; a failure is a console warning and the script starts.
const NO_SNOW_STYLE_ID = 'sudokupad-scripts-no-snow'
function turnSnowOff () {
  try {
    writeStyle(NO_SNOW_STYLE_ID, '#seasonal-snowtoggle { display: none !important; }')
    Framework.features?.seasonal?.removeSnow()
  } catch (error) {
    console.warn('sudokupad-scripts: snow not turned off because SudokuPad changed:', error)
  }
}

// Tampermonkey can run a script before SudokuPad's deferred scripts, so with no Framework it waits for DOMContentLoaded; a page with none after that is not SudokuPad
// (the match covers other crackingthecryptic.com pages). A Framework without `getApp` still starts, and the guard reports what it lacks.
/**
 * @param {() => unknown} start
 * @param {{ keepSnow?: boolean }} [options] `keepSnow` for the Megapack's own start, which comes with every part off too
 */
export function onSudokuPad (start, { keepSnow = false } = {}) {
  const begin = () => {
    if (!keepSnow) turnSnowOff()
    return start()
  }
  inBrowser(() => {
    if (typeof Framework !== 'undefined') return begin()
    document.addEventListener('DOMContentLoaded', () => { if (typeof Framework !== 'undefined') begin() }, { once: true })
  })
}

/** @param {() => unknown} start */
export function onDocumentReady (start) {
  inBrowser(() => {
    if (document.readyState !== 'loading') return start()
    document.addEventListener('DOMContentLoaded', () => start(), { once: true })
  })
}

// What starts a script. A script starts through `launch(id, start)`: on its own it runs `start` at once, as it always did, unless the Megapack runs the same part on this page
// (`lib/separate-copy.js`). Inside the Megapack, which calls `holdStarts()` before it imports any part, `launch` keeps each part's start, and `releaseStarts()` hands them
// over so the Megapack starts the parts that are on. A script that is not a Megapack part's twin to wait for passes `{ alone: true }`.
/** @type {Map<string, () => unknown> | null} */
let keptStarts = null

let inMegapack = false

export function holdStarts () {
  keptStarts = new Map()
  inMegapack = true
}

// True in the Megapack's page for good: a part that is on starts after the release, and still asks.
export const insideMegapack = () => inMegapack

/** @type {{ script: string, name: string, version: string } | null} */
let namedMegapack = null

// The Megapack's entry file names itself, so a part's notice can lead to it. Null outside the Megapack.
/** @param {{ script: string, name: string, version: string }} info */
export function setMegapack (info) {
  namedMegapack = info
}

export const megapackInfo = () => namedMegapack

/**
 * @param {string} id the script's id
 * @param {() => unknown} start
 * @param {{ alone?: boolean }} [options]
 */
export function launch (id, start, { alone = false } = {}) {
  if (keptStarts !== null) keptStarts.set(id, start)
  else if (inMegapack || alone || typeof document === 'undefined') start()
  else startUnlessMegapack(id, start)
}

/** @returns {Map<string, () => unknown>} every start kept since `holdStarts()`, by script id; later launches start at once */
export function releaseStarts () {
  const starts = keptStarts ?? new Map()
  keptStarts = null
  return starts
}
