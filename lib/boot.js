// How a script starts. Each wait starts nothing where there is no document, so a test that requires a built script only reads its exports.
/** @param {() => unknown} start */
export function inBrowser (start) {
  if (typeof document !== 'undefined') start()
}

// Tampermonkey can run a script before SudokuPad's deferred scripts, so with no Framework it waits for DOMContentLoaded (#1641). After that event, a page with no Framework
// is not SudokuPad (the match covers other crackingthecryptic.com pages). A Framework without `getApp` still starts, and the guard reports what it lacks.
/** @param {() => unknown} start */
export function onSudokuPad (start) {
  inBrowser(() => {
    if (typeof Framework !== 'undefined') return start()
    document.addEventListener('DOMContentLoaded', () => { if (typeof Framework !== 'undefined') start() }, { once: true })
  })
}

/** @param {() => unknown} start */
export function onDocumentReady (start) {
  inBrowser(() => {
    if (document.readyState !== 'loading') return start()
    document.addEventListener('DOMContentLoaded', () => start(), { once: true })
  })
}
