// UI Tweaks' welcome bar, and the two scripts that have one installed together.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { assertNoCrash } from '../all-scripts.mjs'
import { WELCOME_BAR, welcomeBarSuite } from '../welcome-bar.mjs'
import { captureConsoleErrors } from '../page.mjs'
import { openFresh, useBrowser } from '../session.mjs'

const browser = useBrowser()

welcomeBarSuite(browser, 'ui-tweaks.user.js')

describe('UI Tweaks and Auto Rules Resizer installed together', () => {
  it('show one bar each, stacked and not overlapping, each answered on its own', async () => {
    const { context, p, errors } = await openFresh(browser(), ['ui-tweaks.user.js', 'auto-rules-resizer.user.js'], { seed: captureConsoleErrors })
    try {
      const bars = p.locator(WELCOME_BAR)
      await bars.nth(1).waitFor({ state: 'visible' })
      assert.equal(await bars.count(), 2)
      const [upper, lower] = (await Promise.all([bars.nth(0).boundingBox(), bars.nth(1).boundingBox()])).sort((a, b) => a.y - b.y)
      assert.equal(upper.y + upper.height <= lower.y, true, `${upper.y + upper.height} above ${lower.y}`)
      await bars.filter({ hasText: 'Auto Rules Resizer is on.' }).getByRole('button', { name: 'Dismiss' }).click()
      assert.deepEqual(await bars.evaluateAll((all) => all.map((bar) => bar.dataset.welcomeBar)), ['ui-tweaks'])
      await assertNoCrash(p, errors)
    } finally {
      await context.close()
    }
  })
})
