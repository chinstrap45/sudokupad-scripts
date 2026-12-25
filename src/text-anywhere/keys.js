import { CHANGES_PREFIX, KEY_PREFIX, NOTES_PREFIX } from '../../lib/note-keys.js'

// Every key was saved under this prefix before 0.45.0. Each is copied to its new name and kept, so a rolled-back version still finds it.
export const OLD_KEY_PREFIX = 'DrawTool_'
export const COLOR_KEY = KEY_PREFIX + 'color'
export const COLORS_KEY = KEY_PREFIX + 'colors'

export const WIDTH_KEY = KEY_PREFIX + 'width'
export const OUTLINE_KEY = KEY_PREFIX + 'outline'
export const OPACITY_KEY = KEY_PREFIX + 'opacity'
// The slider boxes: whether each slider shows in the panel, as Pen Tool Extras' "Slider in panel" boxes.
export const SIZE_SHOWN_KEY = KEY_PREFIX + 'sizeShown'
export const OPACITY_SHOWN_KEY = KEY_PREFIX + 'opacityShown'
export const BACKGROUND_KEY = KEY_PREFIX + 'background'
export const BOX_KEY = KEY_PREFIX + 'box'
export const FRAME_KEY = KEY_PREFIX + 'frame'
export const FONT_KEY = KEY_PREFIX + 'font'

const OLD_NOTES_PREFIX = OLD_KEY_PREFIX + 'drawing_'
// Where a version before undo marks kept the notes a Restart cleared; a load removes a leftover, and nothing else reads it.
export const RESTARTED_PREFIX = KEY_PREFIX + 'restarted_'

/** @param {string} key */
export const notesKey = (key) => NOTES_PREFIX + key
/** @param {string} key */
export const restartedKey = (key) => RESTARTED_PREFIX + key
/** @param {string} key */
export const changesKey = (key) => CHANGES_PREFIX + key

/** @param {string} key */
export const oldKey = (key) => {
  if (key.startsWith(NOTES_PREFIX)) return OLD_NOTES_PREFIX + key.slice(NOTES_PREFIX.length)
  return OLD_KEY_PREFIX + key.slice(KEY_PREFIX.length)
}

/** @param {string} key */
const newKey = (key) => key.startsWith(OLD_KEY_PREFIX) ? KEY_PREFIX + key.slice(OLD_KEY_PREFIX.length) : key
// Settings copied before 0.45.0 name the old keys; a new key beside its old twin wins.
/** @param {Record<string, any>} data */
export const withNewKeys = (data) => Object.fromEntries(Object.entries(data)
  .filter(([key]) => newKey(key) === key || !Object.hasOwn(data, newKey(key)))
  .map(([key, value]) => [newKey(key), value]))
