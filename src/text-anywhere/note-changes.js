import { widthFor } from './note-look.js'
import { noteOpacityPercent } from '../../lib/note-render.js'
/** @import { TextNote, Resizing } from './types.js' */

// With note undo off (the undo marks feature skipped), Clear all sends no mark and is final.
/**
 * @param {number} count
 * @param {boolean} undoable
 */
export const clearAsk = (count, undoable) => {
  if (count === 0) return null
  const after = undoable ? `Undo brings ${count === 1 ? 'it' : 'them'} back.` : 'This cannot be undone.'
  return count === 1
    ? { question: `Delete the note? ${after}`, button: 'Delete' }
    : { question: `Delete all ${count} notes? ${after}`, button: 'Delete all' }
}

// A color or background the notes do not share is null; a slider must show one value, so it shows the first note's (the oldest).
/** @param {TextNote[]} notes */
export function panelLooks (notes) {
  /**
   * @template T
   * @param {T[]} values
   * @returns {T | null}
   */
  const shared = (values) => values.every((v) => v === values[0]) ? values[0] : null
  return { color: shared(notes.map((note) => note.color)), width: widthFor(notes[0].size), opacity: noteOpacityPercent(notes[0]), bg: shared(notes.map((note) => Boolean(note.bg))) }
}

/**
 * @param {TextNote} note
 * @param {string} text
 * @param {TextNote | null} before
 */
export const noteChanged = (note, text, before) => text !== (before?.text ?? '') ||
  (before !== null && (note.color !== before.color || note.size !== before.size || noteOpacityPercent(note) !== noteOpacityPercent(before) || Boolean(note.bg) !== Boolean(before.bg) || String(note.box) !== String(before.box)))

// The notes before a gesture whose changes are saved as they go and sent as one undo mark when it ends: a slider drag, a held key, a typing session.
// `start` keeps the first notes it is given until `end` hands them back; `drop` forgets them, for an edit that sent no mark of its own.
export function noteHold () {
  /** @type {TextNote[] | null} */
  let held = null
  return {
    /** @param {TextNote[]} notes */
    start (notes) { held ??= notes.slice() },
    end () { const before = held; held = null; return before },
    drop () { held = null },
    active: () => held !== null
  }
}

// `index` is -1 for a note never saved. The index returned is -1 when the closing note left nothing.
/**
 * @param {TextNote[]} notes
 * @param {number} index
 * @param {TextNote} note
 * @param {string} text
 */
export const notesAfterClose = (notes, index, note, text) => {
  if (text === '') return { notes: notes.filter((_, i) => i !== index), index: -1 }
  if (index === -1) return { notes: [...notes, { ...note, text }], index: notes.length }
  return { notes: notes.map((other, i) => i === index ? { ...note, text } : other), index }
}

/**
 * @param {number} index
 * @param {boolean[]} keep
 */
export const indexAfterKeep = (index, keep) => index < 0 || !keep[index] ? -1 : keep.slice(0, index).filter(Boolean).length

// The open note's index and a resize after the notes `marks` marks false went. An open note that went is unsaved (-1, so closing it adds it back with what was typed),
// and so is its resize. A selected note's resize whose note went is cancelled, so its release saves nothing.
/**
 * @template {Pick<Resizing, 'index' | 'cancelled'>} R
 * @param {{ textBoxIndex: number | null, resizing: R | null }} open
 * @param {boolean[]} marks
 */
export function followKept ({ textBoxIndex, resizing }, marks) {
  const index = resizing && indexAfterKeep(resizing.index, marks)
  return {
    textBoxIndex: textBoxIndex === null ? null : indexAfterKeep(textBoxIndex, marks),
    resizing: resizing && { ...resizing, index, cancelled: resizing.cancelled || (textBoxIndex === null && index === -1) }
  }
}

// Whether deleting the selected notes first cancels the press `drag` (null when there is none). Any press holds note indexes: the one it began on (a Shift press too),
// the ones it moves, or the ones its selection rectangle covers.
/** @param {{ cancelled?: boolean } | null} drag */
export const pressCancelledByDelete = (drag) => drag !== null && !drag.cancelled

/**
 * @param {unknown} textBox
 * @param {number[]} selected
 */
export const lookTarget = (textBox, selected) => textBox ? 'open' : selected.length ? 'selected' : 'next'
