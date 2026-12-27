import { writeStyle } from '../../lib/basics.js'
import { element } from '../../lib/element.js'
import { SUDOKUPAD_PURPLE } from '../../lib/sudokupad.js'
import { TITLE_MUTED } from '../../lib/settings-dialog.js'
import { answerPending, awaitsAnswer, declineNotes, dismissedTime, latestCopyOf, markPending, rememberDismissed, savedText, writeSaved } from './backups.js'
import { boardSvgText, pictureOfBoard, playBoard } from './board-drawing.js'
import { noteCount, progressKey, puzzleCopies, puzzleSavedKeys, restoreWrites, savedTime } from './copies.js'

export const RESTORE_DIALOG_CLASS = 'puzzle-history-restore'
// SudokuPad loads puzzle after puzzle in the page to draw the pictures of a pack's or Endless Puzzles' list: the dialog waits for the one that stays.
const OPEN_AFTER_MS = 300
// Tells the other windows of this site which puzzle's offer has been answered.
const ANSWERS_CHANNEL = 'puzzle-history-answers'
const NO_ROOM = 'Not restored: the browser has no room. Free some space and try again.'
const STOPPED_EVENTS = [
  'keydown', 'keypress', 'keyup', 'pointerdown', 'pointermove', 'pointerup', 'mousedown', 'mousemove', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'wheel',
  'touchstart', 'touchmove', 'touchend', 'copy', 'cut', 'paste'
]

const inDialog = (/** @type {string} */ selector) => `dialog.${RESTORE_DIALOG_CLASS} ${selector}`
const CSS = [
  `dialog.${RESTORE_DIALOG_CLASS} { box-sizing: border-box; width: max-content; max-width: 98vw; max-height: 98vh; overflow: auto; margin: auto; padding: 14px 20px 18px; border: 0; border-radius: 12px; background: #fff; color: #222; font: 16px/1.35 Roboto, Arial, sans-serif; text-align: center; }`,
  `dialog.${RESTORE_DIALOG_CLASS}::backdrop { background: rgb(40 40 40 / .75); }`,
  `${inDialog('h1')} { margin: 0 0 10px; font-size: 22px; line-height: 1.25; color: ${SUDOKUPAD_PURPLE}; }`,
  `${inDialog(`.${RESTORE_DIALOG_CLASS}-boards`)} { display: flex; justify-content: center; align-items: flex-end; gap: 28px; }`,
  // Both pictures and the text round them fit a window 520 px high.
  `${inDialog(`.${RESTORE_DIALOG_CLASS}-board`)} { width: min(440px, 44vw, 100vh - 250px); min-width: 180px; }`,
  `${inDialog('h2')} { margin: 0; font-size: 18px; line-height: 1.3; color: #222; }`,
  `${inDialog('p')} { margin: 0; padding: 0; font-size: 14px; color: ${TITLE_MUTED}; }`,
  `${inDialog(`.${RESTORE_DIALOG_CLASS}-counts`)} { min-height: 1.35em; color: #222; }`,
  `${inDialog(`.${RESTORE_DIALOG_CLASS}-picture`)} { display: flex; align-items: center; justify-content: center; box-sizing: border-box; aspect-ratio: 1; margin: 8px 0 12px; border: 1px solid #ccc; border-radius: 6px; background: #fff; color: ${TITLE_MUTED}; font-size: 14px; }`,
  `${inDialog('canvas')} { display: block; max-width: 100%; max-height: 100%; }`,
  `${inDialog(`.${RESTORE_DIALOG_CLASS}-problem`)} { color: #b02a1c; font-weight: 700; }`,
  `${inDialog('button')} { box-sizing: border-box; width: 100% !important; height: 44px !important; margin: 0; padding: 0 12px; border: 2px solid ${SUDOKUPAD_PURPLE} !important; border-radius: 8px; background: #fff; color: ${SUDOKUPAD_PURPLE}; font: 700 17px/1 Roboto, Arial, sans-serif; cursor: pointer; }`,
  `${inDialog('button[data-answer="restore"]')} { background: ${SUDOKUPAD_PURPLE}; color: #fff; }`,
  `${inDialog('button:focus-visible')} { outline: 3px solid #1a73e8; outline-offset: 2px; }`
].join('\n')

