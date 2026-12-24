// In a window too short for a script's whole settings dialog, the row with Save, Cancel and Restore defaults stays at the bottom while the
// content above it scrolls (#1495).
import { after, afterEach, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { closeDialogWith } from './settings.mjs'
import { decode } from './pixels.mjs'
import { SETTINGS_SCRIPTS } from './scripts.mjs'
import { openWith, useBrowser } from './session.mjs'

const DARK_PAGE_FILE = 'dark-page.user.js'
// The ticket's two sizes, and one short enough that every script's dialog scrolls.
const SCROLLING = { width: 1024, height: 220 }
const VIEWPORTS = [{ width: 1024, height: 600 }, { width: 1366, height: 650 }, SCROLLING]
// Tall enough for every script's whole dialog.
const TALL = { width: 1366, height: 1200 }
// The page as it was before the row stuck: no row of its own over the content.
const UNSTUCK_CSS = '.dialog .dialog-options { position: static !important; background: none !important; } .dialog .dialog-options::after { display: none !important; }'

// A pixel channel this far off is the same pixel drawn twice.
// 10: the Minimap rows put a glyph edge at the left column's right edge, which the stuck row's layer antialiases 9 off (#1711).
const NOISE = 10

const browser = useBrowser()

// The row, its buttons and the part of the dialog that shows, in viewport pixels. The row is stuck while it rests no higher than its
// own `bottom` above the dialog's lower edge.
const measure = (p) => p.evaluate(() => {
  const dialog = document.querySelector('.dialog')
  const top = dialog.getBoundingClientRect().top + dialog.clientTop
  const left = dialog.getBoundingClientRect().left + dialog.clientLeft
  const bottom = top + dialog.clientHeight
  const row = dialog.querySelector('.dialog-options')
  const rowBox = row.getBoundingClientRect()
  const gap = bottom - rowBox.bottom
  return {
    scrolls: dialog.scrollHeight > dialog.clientHeight,
    view: { top, bottom, left, width: dialog.clientWidth },
    row: { top: rowBox.top, bottom: rowBox.bottom, left: rowBox.left, right: rowBox.right },
    stuck: gap > -0.5 && gap < (parseFloat(window.getComputedStyle(row).bottom) || 0) + 0.5,
    buttons: [...row.querySelectorAll('button')].map((b) => {
      const { top, bottom, left, width, height } = b.getBoundingClientRect()
      return { text: b.textContent.trim(), top, bottom, hit: document.elementFromPoint(left + width / 2, top + height / 2) === b }
    })
  }
})

const scrollDialog = (p, share) => p.locator('.dialog').evaluate((d, s) => { d.scrollTop = (d.scrollHeight - d.clientHeight) * s }, share)

const picture = (p, clip) => p.screenshot({ animations: 'disabled', caret: 'hide', clip })

// What shows from the row's top line to the dialog's lower edge, across the row's own width: the side margins need no cover, since the content is inset as far as they are
// wide, and a glyph's antialiasing on the content column's edge (#1730) is not content under the row.
async function footerPicture (p) {
  const { view, row } = await measure(p)
  const y = Math.ceil(row.top)
  const x = Math.ceil(row.left)
  return picture(p, { x, y, width: Math.floor(row.right) - x, height: Math.floor(view.bottom) - y })
}

// How many pixels of two pictures of one clip differ by more than the renderer's own noise.
async function differingPixels (p, a, b) {
  const [one, two] = [await decode(p, a), await decode(p, b)]
  assert.deepEqual([one.width, one.height], [two.width, two.height])
  let count = 0
  for (let i = 0; i < one.data.length; i += 4) {
    if ([0, 1, 2].some((c) => Math.abs(one.data[i + c] - two.data[i + c]) > NOISE)) count++
  }
  return count
}

// The focus is given after a key, so the ring shows as it does for a keyboard user.
async function focusSave (p) {
  await p.keyboard.press('Shift')
  await p.locator('.dialog-options button[data-role="save"]').evaluate((b) => b.focus({ preventScroll: true, focusVisible: true }))
}

// Presses `key` once for every control, and returns each control that, with the focus, lies partly under the row or outside what shows of the dialog.
async function hiddenByTabbing (p, key) {
  const stops = await p.locator('.dialog :is(a[href], button, input, select, textarea, [tabindex])').count()
  const hidden = []
  for (let i = 0; i < stops; i++) {
    await p.keyboard.press(key)
    const { view, row } = await measure(p)
    const focused = await p.evaluate(() => {
      const el = document.activeElement
      const dialog = document.querySelector('.dialog')
      if (!dialog.contains(el) || el === dialog) return null
      const { top, bottom } = el.getBoundingClientRect()
      return { name: `${el.tagName} ${el.id || el.textContent.trim() || el.getAttribute('type')}`, top, bottom, inRow: el.closest('.dialog-options') !== null }
    })
    if (!focused) continue
    const under = !focused.inRow && focused.bottom > row.top + 0.5 && focused.top < row.bottom - 0.5
    if (under || focused.top < view.top - 0.5 || focused.bottom > view.bottom + 0.5) hidden.push(`${focused.name} at ${Math.round(focused.top)}..${Math.round(focused.bottom)}`)
  }
  return hidden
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
          assert.deepEqual(await hiddenByTabbing(p, 'Tab'), [])
          assert.deepEqual(await hiddenByTabbing(p, 'Shift+Tab'), [])
        })
      }

      for (const viewport of VIEWPORTS) {
        it(`at ${viewport.width}x${viewport.height} the content scrolling under the row does not show through it`, async () => {
          await openAt(viewport)
          for (const share of [0, 0.25, 0.5, 0.75]) {
            await scrollDialog(p, share)
            // Past the row's own place the bottom row's links show under it, as they should.
            const { stuck } = await measure(p)
            if (viewport === SCROLLING && share === 0) assert.equal(stuck, true, 'the row is not stuck at the top of the scroll')
            if (!stuck) continue
            const over = await footerPicture(p)
            const hidden = await p.addStyleTag({ content: '.dialog > :not(.dialog-options) { visibility: hidden !important; }' })
            const bare = await footerPicture(p)
            await hidden.evaluate((el) => el.remove())
            assert.equal(await differingPixels(p, over, bare), 0, `scrolled ${share} of the way, pixels of the row that change with the content under it hidden`)
          }
        })
      }

      it('the stuck row leaves room under Save for its focus ring', async () => {
        await openAt(SCROLLING)
        await focusSave(p)
        await scrollDialog(p, 0)
        const ring = await p.evaluate(() => { const s = window.getComputedStyle(document.activeElement); return parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset) })
        const { view, buttons } = await measure(p)
        assert.ok(ring > 0 && buttons[0].bottom + ring <= view.bottom, `Save ends at ${buttons[0].bottom} with a ring of ${ring} px, the view at ${view.bottom}`)
      })

      it('in a window tall enough for the whole dialog it looks as it would with no stuck row, Save focused', async () => {
        await openAt(TALL)
        assert.equal((await measure(p)).scrolls, false)
        await focusSave(p)
        const dialog = await p.locator('.dialog').boundingBox()
        const stuck = await picture(p, dialog)
        const style = await p.addStyleTag({ content: UNSTUCK_CSS })
        const unstuck = await picture(p, dialog)
        await style.evaluate((el) => el.remove())
        assert.equal(await differingPixels(p, stuck, unstuck), 0)
      })

      it('the page raised no error', () => {
        assert.deepEqual(errors, [])
      })
    })
  }
}
