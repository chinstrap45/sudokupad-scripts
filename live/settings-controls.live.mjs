import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { animationsDone, closeDialogWith, closeDialogsAFailedCaseOpens } from './settings.mjs'
import { SETTINGS_SCRIPTS } from './scripts.mjs'
import { openWith, useBrowser } from './session.mjs'

// Every script's dialog has one set of controls (#1473), measured in a laptop's window less the browser's own bars.
const WINDOW = { width: 1366, height: 650 }
const MIN_TARGET = 24
const CHECKBOX = 18
// SudokuPad's toggle switch, which a plain on/off row's checkbox is drawn as (#1538).
const SWITCH = [38, 19]
// A field under another starts where a switch's label does.
const INDENT = 46
const DROPDOWN = {
  appearance: 'none',
  fontSize: '16px',
  color: 'rgb(107, 63, 160)',
  backgroundColor: 'rgb(255, 255, 255)',
  border: '2px solid rgb(107, 63, 160)',
  borderRadius: '6px',
  padding: '4px 28px 4px 10px',
  height: '29px'
}
// How many of a dialog's checkboxes are plain on/off rows, so drawn as switches; the others sit in a grid or a row of ticks.
const SWITCH_ROWS = {
  'adjustable-grid-labels.user.js': 4,
  'ui-tweaks.user.js': 6,
  'pen-tool-extras.user.js': 7,
  'text-anywhere.user.js': 2
}
// The columns of a dialog that has more than the one; a field starts at the edge of the column it is in.
const COLUMNS = {
  'auto-color-cells.user.js': '.cbd-column',
  'pen-tool-extras.user.js': '.pen-tool-extras-cell',
  'text-anywhere.user.js': '.text-anywhere-slider-column',
  'ui-tweaks.user.js': '.ui-tweaks-cell'
}
// The labels that were hard to understand, each with the start of the line under it.
const EXPLAINED = {
  'adjustable-grid-labels.user.js': [['Highlight color', 'Band tint'], ['Letters for the labels before 1', 'Rows and columns']],
  'auto-rules-resizer.user.js': [['Max auto width', 'The widest'], ['Max auto height', 'The tallest']],
  'pen-tool-extras.user.js': [['Marks to cycle', 'What clicks']]
}

const browser = useBrowser()