/** @param {Guard} guard */
export function offerRestore (guard) {
  const { restore: feature, restoreCounts: counting, restorePictures: pictures } = guard.features
  const { puzzle } = Framework.app
  /** @type {AbortController | null} */
  let offer = null
  feature.onSkip(() => offer?.abort())
  const look = feature.bind(() => {
    const { puzzleId } = puzzle
    offer?.abort()
    offer = puzzleId ? offerCopy({ feature, counting, pictures }, puzzleId) : null
    // A save SudokuPad still waits to make is of the puzzle before, and would be made under this one's name.
    if (offer) puzzle.throttledSaveProgress.stop()
  })
  // Leaving the page saves the board, and removes the save of an empty one. An event listener cannot stop that: Chromium runs SudokuPad's `beforeunload` first.
  feature.wrap(puzzle, 'saveProgress', (/** @type {any} */ stock, /** @type {any[]} */ ...args) => offer && !offer.signal.aborted ? undefined : stock(...args))
  look()
  puzzle.on('loaded', look)
}

/**
 * @param {string} name
 * @param {string} answer
 * @param {string} label
 */
function boardColumn (name, answer, label) {
  const date = element('p')
  const counts = element('p', { className: `${RESTORE_DIALOG_CLASS}-counts` })
  const picture = element('div', { className: `${RESTORE_DIALOG_CLASS}-picture`, textContent: 'Drawing the board…' })
  const button = element('button', { type: 'button', textContent: label, 'data-answer': answer })
  return { column: element('div', { className: `${RESTORE_DIALOG_CLASS}-board` }, element('h2', { textContent: name }), date, counts, picture, button), date, counts, picture, button }
}

/** @param {number} count @param {string} one @param {string} many */
const counted = (count, one, many) => `${count} ${count === 1 ? one : many}`

// Until it is answered, the page saves nothing and the copier leaves the puzzle's copies be (`awaitsAnswer`), so leaving the page changes nothing and the next visit asks again.
/**
 * @param {{ feature: Feature, counting: Feature, pictures: Feature }} features
 * @param {string} puzzleId
 * @returns {AbortController | null} the offer, whose `abort` takes the dialog away unanswered; null when there is nothing to offer
 */
