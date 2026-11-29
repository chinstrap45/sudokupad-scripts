import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openOptions, parseArgs, USAGE } from './look.mjs'
import { PICTURE_CONTEXT, PICTURE_SETTINGS, readyForPicture, pictureOf, VIEWPORT } from './page.mjs'

const FILES = ['color-by-digit.user.js', 'pen-tool-extras.user.js', 'text-anywhere.user.js']

describe('parseArgs', () => {
  it('takes every script, no settings and the normal tool by default', () => {
    assert.deepEqual(parseArgs(['--screenshot', 'a.png'], FILES), {
      scripts: FILES, settings: [], eval: undefined, screenshot: 'a.png', selector: undefined, tool: 'normal', url: undefined
    })
  })

  it('names a script with or without .user.js and keeps the order of the repo, not of the command', () => {
    const { scripts } = parseArgs(['--scripts', 'text-anywhere,pen-tool-extras.user.js', '--eval', 's.js'], FILES)
    assert.deepEqual(scripts, ['pen-tool-extras.user.js', 'text-anywhere.user.js'])
  })

  it('refuses a script it does not know, listing the ones it does', () => {
    assert.throws(() => parseArgs(['--scripts', 'nope', '--eval', 's.js'], FILES), /no script "nope".*color-by-digit/)
  })

  it('splits a setting at its first =, so the value may hold one', () => {
    const { settings } = parseArgs(['--setting', 'PenColor_thickness=9', '--setting', 'A_b={"x":"y=z"}', '--eval', 's.js'], FILES)
    assert.deepEqual(settings, [['PenColor_thickness', '9'], ['A_b', '{"x":"y=z"}']])
  })

  it('refuses a setting with no =', () => {
    assert.throws(() => parseArgs(['--setting', 'PenColor_thickness', '--eval', 's.js'], FILES), /KEY=VALUE/)
  })

  it('reads the tool, the snippet file and the crop selector', () => {
    const got = parseArgs(['--tool', 'pen', '--eval', 's.js', '--screenshot', 'a.png', '--selector', '.board'], FILES)
    assert.deepEqual([got.tool, got.eval, got.screenshot, got.selector], ['pen', 's.js', 'a.png', '.board'])
  })

  for (const [why, argv, message] of [
    ['a run that does nothing', [], /nothing to do/],
    ['a selector with no screenshot', ['--selector', '.board', '--eval', 's.js'], /--selector crops a --screenshot/],
    ['an unknown flag', ['--bogus', '--eval', 's.js'], /unknown flag --bogus/],
    ['a flag with no value', ['--eval'], /--eval needs a value/],
    ['a setting with no key', ['--setting', '=9', '--eval', 's.js'], /KEY=VALUE/],
    ['an empty script list', ['--scripts', '', '--eval', 's.js'], /no script ""/],
    ['the pen tool without Pen Tool Extras', ['--scripts', 'text-anywhere', '--tool', 'pen', '--eval', 's.js'], /--tool pen needs pen-tool-extras\.user\.js/]
  ]) {
    it(`refuses ${why}, ending with the usage`, () => {
      assert.throws(() => parseArgs(argv, FILES), (e) => message.test(e.message) && e.message.endsWith(USAGE))
    })
  }

  it('takes a SudokuPad puzzle URL to open instead of the recorded puzzle', () => {
    assert.equal(parseArgs(['--url', 'https://sudokupad.app/hba1a9t660', '--screenshot', 'a.png'], FILES).url, 'https://sudokupad.app/hba1a9t660')
  })

  it('takes the puzzleid form of a SudokuPad URL', () => {
    assert.equal(parseArgs(['--url', 'https://sudokupad.app/?puzzleid=hba1a9t660', '--eval', 's.js'], FILES).url, 'https://sudokupad.app/?puzzleid=hba1a9t660')
  })

  for (const [why, url] of [
    ['a URL on another site', 'https://example.com/hba1a9t660'],
    ['SudokuPad over http', 'http://sudokupad.app/hba1a9t660'],
    ['SudokuPad with no puzzle in it', 'https://sudokupad.app/'],
    ['text that is no URL', 'hba1a9t660']
  ]) {
    it(`refuses --url given ${why}, ending with the usage`, () => {
      assert.throws(() => parseArgs(['--url', url, '--eval', 's.js'], FILES), (e) => /--url wants a SudokuPad puzzle URL/.test(e.message) && e.message.endsWith(USAGE))
    })
  }

  it('lets the pen tool through when Pen Tool Extras is among the scripts', () => {
    assert.equal(parseArgs(['--tool', 'pen', '--eval', 's.js'], FILES).tool, 'pen')
  })
})

describe('openOptions', () => {
  it('hands openWith the puzzle URL, which is how a run opens that puzzle and not the recorded one', () => {
    assert.equal(openOptions({ settings: [], url: 'https://sudokupad.app/hba1a9t660' }, () => {}).url, 'https://sudokupad.app/hba1a9t660')
    assert.equal(openOptions({ settings: [] }, () => {}).url, undefined)
  })
})

describe('the picture options', () => {
  it('are one 1200x900 viewport at a device scale of 1 in the light color scheme, with peeking Sven the only saved setting', () => {
    assert.deepEqual(PICTURE_CONTEXT, { viewport: VIEWPORT, deviceScaleFactor: 1, colorScheme: 'light' })
    assert.deepEqual(PICTURE_SETTINGS, { hidesvenpeek: true })
  })

  const fakePage = (calls, dialogs = 0) => ({
    keyboard: { press: async (k) => calls.push(`press ${k}`) },
    evaluate: async () => calls.push('evaluate'),
    mouse: { move: async (x, y) => calls.push(`move ${x},${y}`) },
    waitForFunction: async () => calls.push('animations done'),
    locator: (selector) => ({
      count: async () => dialogs,
      first: () => ({ screenshot: async (o) => calls.push(`shot ${selector} ${JSON.stringify(o)}`) })
    }),
    screenshot: async (o) => calls.push(`shot page ${JSON.stringify(o)}`)
  })

  it('quiet the page before it takes a picture, and take it with animations disabled', async () => {
    const calls = []
    await pictureOf(fakePage(calls), { path: 'a.png' })
    assert.deepEqual(calls, ['press Escape', 'evaluate', 'move 0,0', 'animations done', 'shot page {"path":"a.png","animations":"disabled","caret":"hide"}'])
  })

  it('crop to the selector when one is given', async () => {
    const calls = []
    await pictureOf(fakePage(calls), { path: 'a.png', selector: '.board' })
    assert.ok(calls.at(-1).startsWith('shot .board'))
  })

  it('refuse a picture while a dialog is open, taking none', async () => {
    const calls = []
    await assert.rejects(readyForPicture(fakePage(calls, 1)), /dialog is still open/)
    assert.ok(!calls.some((c) => c.startsWith('shot')))
  })
})
