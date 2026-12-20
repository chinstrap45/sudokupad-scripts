// What Progress Backup reads off a Logic Masters puzzle page: the puzzle's difficulty and the SudokuPad links in the setter's text. It
// requests nothing; it reads the page it is on.
import { saveDifficulty } from './backups.js'

const HOST = 'logic-masters.de'
const PUZZLE_PAGE = '/Raetsel/zeigen.php'
// The hosts the header matches, so a link to one of them opens with this script running.
const SUDOKUPAD_HOST = /(^|\.)(sudokupad\.app|crackingthecryptic\.com)$/
// SudokuPad saves a `shortid` no longer than this (its `MaxShortidLength`).
const LONGEST_SHORTID = 200

// The id SudokuPad opens a link under, as its `getPuzzleId` reads it, or null for a link that is not one to a puzzle. A link that carries the
// puzzle itself gives its packed text, which no saved progress is known by.
function linkIdOf (href) {
  try {
    const url = new URL(href.replaceAll('&amp;', '&'))
    if (!SUDOKUPAD_HOST.test(url.hostname)) return null
    const query = /[?&]puzzleid=([^&]+)/.exec(url.search)
    const id = decodeURIComponent(query ? query[1] : url.pathname.replace(/^\/(sudoku\/)?/, ''))
    return id && id.length <= LONGEST_SHORTID ? id : null
  } catch (error) {
    // A relative link (`new URL`'s TypeError) and an address that cannot be decoded (URIError) name no puzzle.
    if (!(error instanceof TypeError || error instanceof URIError)) throw error
    return null
  }
}

// The setter's text is between `rp_html` and the site's end comment, so a link in a comment below it is not the puzzle's. The difficulty is the
// level picture in the column beside it; a puzzle not yet rated has none, and gives null.
/** @param {string} html a Logic Masters page @returns {{ difficulty: number, ids: string[] } | null} */
export function readPuzzlePage (html) {
  const start = html.indexOf('class="rp_html"')
  const end = html.indexOf('<!-- HTML-Code des Raetsels: Ende -->')
  if (start < 0 || end < start) return null
  const level = /class="rightcolumn"[\s\S]*?bilder\/level([1-5])\.png/.exec(html.slice(end))
  if (!level) return null
  const links = [...html.slice(start, end).matchAll(/<a\s[^>]*?href="([^"]*)"/g)]
  const ids = links.map((link) => linkIdOf(link[1])).filter((id) => id !== null)
  return { difficulty: Number(level[1]), ids: [...new Set(ids)] }
}

// The `?.` is for a page with no location, as the tests' stand-in page is.
export function recordDifficulty () {
  if (window.location?.hostname !== HOST || !window.location.pathname.endsWith(PUZZLE_PAGE)) return
  const found = readPuzzlePage(document.documentElement.outerHTML)
  found?.ids.forEach((id) => saveDifficulty(id, found.difficulty))
}
