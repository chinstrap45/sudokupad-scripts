// The names Text Anywhere saves its notes under through `Framework.setData`, which Puzzle History copies.
export const KEY_PREFIX = 'TextAnywhere_'
export const NOTES_PREFIX = KEY_PREFIX + 'notes_'
export const INDEX_KEY = KEY_PREFIX + 'index'
// A puzzle's starting set and the change each undo mark on its undo stack carries (src/text-anywhere/undo-marks.js); `notes_` keeps holding the notes shown.
export const CHANGES_PREFIX = KEY_PREFIX + 'changes_'
// The settings that change how a note is drawn, which Puzzle History's pictures read.
export const COLORS_KEY = KEY_PREFIX + 'colors'
export const OUTLINE_KEY = KEY_PREFIX + 'outline'
export const BOX_KEY = KEY_PREFIX + 'box'
export const FRAME_KEY = KEY_PREFIX + 'frame'
export const FONT_KEY = KEY_PREFIX + 'font'
