// #1957: the Help link under a script's settings dialog opens that script's own page, not the bare homepage.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { HOMEPAGE_URL } from '../lib/settings-dialog.js'
import { UI_TWEAKS_DIALOG } from './scripts.mjs'
import { MAX_WIDTH_INPUT } from './auto-rules-resizer/auto-rules-resizer-fixtures.mjs'
import { closeDialogWith, closeDialogsAFailedCaseOpens, openScriptDialog } from './settings.mjs'
import { openWith, useBrowser } from './session.mjs'

const browser = useBrowser()
const CASES = [
  { file: 'ui-tweaks.user.js', entry: 'UI Tweaks', editor: UI_TWEAKS_DIALOG, page: 'ui-tweaks.html', name: 'UI Tweaks' },
  { file: 'dark-page.user.js', entry: 'Dark Page', editor: '.dialog .dark-page-custom', page: 'dark-page.html', name: 'Dark Page' },
  { file: 'auto-rules-resizer.user.js', entry: 'Auto Rules Resizer', editor: MAX_WIDTH_INPUT, page: 'auto-rules-resizer.html', name: 'Auto Rules Resizer' }
]

describe('the Help link of a settings dialog', { concurrency: false }, () => {
  for (const { file, entry, editor, page, name } of CASES) {
    describe(name, { concurrency: false }, () => {
      let context, p
      before(async () => { ;({ context, p } = await openWith(browser(), [file])) })
      after(async () => { await context.close() })
      closeDialogsAFailedCaseOpens(() => p)

      it('opens the script\'s own page', async () => {
        await openScriptDialog(p, entry, editor)
        const help = p.locator('.dialog a').filter({ hasText: /^Help/ })
        assert.equal(await help.textContent(), `Help: the ${name} page`)
        assert.equal(await help.getAttribute('href'), `${HOMEPAGE_URL}${page}`)
        await closeDialogWith(p, 'Cancel', editor)
      })
    })
  }
})
