// What Puzzle History's live files share.
import assert from 'node:assert/strict'
import { GM_PREFIX } from '../session.mjs'

/** @typedef {import('playwright').Page} Page */

// A page of the site with no script and nothing on it.
export const EMPTY_PAGE = 'https://sudokupad.app/puzzle-history-empty'
/** @param {Page} p */
export const serveEmptyPage = (p) => p.route(EMPTY_PAGE, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html>' }))

export const RESTORE_DIALOG = 'dialog.puzzle-history-restore'
// Longer than the script waits before it opens an offer: a "nothing happened" window.
const OFFER_WOULD_SHOW_MS = 600
/** @param {Page} p */
export async function offersNothing (p) {
  await p.waitForTimeout(OFFER_WOULD_SHOW_MS)
  assert.equal(await p.locator(RESTORE_DIALOG).count(), 0)
}

// The browser loses the site's data and keeps Tampermonkey's.
/** @param {Page} p */
export const clearSite = (p) => p.evaluate((prefix) => Object.keys(window.localStorage).filter((key) => !key.startsWith(prefix)).forEach((key) => window.localStorage.removeItem(key)), GM_PREFIX)

// Leaves first: SudokuPad saves and Puzzle History copies on the way out.
/** @param {Page} p */
export async function leaveAndClear (p) {
  await p.goto(EMPTY_PAGE)
  await clearSite(p)
}
