import { writeStyle } from '../../lib/basics.js'
import { element } from '../../lib/element.js'
import { progressKey, savedTime } from '../../lib/saved-progress.js'
import { SUDOKUPAD_PURPLE } from '../../lib/sudokupad.js'
import { STATUS_ERROR_COLOR, TITLE_MUTED } from '../../lib/settings-dialog.js'
import { answerPending, awaitsAnswer, dismissedTime, dismissNotes, latestCopyOf, markPending, rememberDismissed, savedText, writeSaved } from './backups.js'
import { boardSvgText, pictureOfBoard, playBoard } from './board-drawing.js'
import { drawableNotes, NOTE_COLORS_KEY, noteColorsOf, noteCount, puzzleCopies, puzzleSavedKeys, restoreWrites } from './copies.js'

// SudokuPad loads puzzle after puzzle in the page to draw the pictures of a pack's or Endless Puzzles' list: the dialog waits for the one that stays.
const OPEN_AFTER_MS = 300
const RESTORE_DIALOG_CLASS = 'puzzle-history-restore'
// Tells the other windows of this site which puzzle's offer has been answered.
const ANSWERS_CHANNEL = 'puzzle-history-answers'
const NO_ROOM = 'Not restored: the browser has no room. Free some space and try again.'
const STOPPED_EVENTS = [
  'keydown', 'keypress', 'keyup', 'pointerdown', 'pointermove', 'pointerup', 'mousedown', 'mousemove', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'wheel',
  'touchstart', 'touchmove', 'touchend', 'copy', 'cut', 'paste'
]

