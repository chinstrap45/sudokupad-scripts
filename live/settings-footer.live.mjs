// In a window too short for a script's whole settings dialog, the row with Save, Cancel and Restore defaults stays at the bottom while the
// content above it scrolls (#1495).
import { after, afterEach, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { closeDialogWith } from './settings.mjs'
import { SETTINGS_SCRIPTS } from './scripts.mjs'
import { openWith, useBrowser } from './session.mjs'

const DARK_PAGE_FILE = 'dark-page.user.js'
// The ticket's two sizes, and one short enough that every script's dialog scrolls.
const SCROLLING = { width: 1024, height: 220 }
const VIEWPORTS = [{ width: 1024, height: 600 }, { width: 1366, height: 650 }, SCROLLING]

const browser = useBrowser()

// The row stays this close to the dialog's lower edge while content is still under it.
const STUCK_GAP_PX = 7

// The row, its buttons and the part of the dialog that shows, in viewport pixels.
const measure = (p) => p.evaluate(() => {
  const dialog = document.querySelector('.dialog')
  const top = dialog.getBoundingClientRect().top + dialog.clientTop
  const left = dialog.getBoundingClientRect().left + dialog.clientLeft
  const row = dialog.querySelector('.dialog-options')
  const rowBox = row.getBoundingClientRect()
  return {
    scrolls: dialog.scrollHeight > dialog.clientHeight,
    view: { top, bottom: top + dialog.clientHeight, left, width: dialog.clientWidth },
    row: { top: rowBox.top, bottom: rowBox.bottom },
    buttons: [...row.querySelectorAll('button')].map((b) => {
      const { top, bottom, left, width, height } = b.getBoundingClientRect()
      return { text: b.textContent.trim(), top, bottom, hit: document.elementFromPoint(left + width / 2, top + height / 2) === b }
    })
  }
})

const scrollDialog = (p, share) => p.locator('.dialog').evaluate((d, s) => { d.scrollTop = (d.scrollHeight - d.clientHeight) * s }, share)

// What shows from the row's top line to the dialog's lower edge, across the dialog's whole width.
async function footerPicture (p) {
  const { view, row } = await measure(p)
  const y = Math.ceil(row.top)
  return p.screenshot({ animations: 'disabled', caret: 'hide', clip: { x: view.left, y, width: view.width, height: Math.floor(view.bottom) - y } })
}

// Presses `key` once for every control, and returns the controls the row covers any part of while they have the focus.
async function coveredByTabbing (p, key) {
  const stops = await p.locator('.dialog :is(a[href], button, input, select, textarea, [tabindex])').count()
  const covered = []
  for (let i = 0; i < stops; i++) {
    await p.keyboard.press(key)
    const found = await p.evaluate(() => {
      const focused = document.activeElement
      const dialog = document.querySelector('.dialog')
      const row = dialog.querySelector('.dialog-options')
      if (!dialog.contains(focused) || focused === dialog) return null
      const box = focused.getBoundingClientRect()
      const view = { top: dialog.getBoundingClientRect().top + dialog.clientTop }
      view.bottom = view.top + dialog.clientHeight
      const under = !row.contains(focused) && box.bottom > row.getBoundingClientRect().top + 0.5 && box.top < row.getBoundingClientRect().bottom - 0.5
      const outside = box.top < view.top - 0.5 || box.bottom > view.bottom + 0.5
      return under || outside ? `${focused.tagName} ${focused.id || focused.textContent.trim() || focused.getAttribute('type')} at ${Math.round(box.top)}..${Math.round(box.bottom)}` : null
    })
    if (found) covered.push(found)
  }
  return covered
}

for (const { file, entry, editor, open } of SETTINGS_SCRIPTS) {
  for (const dark of file === DARK_PAGE_FILE ? [true] : [false, true]) {
    describe(`${entry}'s dialog in a short window${dark ? ', Dark Page on' : ''}`, { concurrency: false }, () => {
      let context, p, errors
      before(async () => {
        const files = dark && file !== DARK_PAGE_FILE ? [file, DARK_PAGE_FILE] : [file]
        ;({ context, p, errors } = await openWith(browser(), files, { contextOptions: { viewport: SCROLLING } }))
      })
      after(async () => { await context?.close() })
      // Here and not at each test's end, so a failed test leaves no dialog for the next one to wait on.
      afterEach(async () => { if (await p.locator(editor).count() > 0) await closeDialogWith(p, 'Cancel', editor) })

      const openAt = async (viewport) => {
        await p.setViewportSize(viewport)
        await open(p)
        await p.mouse.move(0, 0)
      }

      for (const viewport of VIEWPORTS) {
        const size = `${viewport.width}x${viewport.height}`

        it(`at ${size} every button of the row is in view and on top, wherever the dialog is scrolled`, async () => {
          await openAt(viewport)
          if (viewport === SCROLLING) assert.ok((await measure(p)).scrolls, `the dialog does not scroll at ${size}`)
          for (const share of [0, 0.5, 1]) {
            await scrollDialog(p, share)
            const { view, buttons } = await measure(p)
            assert.deepEqual(buttons.slice(0, 3).map((b) => b.text), ['Save', 'Cancel', 'Restore defaults'])
            assert.deepEqual(buttons.filter((b) => !b.hit || b.top < view.top || b.bottom > view.bottom), [], `scrolled ${share} of the way, view ${view.top}..${view.bottom}`)
          }
        })

        it(`at ${size} no control reached with Tab or Shift+Tab is behind the row`, async () => {
          await openAt(viewport)
          assert.deepEqual(await coveredByTabbing(p, 'Tab'), [])
          assert.deepEqual(await coveredByTabbing(p, 'Shift+Tab'), [])
        })
      }

      it('the content scrolling under the row does not show through it', async () => {
        await openAt(SCROLLING)
        for (const share of [0, 0.25, 0.5, 0.75]) {
          await scrollDialog(p, share)
          // Past the row's own place the bottom row's links show under it, as they should.
          const { view, row } = await measure(p)
          const stuck = view.bottom - row.bottom < STUCK_GAP_PX
          if (share === 0) assert.ok(stuck, `the row is not stuck at the top of the scroll: it ends at ${row.bottom}, the view at ${view.bottom}`)
          if (!stuck) continue
          const over = await footerPicture(p)
          const hidden = await p.addStyleTag({ content: '.dialog > :not(.dialog-options) { visibility: hidden !important; }' })
          const bare = await footerPicture(p)
          await hidden.evaluate((el) => el.remove())
          assert.ok(over.equals(bare), `scrolled ${share} of the way, the row looks different with the content under it hidden`)
        }
      })

      it('the page raised no error', () => {
        assert.deepEqual(errors, [])
      })
    })
  }
}
