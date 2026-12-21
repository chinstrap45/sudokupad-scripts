import { reachOf } from './changed.mjs'
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { contextOptionsFor, keepMouseInWindow, captureConsoleErrors, collectPageErrors, collectSkipLines, collectWarnings, gotoLivePuzzle, openPage, PICTURE_CONTEXT, PICTURE_SETTINGS, pictureOf, VIEWPORT } from './page.mjs'
import { openWith } from './session.mjs'
import { guardIds } from '../script-registry.js'

/** @typedef {import('playwright').Page & { say: (type: string, text: string) => void, raise: (e: unknown) => void }} FakePage */
const fakePage = () => {
  const listeners = {}
  return /** @type {FakePage} */ (/** @type {unknown} */ ({
    on: (event, fn) => { listeners[event] = fn },
    say: (type, text) => listeners.console({ type: () => type, text: () => text }),
    raise: (e) => listeners.pageerror(e)
  }))
}

describe('collectPageErrors', () => {
  it('collects an uncaught error with its message and stack, so a failing assertion shows where it came from', () => {
    const page = fakePage()
    const errors = []
    collectPageErrors(page, errors)
    const e = new TypeError('boom')
    page.raise(e)
    assert.equal(errors.length, 1)
    assert.match(errors[0], /^TypeError: boom\n\s+at /)
    assert.equal(errors[0], e.stack)
  })

  it('falls back to the text when the error has an empty stack, as Playwright sends a thrown string', () => {
    const page = fakePage()
    const errors = []
    collectPageErrors(page, errors)
    const e = new Error('plain string')
    e.stack = ''
    page.raise(e)
    assert.deepEqual(errors, ['Error: plain string'])
  })

  it('leaves out what Firefox reports of SudokuPad\'s own loading cut off by a navigation, and keeps another error', () => {
    const page = fakePage()
    const errors = []
    collectPageErrors(page, errors)
    const raise = (stack) => page.raise(Object.assign(new Error(), { stack }))
    raise('TypeError: NetworkError when attempting to fetch resource.\n    at F.getSudokuPadConfig (https://sudokupad.app/framework.js?v=1:643:54)')
    raise('AbortError: The operation was aborted. \n    at F.getSudokuPadConfig (https://sudokupad.app/framework.js?v=1:643:94)')
    raise('uncaught exception: Event { isTrusted }\n    at P.attachElem (https://sudokupad.app/feature-emoji.js?v=1:203:10)')
    const kept = ['TypeError: NetworkError when attempting to fetch resource.\n    at save (https://sudokupad.app/sclN4:1:1)', 'TypeError: x is null\n    at F.getSudokuPadConfig (https://sudokupad.app/framework.js?v=1:643:54)']
    kept.forEach(raise)
    assert.deepEqual(errors, kept)
  })

  it('leaves out an Event rejection with no stack, whoever\'s it was: Firefox names no source', () => {
    const page = fakePage()
    const errors = []
    collectPageErrors(page, errors)
    page.raise(Object.assign(new Error(), { stack: 'uncaught exception: Event { isTrusted }' }))
    assert.deepEqual(errors, [])
  })
})

describe('captureConsoleErrors', () => {
  it('collects a console.error line, leaves out a failed resource, and leaves a skip line to collectSkipLines', () => {
    const page = fakePage()
    const errors = []
    captureConsoleErrors(page, errors)
    page.say('error', 'boom')
    page.say('error', 'Failed to load resource: net::ERR_FAILED')
    page.say('warning', 'dark-page: settings skipped because SudokuPad has no Framework.addSetting')
    assert.deepEqual(errors, ['console.error: boom'])
  })
})

describe('captureConsoleErrors and collectSkipLines together', () => {
  it('collect a skip line logged at console.error once, and not at all when it is declared', () => {
    const page = fakePage()
    const errors = []
    captureConsoleErrors(page, errors)
    collectSkipLines(page, errors, [/^text-anywhere: /])
    page.say('error', 'dark-page: settings skipped because SudokuPad has no Framework.addSetting')
    page.say('error', 'text-anywhere: marks skipped because SudokuPad has no grid.rows')
    assert.deepEqual(errors, ['console.error: dark-page: settings skipped because SudokuPad has no Framework.addSetting'])
  })
})

