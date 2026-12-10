import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, coloredCountOn, EDITOR, GIVEN_COUNT, MODE_STORAGE_KEY, SAVED_MODE, ODD_EVEN, openSession, savedProfiles, PLANTED_OFF, openEditorOn, openMenuOn, MENU } from './auto-color-cells-fixtures.mjs'
import { settle } from '../settle.mjs'
import { missingBefore, scriptSource, useBrowser } from '../session.mjs'
import { collectWarnings } from '../page.mjs'

const script = scriptSource('auto-color-cells.user.js')

const WARNING = /^color-by-digit: /
const BAR = '#sudokupad-scripts-notices [data-script="color-by-digit"]'

const browser = useBrowser()

const CASES = [
  {
    internal: 'app.act',
    owner: 'Framework.app',
    name: 'act',
    off: 'cell coloring',
    saved: { ...PLANTED_OFF, [MODE_STORAGE_KEY]: SAVED_MODE.On },
    buttonExpected: true,
    // Cell coloring is off, so the saved On colors no cell, and the editor still opens.
    works: async (p) => {
      assert.equal(await coloredCountOn(p), 0, 'no cell is colored')
      await openEditorOn(p)
      assert.equal(await p.locator(EDITOR).isVisible(), true)
    }
  },
  {
    internal: 'Framework.addSetting',
    owner: 'Framework',
    name: 'addSetting',
    off: 'settings',
    saved: { ...savedProfiles({ profiles: [{ name: 'Odd/Even', groups: ODD_EVEN }], active: 0 }), [MODE_STORAGE_KEY]: SAVED_MODE.On },
    buttonExpected: true,
    // The dialog is off, so the profile menu lists the profiles with no Edit profiles….
    works: async (p) => {
      await openMenuOn(p)
      assert.equal(await p.locator(`${MENU} [data-act="pick"]`).count(), 1, 'the profiles are listed')
      assert.equal(await p.locator(`${MENU} [data-act="edit"]`).count(), 0, 'no Edit profiles…')
    }
  },
  {
    internal: 'Framework.addControlButton',
    owner: 'Framework',
    name: 'addControlButton',
    off: 'mode button',
    saved: { ...savedProfiles({ profiles: [{ name: 'Odd/Even', groups: ODD_EVEN }], active: 0 }), [MODE_STORAGE_KEY]: SAVED_MODE.On },
    buttonExpected: false,
    // There is no button, but the saved On still colors the givens, and the editor opens from the settings.
    works: async (p) => {
      assert.equal(await p.locator(BUTTON).count(), 0, 'no button')
      assert.equal(await settle(() => coloredCountOn(p), GIVEN_COUNT), GIVEN_COUNT, 'the givens are colored')
      await openEditorOn(p)
      assert.equal(await p.locator(EDITOR).isVisible(), true)
    }
  }
]

for (const kase of CASES) {
  describe(`SudokuPad has no ${kase.internal}`, { concurrency: false }, () => {
    let context, p, errors
    const warned = []

    before(async () => {
      ;({ context, p, errors } = await openSession(browser(), `${missingBefore(kase.owner, kase.name)}${script}`, {
        saved: kase.saved,
        buttonExpected: kase.buttonExpected,
        expectedSkips: [WARNING],
        seed: (page) => { collectWarnings(page, warned, WARNING) }
      }))
    })
    after(async () => { await context.close() })

    it('one console warning names the feature', async () => {
      assert.equal(await settle(async () => warned.length, 1), 1, warned.join('\n'))
      assert.equal(warned[0], `color-by-digit: ${kase.off} skipped because SudokuPad has no ${kase.internal}`)
    })

    it('the bar names the feature with a Report link, and goes when dismissed', async () => {
      const bar = p.locator(BAR)
      await bar.waitFor({ state: 'attached' })
      assert.match(await bar.textContent(), new RegExp(`^Auto Color Cells: ${kase.off} is off because SudokuPad changed\\.Check for an updateReport`))
      assert.match(await bar.getByRole('link', { name: 'Report' }).getAttribute('href'), /^https:\/\/github\.com\/chinstrap45\/sudokupad-scripts\/issues\/new\?title=/)
      await bar.locator('button[aria-label="Dismiss"]').click()
      assert.equal(await bar.count(), 0)
    })

    it('the script\'s other features still work', async () => {
      await kase.works(p)
    })

    it('the page raised no error, and no further warning came', () => {
      assert.deepEqual(errors, [])
      assert.equal(warned.length, 1, warned.join('\n'))
    })
  })
}
