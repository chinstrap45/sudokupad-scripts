import { it } from 'node:test'
import assert from 'node:assert/strict'
import { WELCOME_BAR, welcomeBarSuite } from '../welcome-bar.mjs'
import { openFresh, reloadWith, useBrowser } from '../session.mjs'

const SCRIPT_FILE = 'large-puzzle-tools.user.js'
const browser = useBrowser()

welcomeBarSuite(browser, SCRIPT_FILE, 'SudokuPad\'s Test Large Puzzle UI setting is now on, for its minimap.')

it('the welcome bar does not say that Test Large Puzzle UI is on once the solver has turned it off', async () => {
  const { context, p } = await openFresh(browser(), [SCRIPT_FILE])
  try {
    const text = p.locator(`${WELCOME_BAR} span`)
    await text.filter({ hasText: 'Test Large Puzzle UI' }).waitFor()
    await p.evaluate(() => { Framework.setSetting('largepuzzle', false); Framework.saveSettings() })
    await reloadWith(p, [])
    assert.match(await text.textContent(), /^Large Puzzle Tools is on\. Its options: /)
  } finally {
    await context.close()
  }
})
