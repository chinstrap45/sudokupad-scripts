// Functions run in SudokuPad's page to make the saved progress: each is sent as text (`run` of chrome.mjs), so it uses nothing outside itself.
/* global Framework */

// Plays a stage into the open puzzle and hands back what the site saved: `half` puts two marks in each of `marks` cells spread over the board, `nearly-finished` two in every
// cell of the solution and the right digit in three of every four.
/** @param {{ stage: string, marks: number }} options */
export async function playStage ({ stage, marks }) {
  const { app } = Framework
  const { puzzle } = app
  const pause = () => new Promise((resolve) => setTimeout(resolve))
  const { solution = '' } = puzzle.currentPuzzle
  const open = puzzle.cells.map((cell, i) => ({ cell, digit: solution[i] })).filter(({ cell }) => !cell.given && cell.elem)
  const solved = open.filter(({ digit }) => /[1-9]/.test(digit))
  const filled = stage === 'nearly-finished'
  if (filled && solved.length === 0) throw new Error('the puzzle holds no solution, so it cannot be nearly finished: use --stage half')
  const count = Math.min(marks, open.length)
  const chosen = filled ? solved : Array.from({ length: count }, (_, i) => open[Math.floor(i * open.length / count)])
  const act = async (i, cell, actions) => {
    app.deselect()
    app.select(cell)
    for (const action of actions) app.act(action)
    if (i % 50 === 0) await pause()
  }
  for (const [i, { cell }] of chosen.entries()) {
    await act(i, cell, [1 + i % 5, 6 + i % 4].map((digit) => ({ type: i % 2 ? 'candidates' : 'pencilmarks', arg: String(digit) })))
  }
  for (const [i, { cell, digit }] of filled ? chosen.entries() : []) if (i % 4 !== 3) await act(i, cell, [{ type: 'value', arg: digit }])
  app.deselect()
  puzzle.saveProgress(true)
  // The save itself waits, at most a second.
  await new Promise((resolve) => setTimeout(resolve, 2000))
  return { store: Object.fromEntries(Object.entries(window.localStorage)), marked: window.__marked() }
}

// At the start of a page: a fresh store on the tab's first load, what the steps read, the moment the saved progress is on the board (`window.__restored`), and a beat that
// hands each stretch in which the main thread did not answer to the page's function named `freezeBinding`.
/** @param {{ store: Record<string, string>, marked: number, freezeBinding: string }} options */
export function preparePage ({ store, marked, freezeBinding }) {
  if (window.top !== window || window.location.hostname !== 'sudokupad.app') return
  if (!window.sessionStorage.__planted) {
    window.sessionStorage.__planted = '1'
    window.localStorage.clear()
    for (const [key, value] of Object.entries(store)) window.localStorage.setItem(key, value)
  }
  // Under this a page still feels quick, and it is what a browser calls a long task.
  const BEAT_MS = 50
  let due = Date.now() + BEAT_MS
  window.__beat = () => {
    const now = Date.now()
    if (now - due > BEAT_MS) window[freezeBinding](JSON.stringify({ at: due, ms: now - due }))
    due = now + BEAT_MS
  }
  setInterval(window.__beat, BEAT_MS)
  const twoFrames = (then) => window.requestAnimationFrame(() => window.requestAnimationFrame(then))
  window.__twoFrames = () => new Promise((resolve) => twoFrames(() => resolve(true)))
  window.__marked = () => typeof Framework === 'undefined' ? 0 : (Framework.app?.puzzle?.cells ?? []).filter((cell) => cell.pencilmarks?.length || cell.candidates?.length).length
  // Resolves to the milliseconds from the next event of `type` to two frames later.
  window.__next = (type) => new Promise((resolve, reject) => {
    let what = 'event'
    const limit = setTimeout(() => reject(new Error(`no ${what === 'event' ? '' : 'frame after '}${type} in 30 s (focus ${document.hasFocus()}, ${document.visibilityState})`)), 30000)
    window.addEventListener(type, (event) => {
      what = 'frame'
      twoFrames(() => { clearTimeout(limit); resolve(window.performance.now() - event.timeStamp) })
    }, { capture: true, once: true })
  })
  const watch = setInterval(() => {
    if (window.__marked() < marked) return
    clearInterval(watch)
    twoFrames(() => { window.__restored = window.performance.now() })
  }, 50)
}
