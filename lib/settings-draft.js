import { snapshotStore } from './settings-dialog.js'
import { tableKeys, changedRows, pastedNames } from './settings-table.js'

/**
 * The draft of a settings dialog over one table (`settingsOf`): the values the boxes hold, the names Restore defaults set, and the steps that read them. A script draws the boxes.
 * A Save writes the rows changed in this tab and those Restore defaults set, whether they look changed or not (a paste's rows likewise): another tab may have saved something else since.
 * `current` reads the values in force, `apply` puts a set in force, `show` draws one row of the draft, and `canRestore` says which rows Restore defaults sets (UI Tweaks leaves a disabled switch).
 * @param {{ rows: SettingsRow[], table: ReturnType<typeof import('./settings-table.js').settingsOf>, store: Store, current: () => Record<string, any>, apply: (values: Record<string, any>) => void, show: (name: string) => void, runInDialog: (read: () => string) => string, canRestore?: (name: string) => boolean }} context
 */
export function settingsDraft ({ rows, table, store, current, apply, show, runInDialog, canRestore = () => true }) {
  /** @type {Record<string, any>} */
  const draft = { ...current() }
  /** @type {Set<string>} */
  const restored = new Set()
  /** @param {Record<string, any>} values */
  function paste (values) {
    const next = table.pasted(current(), values)
    table.saveChanged(store, next, current(), pastedNames(rows, values))
    apply(next)
    rows.filter((row) => row.key in values).forEach((row) => {
      draft[row.name] = next[row.name]
      show(row.name)
    })
  }
  return {
    draft,
    changed: () => changedRows(rows, draft, current()).length > 0 || restored.size > 0,
    snapshot: () => snapshotStore(store, tableKeys(rows), () => {
      const was = current()
      return () => apply(was)
    }),
    save: () => {
      table.saveChanged(store, draft, current(), restored)
      apply({ ...draft })
    },
    restore: () => rows.filter((row) => canRestore(row.name)).forEach((row) => {
      draft[row.name] = table.defaults[row.name]
      restored.add(row.name)
      show(row.name)
    }),
    paste,
    copyPaste: { copied: () => runInDialog(() => table.copied(store)), readers: table.readers, apply: paste }
  }
}
