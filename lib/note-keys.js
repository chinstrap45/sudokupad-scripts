// The names Text Anywhere saves its notes under through `Framework.setData`, which Progress Backup copies (#1693).
export const KEY_PREFIX = 'TextAnywhere_'
export const NOTES_PREFIX = KEY_PREFIX + 'notes_'
export const INDEX_KEY = KEY_PREFIX + 'index'
// A puzzle's starting set and the change each undo mark on its undo stack carries (src/text-anywhere/undo-marks.js); `notes_` keeps holding the notes shown.
export const CHANGES_PREFIX = KEY_PREFIX + 'changes_'