for (const { file, entry, editor, open } of SETTINGS_SCRIPTS) {
  describe(`${entry}'s controls at ${WINDOW.width}x${WINDOW.height}`, { concurrency: false }, () => {
    let context, p, errors
    before(async () => {
      ({ context, p, errors } = await openWith(browser(), [file], { contextOptions: { viewport: WINDOW } }))
      await open(p)
      await animationsDone(p.locator(editor))
    })
    after(async () => { await context?.close() })
    closeDialogsAFailedCaseOpens(() => p)

    it('Save is in view without scrolling', async () => {
      const at = await p.evaluate(() => {
        const dialog = document.querySelector('.dialog')
        const save = dialog.querySelector('[data-role="save"]').getBoundingClientRect()
        const inner = dialog.getBoundingClientRect().top + dialog.clientTop
        return { scrolled: dialog.scrollTop, top: save.top - inner, below: Math.min(inner + dialog.clientHeight, window.innerHeight) - save.bottom }
      })
      assert.equal(at.scrolled, 0)
      assert.equal(at.top >= 0 && at.below >= 0, true, JSON.stringify(at))
    })

    it(`every checkbox is ${CHECKBOX} px each way, and one of a plain on/off row is SudokuPad's ${SWITCH.join('x')} switch`, async () => {
      const sizes = await p.locator(`${editor} input[type=checkbox]`).evaluateAll((all) => all.map((el) => { const { width, height } = el.getBoundingClientRect(); return [el.classList.contains('setting-toggle'), Math.round(width), Math.round(height)] }))
      assert.deepEqual(sizes, sizes.map(([isSwitch]) => [isSwitch, ...(isSwitch ? SWITCH : [CHECKBOX, CHECKBOX])]))
      if (file in SWITCH_ROWS) assert.equal(sizes.filter(([isSwitch]) => isSwitch).length, SWITCH_ROWS[file], 'the plain on/off rows')
    })

    it('every dropdown has the one look', async () => {
      const looks = await p.locator(`${editor} select`).evaluateAll((all, names) => all.map((el) => {
        const style = window.getComputedStyle(el)
        return { ...Object.fromEntries(names.map((name) => [name, style[name]])), arrow: style.backgroundImage.startsWith('url("data:image/svg+xml') }
      }), Object.keys(DROPDOWN))
      // Firefox lays a select out 2 px taller than Chromium at the same font and padding, which no script sets.
      const height = browser().browserType().name() === 'firefox' ? '31px' : DROPDOWN.height
      assert.deepEqual(looks, looks.map(() => ({ ...DROPDOWN, height, arrow: true })))
    })

    it(`every control takes a click over ${MIN_TARGET} px each way or more`, async () => {
      const targets = await p.evaluate(() => [...document.querySelectorAll('.dialog :is(a, button, input, select, [tabindex], [data-role="handle"])')]
        .filter((el) => el.checkVisibility({ visibilityProperty: true }))
        .map((/** @type {HTMLInputElement} */ control) => {
          const target = control.type === 'checkbox' ? control.labels[0] ?? control : control
          target.scrollIntoView({ block: 'nearest' })
          const { left, right, top, bottom, width, height } = target.getBoundingClientRect()
          const [x, y] = [(left + right) / 2, (top + bottom) / 2]
          const missed = [[left + 1, y], [right - 1, y], [x, top + 1], [x, bottom - 1]].filter((/** @type {[number, number]} */ point) => !target.contains(document.elementFromPoint(...point)))
          return { what: control.outerHTML.slice(0, 120), width, height, missed: missed.length }
        }))
      assert.equal(targets.length > 5, true)
      assert.deepEqual(targets.filter(({ width, height, missed }) => width < MIN_TARGET || height < MIN_TARGET || missed > 0), [])
    })

    it('a click at the top and bottom of a checkbox\'s area reaches it, and one at a slider\'s corner moves it', async () => {
      const boxes = p.locator(`${editor} input[type=checkbox]`)
      // Counted, not read off the box: a press on the label is the box's once only.
      await p.evaluate(() => {
        window.__ticked = []
        document.addEventListener('click', (/** @type {{ target: any }} */ { target }) => { if (target.type === 'checkbox') window.__ticked.push([...document.querySelectorAll('.dialog input[type=checkbox]')].indexOf(target)) }, true)
      })
      for (let i = 0; i < await boxes.count(); i++) {
        const label = boxes.nth(i).locator('xpath=ancestor::label')
        const { height } = await label.boundingBox()
        for (const y of [2, height - 2]) await label.click({ position: { x: 2, y } })
        assert.deepEqual(await p.evaluate(() => window.__ticked.splice(0)), [i, i], `checkbox ${i}`)
      }
      const sliders = p.locator(`${editor} input[type=range]`)
      for (let i = 0; i < await sliders.count(); i++) {
        const slider = sliders.nth(i)
        const { width, height } = await slider.boundingBox()
        for (const [position, end] of [[{ x: 1, y: 1 }, 'min'], [{ x: width - 1, y: height - 1 }, 'max']]) {
          await slider.click({ position })
          assert.equal(await slider.evaluate((el) => el.value), await slider.getAttribute(end), `slider ${i}`)
        }
      }
    })

    it('every field starts at its column\'s edge, or one indent in under another', async () => {
      const starts = await p.locator(editor).evaluate((root, columns) => [...root.querySelectorAll('label')]
        .filter((label) => !label.closest('[class$="marks-table"], [class$="ticks"]'))
        .map((label) => {
          const column = (columns && label.closest(columns)) ?? root
          const { paddingLeft } = window.getComputedStyle(column)
          const range = document.createRange()
          range.selectNodeContents(label)
          return [label.textContent, Math.round(range.getBoundingClientRect().left - column.getBoundingClientRect().left - column.clientLeft - parseFloat(paddingLeft))]
        }), COLUMNS[file])
      assert.equal(starts.length > 0, true)
      assert.deepEqual(starts.filter(([, start]) => start !== 0 && start !== INDENT), [])
    })

    for (const [label, hint] of EXPLAINED[file] ?? []) {
      it(`"${label}" has a line under it that says what it does`, async () => {
        const at = await p.locator(editor).evaluate((root, [name, text]) => {
          const walker = document.createTreeWalker(root, window.NodeFilter.SHOW_TEXT)
          const boxOf = (node) => { const range = document.createRange(); range.selectNodeContents(node); return range.getBoundingClientRect() }
          const found = {}
          while (walker.nextNode()) {
            const { data, parentElement } = /** @type {Text} */ (walker.currentNode)
            if (data === name) found.label ??= boxOf(walker.currentNode)
            else if (parentElement.tagName === 'SMALL' && data.startsWith(text)) found.hint ??= boxOf(walker.currentNode)
          }
          return found.label && found.hint && { under: found.hint.top - found.label.bottom, across: Math.round(found.hint.left - found.label.left) }
        }, [label, hint])
        assert.ok(at, 'the label and its line are both there')
        assert.equal(at.across, 0, 'they start together')
        assert.equal(at.under >= -1 && at.under <= 12, true, `${at.under} px under the label`)
      })
    }

    it('the page raised no error', async () => {
      await closeDialogWith(p, 'Cancel', editor)
      assert.deepEqual(errors, [])
    })
  })
}
