import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openOptions, parseArgs, useReplayEnv, USAGE } from './look.mjs'
import { modeFor } from './cache.mjs'
import { suiteRunEnv } from './watch.mjs'

const FILES = ['color-by-digit.user.js', 'pen-tool-extras.user.js', 'text-anywhere.user.js']

describe('parseArgs', () => {
  it('takes every script, no settings and the normal tool by default', () => {
    assert.deepEqual(parseArgs(['--screenshot', 'a.png'], FILES), {
      scripts: FILES, settings: [], eval: undefined, screenshot: 'a.png', selector: undefined, keepDialog: false, tool: 'normal', url: undefined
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
    ['an unknown flag', ['--bogus', '--eval', 's.js'], /Unknown option '--bogus'/],
    ['a flag with no value', ['--eval'], /Option '--eval <value>' argument missing/],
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

describe('--keep-dialog', () => {
  it('is a switch with no value, and it changes a screenshot', () => {
    assert.equal(parseArgs(['--keep-dialog', '--screenshot', 'a.png', '--scripts', 'text-anywhere'], FILES).keepDialog, true)
    assert.throws(() => parseArgs(['--keep-dialog', '--eval', 's.js'], FILES), /--keep-dialog changes a --screenshot/)
  })
})

describe('openOptions', () => {
  it('hands openWith the puzzle URL, which is how a run opens that puzzle and not the recorded one', () => {
    assert.equal(openOptions({ settings: [], url: 'https://sudokupad.app/hba1a9t660' }, () => {}).url, 'https://sudokupad.app/hba1a9t660')
    assert.equal(openOptions({ settings: [] }, () => {}).url, undefined)
  })
})

describe('useReplayEnv', () => {
  it('leaves an environment that is replay-only whatever the caller set, so the watch\'s LIVE_REFRESH=1 does not contradict it', () => {
    const env = useReplayEnv(suiteRunEnv({}, '/home/x', 'linux'))
    assert.equal(env.LIVE_OFFLINE, '1')
    assert.equal(env.LIVE_REFRESH, undefined)
    assert.equal(modeFor({ env, exists: true, mtimeMs: 0, now: 0, refreshedThisRun: false }), 'replay')
  })

  it('changes the environment it is given and keeps the rest of it', () => {
    const env = { LIVE_REFRESH: '1', PATH: '/bin' }
    assert.equal(useReplayEnv(env), env)
    assert.deepEqual(env, { LIVE_OFFLINE: '1', PATH: '/bin' })
  })
})
