import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { openFresh, useBrowser } from '../session.mjs'

const SCRIPT_FILE = 'large-puzzle-tools.user.js'
const browser = useBrowser()
// Settings a solver saved before installing the script.
const SAVED = { conflictchecker: 'simple', checkpencilmarks: false, largedigits: true }
const seed = (p) => p.addInitScript((saved) => {
  if (window.location.hostname !== 'sudokupad.app' || window.sessionStorage.getItem('saved-seeded')) return
  window.sessionStorage.setItem('saved-seeded', '1')
  window.localStorage.setItem('svencodes_settings', JSON.stringify({ ...JSON.parse(window.localStorage.getItem('svencodes_settings') || '{}'), ...saved }))
}, SAVED)

describe('Large Puzzle Tools on a fresh install, started at document-idle as Tampermonkey starts it', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ;({ context, p } = await openFresh(browser(), [SCRIPT_FILE], { seed }))
    await p.waitForFunction(() => Framework.getData('LargePuzzleTools_turnedOn') === true)
  })
  after(async () => { await context.close() })

  it('turns Test Large Puzzle UI on and keeps every setting the solver had saved', async () => {
    const live = await p.evaluate(() => Object.fromEntries(['largepuzzle', 'conflictchecker', 'checkpencilmarks', 'largedigits'].map((name) => [name, Framework.getSetting(name)])))
    assert.deepEqual(live, { largepuzzle: true, ...SAVED })
  })
})
