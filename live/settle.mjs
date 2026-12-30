// Not a check itself, so `live/**/*.live.mjs` skips it.

import { setTimeout as sleep } from 'node:timers/promises'

// How often `settle` and `stable` read, and the backstop for a page that never settles.
export const POLL_MS = 50
export const SETTLE_MS = 10000
// The value must hold this long after its last change before `settle` gives up on it, and before `stable` returns it: long enough for
// SudokuPad's own redraws to land one after another, short enough that a wrong expectation fails at once.
export const STABLE_MS = 300
// A value that never changes at all is read this long first, since the page may only start moving late.
export const FLOOR_MS = 1000
// How long one click gets to show its effect before `clickUntil` clicks again. The throttle it absorbs is a few hundred ms.
export const CLICK_TAKES_MS = 300

// A NaN (such as a missing script export) or negative duration would otherwise end the loop on the first read.
/**
 * @param {string} name
 * @param {number} ms
 * @param {boolean} [allowInfinity]
 */
function checkWait (name, ms, allowInfinity = false) {
  if (typeof ms !== 'number' || !(ms >= 0) || (!allowInfinity && !Number.isFinite(ms))) {
    throw new RangeError(`${name} must be a non-negative ${allowInfinity ? 'number' : 'finite number'}, got ${ms}`)
  }
}

// Returns the value once it equals `expected` (compared as JSON), or the last value once it has held for `quietMs` after its last change (FLOOR_MS
// when it never changed), so the caller's assert fails on a page that has stopped without waiting out `timeoutMs`. For something SudokuPad does late on
// purpose pass a longer `quietMs`, or `Infinity`.
/**
 * @template T
 * @param {() => T | Promise<T>} read
 * @param {unknown} expected
 * @param {number} [timeoutMs]
 * @param {number} [quietMs]
 * @returns {Promise<T>}
 */
export async function settle (read, expected, timeoutMs = SETTLE_MS, quietMs = STABLE_MS) {
  checkWait('timeoutMs', timeoutMs)
  checkWait('quietMs', quietMs, true)
  const want = JSON.stringify(expected)
  const start = Date.now()
  const deadline = start + timeoutMs
  let value = await read()
  let seen = JSON.stringify(value)
  let changedAt = start
  let changed = false
  while (seen !== want && Date.now() < deadline) {
    await sleep(POLL_MS)
    value = await read()
    const now = Date.now()
    if (JSON.stringify(value) !== seen) {
      seen = JSON.stringify(value)
      changedAt = now
      changed = true
    } else if (seen !== want && now - changedAt >= quietMs && (changed || now - start >= FLOOR_MS)) {
      break
    }
  }
  return value
}

// The value once it has held for STABLE_MS: for a value with no expected answer, such as a button's point while its dialog lays out. `equal` (default:
// as JSON) compares; a screenshot's Buffer needs its own. The hold runs from the end of the read that first returned the value to the start of a later
// read that returned it again, so slow reads on a loaded box cannot pass for a held value. Throws, with the last value, when still changing at `timeoutMs`.
/**
 * @template T
 * @param {() => T | Promise<T>} read
 * @param {number} [timeoutMs]
 * @param {(a: T, b: T) => boolean} [equal]
 * @returns {Promise<T>}
 */
export async function stable (read, timeoutMs = SETTLE_MS, equal = (a, b) => JSON.stringify(a) === JSON.stringify(b)) {
  checkWait('timeoutMs', timeoutMs)
  const deadline = Date.now() + timeoutMs
  let value = await read()
  let changedAt = Date.now()
  for (;;) {
    await sleep(POLL_MS)
    const startedAt = Date.now()
    if (startedAt > deadline) throw new Error(`the value did not stop changing in ${timeoutMs} ms; last ${JSON.stringify(value).slice(0, 200)}`)
    const next = await read()
    if (!equal(value, next)) {
      value = next
      changedAt = Date.now()
    } else if (startedAt - changedAt >= STABLE_MS) {
      return next
    }
  }
}

// The first reading that `holds`: for a read that checks itself, such as a region taken before and after a slow capture. The deadline is looked at only
// after a reading fails, so a slow read that holds is returned however long it took. Throws, with the last reading, when one fails past `timeoutMs`.
/**
 * @template T
 * @param {() => T | Promise<T>} read
 * @param {(reading: T) => unknown} holds
 * @param {number} [timeoutMs]
 * @param {number} [pollMs]
 * @returns {Promise<T>}
 */
export async function readUntil (read, holds, timeoutMs = SETTLE_MS, pollMs = POLL_MS) {
  checkWait('timeoutMs', timeoutMs)
  checkWait('pollMs', pollMs)
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const reading = await read()
    if (holds(reading)) return reading
    if (Date.now() > deadline) throw new Error(`no reading held in ${timeoutMs} ms; last ${JSON.stringify(reading).slice(0, 200)}`)
    await sleep(pollMs)
  }
}

// SudokuPad throttles refreshControls, which binds a new button's click handler, so a click just after a script is injected is dead. Clicks until `read`
// shows `expected`, each click given `clickTakesMs`, up to `deadlineMs`, and returns the last reading. A toggle passes a `clickTakesMs` longer than its
// effect, since a second click undoes the first.
/**
 * @template T
 * @param {() => unknown} click
 * @param {() => T | Promise<T>} read
 * @param {unknown} expected
 * @param {number} deadlineMs
 * @param {number} [clickTakesMs]
 * @returns {Promise<T>}
 */
export async function clickUntil (click, read, expected, deadlineMs, clickTakesMs = CLICK_TAKES_MS) {
  checkWait('deadlineMs', deadlineMs)
  checkWait('clickTakesMs', clickTakesMs)
  const deadline = Date.now() + deadlineMs
  let value
  do {
    await click()
    value = await settle(read, expected, clickTakesMs)
  } while (JSON.stringify(value) !== JSON.stringify(expected) && Date.now() < deadline)
  return value
}