function offerCopy ({ feature, counting, pictures }, puzzleId) {
  const key = progressKey(puzzleId)
  const copy = latestCopyOf(key)
  if (!copy) return null
  const saved = savedText(key)
  if (!awaitsAnswer(puzzleId)) {
    if (saved !== null || copy.time <= dismissedTime(key)) return null
    markPending(puzzleId, copy.time)
  }
  const href = window.location.href
  const [, notesKey] = puzzleSavedKeys(puzzleId, href)
  const now = boardColumn('Now', 'keep', 'Keep current')
  const backup = boardColumn('Backup', 'restore', 'Restore backup')
  const problem = element('p', { className: `${RESTORE_DIALOG_CLASS}-problem`, role: 'alert' })
  const dialog = element('dialog', { className: RESTORE_DIALOG_CLASS, 'aria-label': 'Restore your progress?', 'data-puzzle': puzzleId },
    element('h1', { textContent: 'Restore your progress?' }), element('div', { className: `${RESTORE_DIALOG_CLASS}-boards` }, now.column, backup.column), problem)
  const up = new AbortController()
  const { signal } = up
  const channel = new window.BroadcastChannel(ANSWERS_CHANNEL)
  // The dialog stays up until the page is gone, so nothing is played or saved on the way.
  const loadWhatIsSaved = () => window.location.reload()
  signal.addEventListener('abort', () => {
    channel.close()
    dialog.remove()
  })
  const answered = () => {
    answerPending(puzzleId)
    channel.postMessage(puzzleId)
  }
  /** @type {Record<string, () => void>} */
  const answers = {
    restore () {
      if (!writeSaved(restoreWrites(puzzleCopies(latestCopyOf, puzzleId, href), savedText, puzzleSavedKeys(puzzleId, href)))) {
        problem.textContent = NO_ROOM
        return
      }
      answered()
      loadWhatIsSaved()
    },
    keep () {
      rememberDismissed(key, copy.time)
      declineNotes(puzzleId, href)
      answered()
      up.abort()
    }
  }
  /** @param {string} answer */
  const press = (answer) => {
    // Another window has answered, whose answer counts, or either board is not the one shown any more: what is there now is shown first.
    if (awaitsAnswer(puzzleId) && latestCopyOf(key)?.time === copy.time && savedText(key) === saved) answers[answer]()
    else loadWhatIsSaved()
  }
  // A window behind another loads once the player comes to it: loaded now, it would hold a board that goes old while the other plays on, and save that as it is left.
  channel.onmessage = feature.bind(({ data }) => {
    if (data !== puzzleId) return
    if (document.hasFocus()) loadWhatIsSaved()
    else window.addEventListener('focus', loadWhatIsSaved, { signal })
  })
  const stop = feature.bind((/** @type {any} */ event) => {
    if (!dialog.isConnected) return
    event.stopImmediatePropagation()
    if (event.key === 'Escape' || event.key === 'Tab') event.preventDefault()
    // From the last button the browser would go on to its own.
    if (event.type === 'keydown' && event.key === 'Tab') (document.activeElement === backup.button ? now : backup).button.focus()
    const answer = event.type === 'click' ? event.target.closest('[data-answer]')?.getAttribute('data-answer') : null
    if (answer) press(answer)
  })
  for (const type of STOPPED_EVENTS) window.addEventListener(type, stop, { capture: true, passive: false, signal })

  const show = feature.bind(() => {
    if (signal.aborted) return
    writeStyle(`${RESTORE_DIALOG_CLASS}-style`, CSS)
    const savedOn = (/** @type {number | null} */ time) => time === null ? 'Nothing saved' : `Saved ${new Date(time).toLocaleString()}`
    now.date.textContent = savedOn(saved === null ? null : savedTime(saved))
    backup.date.textContent = savedOn(copy.time)
    document.body.append(dialog)
    dialog.showModal()
    backup.button.focus()
    // After the dialog has been painted: a very large board takes a while.
    window.setTimeout(async () => {
      const boards = counting.run(countBoards)
      await pictures.run(async () => { if (boards) await drawBoards(boards) })
      for (const { picture } of [now, backup]) if (!picture.firstElementChild) picture.textContent = 'No picture of this board'
    }, 50)
  })
  const countBoards = () => [
    { side: now, text: saved, notes: noteCount(savedText(notesKey)) },
    { side: backup, text: copy.text, notes: noteCount(latestCopyOf(notesKey)?.text ?? null) }
  ].map(({ side, text, notes }) => {
    const board = playBoard(text)
    const { digits, marked, empty } = board
    side.counts.textContent = empty && notes === 0
      ? 'Empty board'
      : [counted(digits, 'digit', 'digits'), ...(marked ? [counted(marked, 'cell with pencil marks', 'cells with pencil marks')] : []), ...(notes ? [`${counted(notes, 'note', 'notes')} (not pictured)`] : [])].join(' · ')
    return { side, board }
  })
  /** @param {ReturnType<typeof countBoards>} boards */
  const drawBoards = async (boards) => {
    const svg = await boardSvgText()
    for (const { side: { picture, counts }, board } of boards) {
      const canvas = await pictureOfBoard(board, svg)
      canvas.setAttribute('role', 'img')
      canvas.setAttribute('aria-label', `The board: ${counts.textContent}`)
      picture.replaceChildren(canvas)
    }
  }
  window.setTimeout(show, OPEN_AFTER_MS)
  return up
}
