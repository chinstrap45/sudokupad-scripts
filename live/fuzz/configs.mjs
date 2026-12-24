// The fuzz generator's named configurations (`--config`). A path replays only under the configuration it was found with, so a replay command names it. Not a check itself.
import { ACTION_SETTLE_MS } from './engine.mjs'

// The fixed wait first, so a shrink that does not need the timing ends there.
export const WAITS = [ACTION_SETTLE_MS, 0, 300]

export const CONFIGS = {
  current: {},
  'varied-wait': { waits: WAITS },
  'busy-start': { busyStart: true },
  'varied-wait+busy-start': { waits: WAITS, busyStart: true },
  'long-40': { maxCommands: 40, nonEmpty: true },
  'long-50': { maxCommands: 50, nonEmpty: true },
  'busy-start+long-40': { busyStart: true, maxCommands: 40, nonEmpty: true },
  'reload-after-settings': { reloadAfterSettings: true },
  'busy-start+reload-after-settings': { busyStart: true, reloadAfterSettings: true }
}

export const DEFAULT_CONFIG = 'current'

/** @param {string} name */
export function configOptions (name) {
  const options = CONFIGS[name]
  if (!options) throw new Error(`no configuration "${name}"; known: ${Object.keys(CONFIGS).join(', ')}`)
  return options
}

// Each name must be known and named once: a repeat would put its runs twice into one column of the table.
/** @param {string[]} names */
export function configNames (names) {
  names.forEach(configOptions)
  const repeated = names.find((name, i) => names.indexOf(name) !== i)
  if (repeated) throw new Error(`--config ${repeated} is named twice`)
  return names
}
