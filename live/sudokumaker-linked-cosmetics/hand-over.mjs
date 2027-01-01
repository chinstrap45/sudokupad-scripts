// What SudokuMaker hands to SudokuPad, read at the page's edge (#2378, docs/agents/sudokumaker.md § The hand-over). Not a check.
// Playtest and the SudokuPad export both end in one POST to sudokupad.app/admin/createlink whose body holds `scl` and the puzzle, LZ-compressed
// and written base64. The route below answers that request and the popup's page itself, so no request reaches SudokuPad; a test reads what the
// route saw.
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/='
const SUDOKUPAD = 'https://sudokupad.app/**'

// The inverse of the app's `compressToBase64` (the LZ-string format): six bits a character, each token read with a width that grows with the dictionary.
/** @param {string} text @returns {string} */
export function decompressBase64 (text) {
  let index = 0
  let held = 0
  let left = 0
  /** @param {number} count */
  const read = (count) => {
    let value = 0
    for (let i = 0; i < count; i++) {
      if (left === 0) {
        if (index >= text.length) throw new Error('the compressed text ends early')
        held = ALPHABET.indexOf(text[index++])
        left = 6
      }
      value |= ((held >> --left) & 1) << i
    }
    return value
  }
  /** @type {string[]} */
  const dictionary = ['0', '1', '2']
  const literal = (/** @type {number} */ kind) => String.fromCharCode(read(kind === 0 ? 8 : 16))
  let width = 3
  let enlargeIn = 4
  const first = read(2)
  if (first === 2) return ''
  let previous = literal(first)
  dictionary.push(previous)
  const out = [previous]
  for (;;) {
    let code = read(width)
    if (code === 2) return out.join('')
    if (code < 2) {
      dictionary.push(literal(code))
      code = dictionary.length - 1
      enlargeIn--
    }
    if (enlargeIn === 0) { enlargeIn = 2 ** width; width++ }
    const entry = code < dictionary.length ? dictionary[code] : previous + previous[0]
    if (code > dictionary.length) throw new Error('the compressed text names an entry that is not there')
    out.push(entry)
    dictionary.push(previous + entry[0])
    enlargeIn--
    previous = entry
    if (enlargeIn === 0) { enlargeIn = 2 ** width; width++ }
  }
}

/**
 * Answers every request to sudokupad.app on `context` itself: the hand-over's POST with a made-up short link, and the popup's page with an empty one.
 * `seen` lists each request as `METHOD url`; `puzzles` holds the puzzle of each POST, parsed.
 * @param {import('playwright').BrowserContext} context
 */
export async function catchHandOver (context) {
  /** @type {string[]} */
  const seen = []
  /** @type {any[]} */
  const puzzles = []
  await context.route(SUDOKUPAD, async (route) => {
    const request = route.request()
    seen.push(`${request.method()} ${request.url()}`)
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/admin/createlink') {
      const { puzzle } = JSON.parse(request.postData() ?? '{}')
      if (!String(puzzle).startsWith('scl')) throw new Error('the hand-over is not an scl puzzle')
      puzzles.push(JSON.parse(decompressBase64(String(puzzle).slice(3))))
      await route.fulfill({ json: { result: 'success', shortid: 'made-up' } })
    } else {
      await route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>stopped</title>' })
    }
  })
  return { seen, puzzles }
}
