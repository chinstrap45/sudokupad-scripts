// A `--url` link that loads no puzzle fails at once with one line saying why (#1661). Every page is the recording's or the test's own:
// no request reaches sudokupad.app unless the recording lacks a file, which is then fetched once and kept (`LIVE_OFFLINE=1` forbids it).
import assert from 'node:assert/strict'
import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, it } from 'node:test'
import { closeRouted, puzzleUrl, routeSudokuPad } from './cache.mjs'
import { gotoLivePuzzle, pictureOf } from './page.mjs'
import { openWith, useBrowser } from './session.mjs'

const browser = useBrowser()

const FIX = "a cut or mistyped scl link loads nothing, so check it is whole, or use the puzzle's short link"
const head = (url) => `${url} (${url.length} characters) loaded no puzzle: `
const line = (url, seen) => `${head(url)}${seen}; ${FIX}`
// A few seconds: the load-error grace is 2 s, and the framework wait 30 s.
const AT_ONCE_MS = 8000

// The recording, plus the pictures of SudokuPad's "already solved" dialog, which it shows on an empty board and the recording lacks.
const recorded = async (p) => {
  await routeSudokuPad(p)
  await p.route('**/images/*icon.png', (route) => route.fulfill({ status: 200, body: '' }))
}

const served = (answer) => (p) => p.route('https://sudokupad.app/**', (route) => route.fulfill(answer))

const open = (url, seed) => openWith(browser(), [], { url, seed })

const failsAtOnce = async (url, seed, expected) => {
  const from = Date.now()
  await assert.rejects(open(url, seed), (/** @type {Error} */ e) => {
    assert.match(e.message, expected)
    assert.ok(!e.message.includes('\n'), 'one line')
    return true
  })
  assert.ok(Date.now() - from < AT_ONCE_MS, `took ${Date.now() - from} ms`)
}

const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const exactly = (text) => new RegExp(`^${escaped(text)}$`)

describe('a --url link that loads no puzzle', () => {
  it('fails at once for a cut scl link, naming the link, its length and what SudokuPad logged', async () => {
    const url = puzzleUrl().slice(0, -10)
    // SudokuPad's line ends in its own JSON parser's words, so only its start is pinned.
    await failsAtOnce(url, recorded, new RegExp(`^${escaped(`${head(url)}SudokuPad logged "saveJsonUnzip:`)}.*; ${escaped(FIX)}$`))
  })

  it('fails at once for a document answering 431, naming the status', async () => {
    const url = 'https://sudokupad.app/scltoolong'
    await failsAtOnce(url, served({ status: 431, body: '' }), exactly(line(url, 'the page answered HTTP 431')))
  })

  it('fails at once when SudokuPad says it could not load the puzzle', async () => {
    const url = 'https://sudokupad.app/nosuchpuzzle'
    const body = "<script>console.error('Error in handleDOMContentLoaded > loadPuzzle():', 'TypeError: Failed to fetch')</script>"
    await failsAtOnce(url, served({ status: 200, contentType: 'text/html', body }),
      exactly(line(url, 'SudokuPad logged "Error in handleDOMContentLoaded > loadPuzzle(): TypeError: Failed to fetch"')))
  })

  it('names an empty board when SudokuPad says nothing', async () => {
    const context = await browser().newContext()
    try {
      const p = await context.newPage()
      await served({ status: 200, contentType: 'text/html', body: '<p>nothing here</p>' })(p)
      const url = 'https://sudokupad.app/blank'
      await assert.rejects(gotoLivePuzzle(p, url, { frameworkMs: 500 }), { message: line(url, 'an empty board') })
    } finally {
      await closeRouted(context)
    }
  })

  it('leaves a whole link alone: it opens, takes its picture, and logs no skip line or page error', async () => {
    const { context, p, errors } = await open(puzzleUrl(), recorded)
    try {
      const path = join(tmpdir(), `broken-link-${process.pid}.png`)
      await pictureOf(p, { path })
      assert.ok(readFileSync(path).length > 0)
      assert.deepEqual(errors, [])
      rmSync(path)
    } finally {
      await closeRouted(context)
    }
  })
})