describe('collectSkipLines', () => {
  it('collects the skip line of each script and nothing else', () => {
    const page = fakePage()
    const errors = []
    collectSkipLines(page, errors)
    assert.ok(guardIds().length > 0)
    // Each script's guard id: Auto Color Cells keeps the one of its old name (#1620).
    const skips = guardIds().map((id) => `${id}: marks skipped because SudokuPad has no grid.rows`)
    skips.push('pen-tool-extras: marks, pen erase skipped because SudokuPad changed: TypeError: boom')
    for (const line of skips) page.say('warning', line)
    for (const line of ['deprecated API in use', 'pen-tool-extras: pasted 3 settings, skipped 1', 'text-anywhere: could not undo marks',
      'other-script: marks skipped because SudokuPad has no grid.rows', 'pen-tool-extras: marks skipped: SudokuPad has no grid.rows']) page.say('warning', line)
    assert.deepEqual(errors, skips.map((line) => `console.warn: ${line}`))
  })

  it('collects a skip line of any console type', () => {
    const page = fakePage()
    const errors = []
    collectSkipLines(page, errors)
    page.say('log', 'text-anywhere: marks skipped because SudokuPad has no grid.rows')
    assert.deepEqual(errors, ['console.log: text-anywhere: marks skipped because SudokuPad has no grid.rows'])
  })

  it('leaves out a skip line a declared pattern matches and collects the rest', () => {
    const page = fakePage()
    const errors = []
    collectSkipLines(page, errors, [/^pen-tool-extras: marks skipped because/])
    page.say('warning', 'pen-tool-extras: marks skipped because SudokuPad has no grid.rows')
    page.say('warning', 'pen-tool-extras: pen erase skipped because SudokuPad has no grid.rows')
    assert.deepEqual(errors, ['console.warn: pen-tool-extras: pen erase skipped because SudokuPad has no grid.rows'])
  })
})

describe('collectWarnings', () => {
  it('collects the text of each console warning the pattern matches, and no other type or warning', () => {
    const page = fakePage()
    const warned = []
    collectWarnings(page, warned, /^dark-page: /)
    page.say('warning', 'dark-page: saved color skipped')
    page.say('error', 'dark-page: an error, not a warning')
    page.say('log', 'dark-page: a log line')
    page.say('warning', 'ui-tweaks: another script')
    assert.deepEqual(warned, ['dark-page: saved color skipped'])
  })

  it('collects every warning with no pattern', () => {
    const page = fakePage()
    const warned = []
    collectWarnings(page, warned)
    page.say('warning', 'a')
    page.say('info', 'b')
    page.say('warning', 'c')
    assert.deepEqual(warned, ['a', 'c'])
  })
})

describe('the picture options', () => {
  it('are one 1200x900 viewport at a device scale of 1 in the light color scheme, with peeking Sven the only planted setting', () => {
    assert.deepEqual(PICTURE_CONTEXT, { viewport: VIEWPORT, deviceScaleFactor: 1, colorScheme: 'light' })
    assert.deepEqual(PICTURE_SETTINGS, { hidesvenpeek: true })
  })

  const recordingBrowser = () => {
    const seen = []
    const fake = { browserType: () => ({ name: () => 'chromium' }), newContext: async (options) => { seen.push(options); throw new Error('stop') } }
    return { seen, browser: /** @type {import('playwright').Browser} */ (/** @type {unknown} */ (fake)) }
  }

  it('make every context openPage and openWith open: a Chromium default would pass a page check, so the options are read where they are passed', async () => {
    for (const open of [openPage, (browser) => openWith(browser, [])]) {
      const { seen, browser } = recordingBrowser()
      await assert.rejects(open(browser), /stop/)
      assert.deepEqual(seen[0], PICTURE_CONTEXT)
    }
  })

  it('let a check override an option it needs', async () => {
    const { seen, browser } = recordingBrowser()
    await assert.rejects(openPage(browser, { contextOptions: { deviceScaleFactor: 2 } }), /stop/)
    assert.equal(seen[0].deviceScaleFactor, 2)
  })

  const fakePage = (/** @type {string[]} */ calls, dialogs = 0) => /** @type {import('playwright').Page} */ (/** @type {unknown} */ ({
    keyboard: { press: async (k) => calls.push(`press ${k}`) },
    evaluate: async () => calls.push('evaluate'),
    mouse: { move: async (x, y) => calls.push(`move ${x},${y}`) },
    waitForFunction: async () => calls.push('animations done'),
    locator: (selector) => ({
      count: async () => dialogs,
      first: () => ({ screenshot: async (o) => calls.push(`shot ${selector} ${JSON.stringify(o)}`) })
    }),
    screenshot: async (o) => calls.push(`shot page ${JSON.stringify(o)}`)
  }))

  it('pictureOf quiets the page before it takes a picture, and takes it with animations disabled', async () => {
    const calls = []
    await pictureOf(fakePage(calls), { path: 'a.png' })
    assert.deepEqual(calls, ['press Escape', 'evaluate', 'move 0,0', 'animations done', 'evaluate', 'shot page {"path":"a.png","animations":"disabled","caret":"hide"}'])
  })

  it('pictureOf crops to the selector when one is given', async () => {
    const calls = []
    await pictureOf(fakePage(calls), { path: 'a.png', selector: '.board' })
    assert.ok(calls.at(-1).startsWith('shot .board'))
  })

  it('pictureOf takes no picture while a dialog is open', async () => {
    const calls = []
    await assert.rejects(pictureOf(fakePage(calls, 1), { path: 'a.png' }), /dialog is still open/)
    assert.ok(!calls.some((c) => c.startsWith('shot')))
  })

  it('pictureOf with keepDialog leaves the dialog: no Escape, no refusal', async () => {
    const calls = []
    await pictureOf(fakePage(calls, 1), { path: 'a.png', keepDialog: true })
    assert.ok(!calls.includes('press Escape'))
    assert.ok(calls.at(-1).startsWith('shot page'))
  })
})

