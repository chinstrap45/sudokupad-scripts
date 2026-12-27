import { snapshotStore } from './settings-dialog.js'
import { tableKeys, changedRows, pastedNames } from './settings-table.js'

// A Save writes the rows Restore defaults set and a paste carries whether they look changed or not, since another tab may have saved something else since. A script draws the boxes (`show`).
/**
 * @param {{ table: ReturnType<typeof import('./settings-table.js').settingsOf>, store: Store, current: () => Record<string, any>, apply: (values: Record<string, any>) => void, show: (name: string) => void, runInDialog: (read: () => string) => string, canRestore?: (name: string) => boolean }} context
 */
export function settingsDraft ({ table, store, current, apply, show, runInDialog, canRestore = () => true }) {
  const { rows } = table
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
