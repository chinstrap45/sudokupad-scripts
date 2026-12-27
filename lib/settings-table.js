import { isPlainObject } from './basics.js'
// A settings table is a list of rows: `name`, `key` (where it is stored), `read` (the one reader, for a saved value and a pasted one: undefined refuses the value),
// `fallback` (what a refused saved value reads as), and optionally `dialog` (the settings dialog sets it) and `envelope`
// (the store module's `{ load: loadEnveloped, save: saveEnveloped }`, for a value kept as `{ v, data }`; `read` is then the strict reader of `loadEnveloped`).
// A row that takes any value, a bad paste included, has a `read` that never refuses. A strict reader's name starts `saved`.
/** @param {unknown} data */
export const savedBoolean = (data) => (typeof data === 'boolean' ? data : undefined)

/**
 * @template T
 * @param {readonly T[]} values
 * @returns {(data: unknown) => T | undefined}
 */
export const oneOf = (values) => (data) => (values.includes(/** @type {T} */ (data)) ? /** @type {T} */ (data) : undefined)

/**
 * @param {unknown} a
 * @param {unknown} b
 */
export function sameValue (a, b) {
  return a === b || (isPlainObject(a) && isPlainObject(b) && Object.keys(a).every((name) => a[name] === b[name]))
}

/** @param {SettingsRow[]} rows */
export const tableKeys = (rows) => rows.map((row) => row.key)

/**
 * @param {SettingsRow[]} rows
 * @returns {Record<string, any>}
 */
export const tableDefaults = (rows) => Object.fromEntries(rows.map((row) => [row.name, row.fallback]))

/**
 * @param {SettingsRow} row
 * @param {Store} store
 */
const readRow = (row, store) => (row.envelope ? row.envelope.load(store, row).value : row.read(store.getData(row.key))) ?? row.fallback

/**
 * @param {SettingsRow[]} rows
 * @param {Store} store
 * @param {'name' | 'key'} by
 * @returns {Record<string, any>}
 */
const readByField = (rows, store, by) => Object.fromEntries(rows.map((row) => [row[by], readRow(row, store)]))

/**
 * @param {SettingsRow[]} rows
 * @param {Store} store
 */
export const readTable = (rows, store) => readByField(rows, store, 'name')

// The same values by stored key, defaults included, so a paste can put a setting back to its default.
/**
 * @param {SettingsRow[]} rows
 * @param {Store} store
 */
export const copiedTable = (rows, store) => readByField(rows, store, 'key')

/** @param {SettingsRow[]} rows */
export const pasteReaders = (rows) => Object.fromEntries(rows.map(({ key, read }) => [key, read]))

/**
 * @param {SettingsRow[]} rows
 * @param {Record<string, unknown>} draft
 * @param {Record<string, unknown>} now
 */
export const changedRows = (rows, draft, now) => rows.filter((row) => !sameValue(draft[row.name], now[row.name]))

/**
 * @param {SettingsRow[]} rows
 * @param {Record<string, unknown>} draft
 * @param {Record<string, unknown>} values
 */
export const withPasted = (rows, draft, values) => ({ ...draft, ...Object.fromEntries(rows.filter((row) => row.key in values).map((row) => [row.name, values[row.key]])) })

// A value at its fallback removes its key, so a fallback that changes later reaches everyone who never chose another.
/**
 * @param {Store} store
 * @param {SettingsRow} row
 * @param {unknown} value
 */
export function saveRow (store, row, value) {
  if (sameValue(value, row.fallback)) store.removeData(row.key)
  else if (row.envelope) row.envelope.save(store, row.key, value)
  else store.setData(row.key, value)
}

/**
 * @param {Store} store
 * @param {SettingsRow[]} rows
 * @param {Record<string, unknown>} values
 */
export const saveTable = (store, rows, values) => rows.forEach((row) => saveRow(store, row, values[row.name]))

// The names of the rows a paste carries, which it writes whether changed or not.
/**
 * @param {SettingsRow[]} rows
 * @param {Record<string, unknown>} values
 */
export const pastedNames = (rows, values) => new Set(rows.filter((row) => row.key in values).map((row) => row.name))

// A Save writes only the rows the player changed in this tab (`draft` against `current`, what the tab holds), so a row another tab saved since is left as it is.
// A row whose value is an object is saved entry by entry: the entries changed here go over the ones saved now.
// `forced` names rows written whole, whether changed or not (Restore defaults sets every row it shows). Returns the rows it wrote.
/**
 * @param {Store} store
 * @param {SettingsRow[]} rows
 * @param {Record<string, unknown>} draft
 * @param {Record<string, unknown>} current
 * @param {Set<string>} [forced]
 */
export function saveChangedTable (store, rows, draft, current, forced = new Set()) {
  const changed = rows.filter((row) => forced.has(row.name) || changedRows([row], draft, current).length > 0)
  /** @param {SettingsRow} row */
  const toSave = (row) => {
    const [value, held] = [draft[row.name], current[row.name]]
    if (forced.has(row.name) || !isPlainObject(value) || !isPlainObject(held)) return value
    return { ...readRow(row, store), ...Object.fromEntries(Object.entries(value).filter(([entry, now]) => now !== held[entry])) }
  }
  for (const row of changed) saveRow(store, row, toSave(row))
  return changed
}

// A value at its default leaves no key (`saveRow`), so a default that changes later reaches everyone who never chose another. `saveChanged` writes only the rows changed in this tab and the `forced` ones
// (a paste's, Restore defaults'), so a row another tab saved since is left. `readers` come from `pasteRows` where a paste is stricter than a saved value; `pasted` is `current` with only the pasted rows changed.
/**
 * @param {SettingsRow[]} rows
 * @param {SettingsRow[]} [pasteRows]
 */
export function settingsOf (rows, pasteRows = rows) {
  return {
    rows,
    defaults: tableDefaults(rows),
    /** @param {Store} store */
    read: (store) => readTable(rows, store),
    /**
     * @param {Store} store
     * @param {Record<string, unknown>} values
     */
    save: (store, values) => saveTable(store, rows, values),
    /**
     * @param {Store} store
     * @param {Record<string, unknown>} draft
     * @param {Record<string, unknown>} current
     * @param {Set<string>} [forced]
     */
    saveChanged: (store, draft, current, forced) => saveChangedTable(store, rows, draft, current, forced),
    readers: pasteReaders(pasteRows),
    /** @param {Store} store */
    copied: (store) => JSON.stringify(copiedTable(rows, store)),
    /**
     * @param {Record<string, unknown>} current
     * @param {Record<string, unknown>} values
     */
    pasted: (current, values) => withPasted(rows, current, values)
  }
}