// The branches a CI run with no Chromium can reach; `broken-link.live.mjs` has the real pages.
describe('gotoLivePuzzle', () => {
  const url = 'https://sudokupad.app/scltoolong'
  // A page whose navigation answers `status` (none when undefined) and fails with `failure` when given.
  const answering = (/** @type {{ status?: number, failure?: string }} */ { status, failure }) => {
    const listeners = {}
    const frame = {}
    return /** @type {import('playwright').Page} */ (/** @type {unknown} */ ({
      on: (event, fn) => { listeners[event] = fn },
      mainFrame: () => frame,
      goto: async () => {
        if (status !== undefined) listeners.response({ request: () => ({ isNavigationRequest: () => true }), frame: () => frame, status: () => status })
        if (failure !== undefined) throw new Error(failure)
      }
    }))
  }
  const message = (seen) => `${url} (32 characters) loaded no puzzle: ${seen}; a cut or mistyped scl link loads nothing, so check it is whole, or use the puzzle's short link`

  it('names the status of a navigation Chromium fails outright', async () => {
    await assert.rejects(gotoLivePuzzle(answering({ status: 431, failure: 'net::ERR_HTTP_RESPONSE_CODE_FAILURE' }), url), { message: message('the page answered HTTP 431') })
  })

  it('names the status of an error page that loads', async () => {
    await assert.rejects(gotoLivePuzzle(answering({ status: 404 }), url), { message: message('the page answered HTTP 404') })
  })

  it('does not wait for a load an empty error page never fires, as in Firefox', { timeout: 2000 }, async () => {
    const page = answering({ status: 404 })
    const answered = page.goto
    page.goto = () => { answered.call(page, url); return new Promise(() => {}) }
    await assert.rejects(gotoLivePuzzle(page, url), { message: message('the page answered HTTP 404') })
  })

  it('keeps a navigation that fails with no status to one line naming the link', async () => {
    await assert.rejects(gotoLivePuzzle(answering({ failure: 'page.goto: net::ERR_NAME_NOT_RESOLVED\nCall log:' }), url),
      { message: message('the page did not load (page.goto: net::ERR_NAME_NOT_RESOLVED)') })
  })
})

describe('page.mjs', () => {
  it('loads nothing that loads session.mjs, which imports it: no import cycle', () => {
    assert.ok(!reachOf(['live/page.mjs']).get('live/page.mjs').has('live/session.mjs'))
  })
})

describe('contextOptionsFor', () => {
  const asked = { viewport: null, permissions: ['clipboard-read', 'clipboard-write', 'geolocation'] }

  it('asks Firefox for no clipboard permission, which it rejects by name, and keeps the rest', () => {
    assert.deepEqual(contextOptionsFor('firefox', asked), { viewport: null, permissions: ['geolocation'] })
    assert.deepEqual(contextOptionsFor('firefox', { viewport: null }), { viewport: null })
  })

  it('leaves Chromium what it was asked for', () => {
    assert.deepEqual(contextOptionsFor('chromium', asked), asked)
  })
})

describe('keepMouseInWindow', () => {
  it('moves to a point outside the window at the window\'s edge, and one inside as asked', async () => {
    const moves = []
    const p = /** @type {any} */ ({ viewportSize: () => ({ width: 100, height: 50 }), mouse: { move: async (x, y) => moves.push([x, y]) } })
    keepMouseInWindow(p)
    await p.mouse.move(-20, 500)
    await p.mouse.move(10, 20)
    assert.deepEqual(moves, [[0, 49], [10, 20]])
  })
})