const inDialog = (/** @type {string} */ selector) => `dialog.${RESTORE_DIALOG_CLASS} ${selector}`
const RESTORE_CSS = [
  `dialog.${RESTORE_DIALOG_CLASS} { box-sizing: border-box; width: max-content; max-width: 98vw; max-height: 98vh; overflow: auto; margin: auto; padding: 14px 20px 18px; border: 0; border-radius: 12px; background: #fff; color: #222; font: 16px/1.35 Roboto, Arial, sans-serif; text-align: center; outline: none; }`,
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
  `${inDialog(`.${RESTORE_DIALOG_CLASS}-problem`)} { color: ${STATUS_ERROR_COLOR}; font-weight: 700; }`,
  `${inDialog('.dialog')} { display: none !important; }`,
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
/** @param {number | null} notes `noteCount()` */
const notesText = (notes) => notes === null ? 'notes that cannot be read' : notes === 0 ? '' : counted(notes, 'note', 'notes')
/** @param {{ digits: number, marked: number, empty: boolean }} board @param {number | null} notes */
export function countsText ({ digits, marked, empty }, notes) {
  if (empty && notes === 0) return 'Empty board'
  return [counted(digits, 'digit', 'digits'), marked > 0 && counted(marked, 'cell with pencil marks', 'cells with pencil marks'), notesText(notes)].filter(Boolean).join(' · ')
}

// Until it is answered, the page saves nothing and the copier leaves the puzzle's copies be (`awaitsAnswer`; play another window saves over a blank board is the exception), so leaving the page changes nothing and the next visit asks again.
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
  if (!awaitsAnswer(puzzleId) && (saved !== null || copy.time <= dismissedTime(key))) return null
  const href = window.location.href
  const [, ...noteKeys] = puzzleSavedKeys(puzzleId, href)
  const [notesKey] = noteKeys
  const copies = puzzleCopies(latestCopyOf, puzzleId, href)
  const now = boardColumn('Now', 'keep', 'Keep current')
  const backup = boardColumn('Backup', 'restore', 'Restore backup')
  const problem = element('p', { className: `${RESTORE_DIALOG_CLASS}-problem`, role: 'alert' })
  const dialog = element('dialog', { className: RESTORE_DIALOG_CLASS, tabindex: '-1', 'aria-label': 'Restore your progress?', 'data-puzzle': puzzleId },
    element('h1', { textContent: 'Restore your progress?' }), element('div', { className: `${RESTORE_DIALOG_CLASS}-boards` }, now.column, backup.column), problem,
    // SudokuPad's own dialogs have this class, and the other scripts leave their keys alone while one is on the page.
    element('div', { className: 'dialog' }))
  const up = new AbortController()
  const { signal } = up
  // Only a faster word: without it the press and the player's coming to the window still look at what is saved.
  const channel = window.BroadcastChannel ? new window.BroadcastChannel(ANSWERS_CHANNEL) : null
  // The dialog stays up until the page is gone, so nothing is played or saved on the way.
  const loadWhatIsSaved = () => window.location.reload()
  signal.addEventListener('abort', () => {
    channel?.close()
    dialog.remove()
  })
  const answered = () => {
    answerPending(puzzleId)
    channel?.postMessage(puzzleId)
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
      dismissNotes(puzzleId, href)
      answered()
      up.abort()
    }
  }
  const isAsShown = () => awaitsAnswer(puzzleId) && latestCopyOf(key)?.time === copy.time && savedText(key) === saved
  /** @param {string} answer */
  const press = (answer) => {
    // Another window has answered, whose answer counts, or either board is not the one shown any more: what is there now is shown first.
    if (isAsShown()) answers[answer]()
    else loadWhatIsSaved()
  }
  // A window behind another loads once the player comes to it: loaded now, it would hold a board that goes old while the other plays on, and save that as it is left.
  if (channel) channel.onmessage = feature.bind(({ data }) => { if (data === puzzleId && document.hasFocus()) loadWhatIsSaved() })
  // Looks for itself too, since a tab the browser has put to sleep may not have been told yet. A tab is shown before its first frame.
  const lookAgain = feature.bind(() => {
    if (document.hidden || isAsShown()) return
    // A tab opened behind gets that first frame now, and in it Text Anywhere saves the notes it loaded over those saved since: they are put back, before the copier takes
    // them. Only here: at another window's message its notes may not have reached this one yet, and what is read would be older than what is saved.
    const notes = noteKeys.map((each) => /** @type {[string, string | null]} */ ([each, savedText(each)]))
    window.addEventListener('pagehide', feature.bind(() => writeSaved(notes)), { capture: true, signal })
    loadWhatIsSaved()
  })
  window.addEventListener('focus', lookAgain, { signal })
  document.addEventListener('visibilitychange', lookAgain, { signal })
  const stop = feature.bind((/** @type {any} */ event) => {
    // Nothing saves the board from the moment there is an offer, so nothing is played on it either. SudokuPad's own dialogs, as a pack's list, work until this one opens.
    if (!dialog.isConnected && event.target.closest?.('.dialog')) return
    event.stopImmediatePropagation()
    if (event.key === 'Escape' || event.key === 'Tab') event.preventDefault()
    // From the last button the browser would go on to its own.
    if (event.type === 'keydown' && event.key === 'Tab') (document.activeElement === backup.button ? now : backup).button.focus()
    const answer = event.type === 'click' ? event.target.closest('[data-answer]')?.getAttribute('data-answer') : null
    if (answer) press(answer)
  })
  for (const type of STOPPED_EVENTS) window.addEventListener(type, stop, { capture: true, passive: false, signal })

  const sides = [
    { side: now, text: saved, time: saved === null ? null : savedTime(saved), notesSaved: savedText(notesKey), keptColors: null },
    { side: backup, text: copy.text, time: copy.time, notesSaved: new Map(copies).get(notesKey)?.text ?? null, keptColors: noteColorsOf(latestCopyOf(NOTE_COLORS_KEY)?.text ?? null) }
  ]
  const show = feature.bind(() => {
    if (signal.aborted) return
    writeStyle(`${RESTORE_DIALOG_CLASS}-style`, RESTORE_CSS)
    for (const { side, text, time, notesSaved: stored } of sides) {
      side.date.textContent = text === null ? 'Nothing saved' : time === null ? 'A save that cannot be read' : `Saved ${new Date(time).toLocaleString()}`
      side.counts.textContent = notesText(noteCount(stored))
    }
    document.body.append(dialog)
    try {
      dialog.showModal()
    } catch (error) {
      // A browser that cannot show it would wait for the answer for ever, and copy nothing meanwhile.
      answerPending(puzzleId)
      throw error
    }
    // On neither button, so a stray Enter or Space answers nothing.
    dialog.focus()
    // After the dialog has been painted: a very large board takes a while.
    window.setTimeout(async () => {
      const boards = sides.filter(({ text, time }) => text === null || time !== null).flatMap((shown) => counting.run(() => [countBoard(shown)]) ?? [])
      if (boards.length > 0) await pictures.run(() => drawBoards(boards))
      for (const { picture } of [now, backup]) if (!picture.firstElementChild) picture.textContent = 'No picture of this board'
    }, 50)
  })
  /** @param {typeof sides[number]} shown */
  const countBoard = ({ side, text, notesSaved: stored, keptColors }) => {
    const board = playBoard(text)
    side.counts.textContent = countsText(board, noteCount(stored))
    return { side, board, notes: drawableNotes(stored), keptColors }
  }
  /** @param {ReturnType<typeof countBoard>[]} boards */
  const drawBoards = async (boards) => {
    const svg = await boardSvgText()
    for (const { side: { picture, counts }, board, notes, keptColors } of boards) {
      const canvas = await pictureOfBoard(board, svg, notes, keptColors)
      canvas.setAttribute('role', 'img')
      canvas.setAttribute('aria-label', `The board: ${counts.textContent}`)
      picture.replaceChildren(canvas)
    }
  }
  markPending(puzzleId, copy.time, saved === null)
  window.setTimeout(show, OPEN_AFTER_MS)
  return up
}
