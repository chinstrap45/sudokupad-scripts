// What Puzzle History's live files share.
import { GM_PREFIX } from '../session.mjs'

/** @typedef {import('playwright').Page} Page */

// A page of the site with no script and nothing on it.
export const EMPTY_PAGE = 'https://sudokupad.app/puzzle-history-empty'
/** @param {Page} p */
export const serveEmptyPage = (p) => p.route(EMPTY_PAGE, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html>' }))

// Leaves first: SudokuPad saves and Puzzle History copies on the way out. Then the browser loses the site's data and keeps Tampermonkey's.
/** @param {Page} p */
export async function leaveAndClear (p) {
  await p.goto(EMPTY_PAGE)
  await p.evaluate((prefix) => Object.keys(window.localStorage).filter((key) => !key.startsWith(prefix)).forEach((key) => window.localStorage.removeItem(key)), GM_PREFIX)
}
