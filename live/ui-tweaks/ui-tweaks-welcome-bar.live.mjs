// UI Tweaks' welcome bar, and the two scripts that have one installed together.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { assertNoCrash } from '../all-scripts.mjs'
import { WELCOME_BAR, welcomeBarSuite } from '../welcome-bar.mjs'
import { captureConsoleErrors } from '../page.mjs'
import { settingsScript } from '../scripts.mjs'
import { openFresh, reloadWith, useBrowser } from '../session.mjs'
import { pastOpening } from '../settings.mjs'

const browser = useBrowser()

welcomeBarSuite(browser, 'ui-tweaks.user.js')

const BOTH = ['ui-tweaks.user.js', 'auto-rules-resizer.user.js']

async function withBoth (body) {
  const { context, p, errors } = await openFresh(browser(), BOTH, { seed: captureConsoleErrors })
  try {
    const bar = p.locator(WELCOME_BAR)
    await bar.getByRole('button', { name: 'UI Tweaks options' }).waitFor({ state: 'visible' })
    await bar.getByRole('button', { name: 'Auto Rules Resizer options' }).waitFor({ state: 'visible' })
    await body(p, bar)
    await assertNoCrash(p, errors)
  } finally {
    await context.close()
  }
}

describe('UI Tweaks and Auto Rules Resizer installed together', () => {
  it('share one bar, with a button each in one order and one ×', () => withBoth(async (p, bar) => {
    assert.equal(await bar.count(), 1)
    assert.equal(await bar.locator('span').textContent(), 'Auto Rules Resizer and UI Tweaks are on.')
    assert.deepEqual(await bar.getByRole('button').evaluateAll((all) => all.map((b) => b.getAttribute('aria-label') ?? b.textContent)),
      ['Auto Rules Resizer options', 'UI Tweaks options', 'Dismiss'])
  }))

  it('× answers both, and no bar returns after a reload', () => withBoth(async (p, bar) => {
    await bar.getByRole('button', { name: 'Dismiss' }).click()
    assert.equal(await bar.count(), 0)
    await reloadWith(p, [])
    // The bar goes up as a script starts, so by now it would be there: a "nothing happened" window.
    await p.waitForTimeout(500)
    assert.equal(await bar.count(), 0)
  }))

  it('one script\'s button answers it alone, and the bar falls back to the other\'s', () => withBoth(async (p, bar) => {
    await bar.getByRole('button', { name: 'Auto Rules Resizer options' }).click()
    await p.locator(settingsScript('auto-rules-resizer.user.js').editor).waitFor({ state: 'visible' })
    await pastOpening(p)
    await p.keyboard.press('Escape')
    await bar.getByRole('button', { name: 'Open options' }).waitFor({ state: 'visible' })
    await reloadWith(p, [])
    await bar.getByRole('button', { name: 'Open options' }).waitFor({ state: 'visible' })
    assert.equal(await bar.count(), 1)
    assert.match(await bar.locator('span').textContent(), /^UI Tweaks is on\./)
  }))
})
