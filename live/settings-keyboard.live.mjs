import { after, afterEach, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { boardState, currentTool, emptyCell, selectCell, undoDepth } from './board.mjs'
import { OFF_DIALOG } from './dialog-point.mjs'
import { closeDialogWith, editFirstControl, openSettingsDialog, ownedSettings, closeLeftoverDialog } from './settings.mjs'
import { SETTINGS_SCRIPTS } from './scripts.mjs'
import { settle } from './settle.mjs'
import { openWith, useBrowser } from './session.mjs'

const { contrastRatio } = createRequire(import.meta.url)('../test/contrast.js')

// Each script's settings dialog worked from the keyboard alone (#1472).
const KEYS = ['Enter', 'Space']
// More Tab presses than any dialog has stops.
const MOST_STOPS = 80

const browser = useBrowser()

const footer = (p, role) => p.locator(`.dialog-options button[data-role="${role}"]`)
const focusIsInside = (p) => p.evaluate(() => document.querySelector('.dialog').contains(document.activeElement))
const selected = (p) => p.evaluate(() => Framework.app.puzzle.selectedCells.map((c) => [c.row, c.col]))
const puzzle = async (p) => ({ board: await boardState(p), tool: await currentTool(p), selected: await selected(p), undoDepth: await undoDepth(p) })
const firstValue = (p, editor) => p.locator(`${editor} input:not([type=hidden]), ${editor} select`).first().evaluate((el) => el.type === 'checkbox' ? el.checked : el.value)

// Presses `key` until the focus is back on the control the first press gave it, and returns what each press focused, by its place among the dialog's elements.
async function walk (p, key) {
  const seen = []
  for (let i = 0; i < MOST_STOPS; i++) {
    await p.keyboard.press(key)
    const at = await p.evaluate(() => [...document.querySelectorAll('.dialog *')].indexOf(document.activeElement))
    assert.notEqual(at, -1, `press ${i + 1} of ${key} left the dialog's controls`)
    if (at === seen[0]) return seen
    seen.push(at)
  }
  assert.fail(`${key} never came back round`)
}

// Tabs to the button, as a keyboard user does.
async function tabTo (p, role) {
  for (let i = 0; i < MOST_STOPS; i++) {
    await p.keyboard.press('Shift+Tab')
    if (await footer(p, role).evaluate((el) => el === document.activeElement)) return
  }
  assert.fail(`Shift+Tab never reached ${role}`)
}

for (const script of SETTINGS_SCRIPTS) {
  const { file, entry, editor, open } = script
  describe(`${entry}'s dialog from the keyboard`, { concurrency: false }, () => {
    let context, p, errors, /** @type {[number, number]} */ cell
    before(async () => {
      ({ context, p, errors } = await openWith(browser(), [file]))
      cell = await emptyCell(p)
    })
    after(async () => { await context?.close() })
    afterEach(() => closeLeftoverDialog(p))

    // The digit goes in the selected cell and comes out again, so each check starts from the same board.
    const keysReachThePuzzle = async () => {
      await p.locator('.dialog').waitFor({ state: 'detached' })
      await selectCell(p, ...cell)
      const before = await boardState(p)
      await p.keyboard.press('5')
      assert.equal(await settle(async () => await boardState(p) !== before, true), true, 'a digit went in')
      await p.keyboard.press('Control+z')
      assert.equal(await settle(() => boardState(p), before), before, 'and came out')
    }

    it('opens with the focus inside, as a dialog with the script\'s name', async () => {
      await open(p)
      assert.equal(await focusIsInside(p), true)
      assert.equal(await p.getByRole('dialog', { name: entry, exact: true }).count(), 1)
      await p.keyboard.press('Escape')
      await keysReachThePuzzle()
    })

    it('Tab and Shift+Tab go round every control and never reach the page behind', async () => {
      await open(p)
      const forward = await walk(p, 'Tab')
      const roles = await p.evaluate((at) => at.map((i) => /** @type {HTMLElement} */ (document.querySelectorAll('.dialog *')[i]).dataset.role), forward)
      assert.deepEqual(roles.filter((role) => ['save', 'cancel', 'restore'].includes(role)), ['save', 'cancel', 'restore'])
      await p.keyboard.press('Escape')
      await p.locator('.dialog').waitFor({ state: 'detached' })
      await open(p)
      const back = await walk(p, 'Shift+Tab')
      assert.deepEqual(back.length, forward.length)
      assert.equal(back[0], forward.at(-1), 'Shift+Tab starts at the last control')
      await p.keyboard.press('Escape')
      await keysReachThePuzzle()
    })

    it('an arrow key on a dropdown changes it and leaves the focus on it, so the next one does too', async () => {
      await open(p)
      const dropdowns = p.locator(`${editor} select`)
      for (let i = 0; i < await dropdowns.count(); i++) {
        const dropdown = dropdowns.nth(i)
        await dropdown.focus()
        const atLast = await dropdown.evaluate((el) => el.selectedIndex === el.options.length - 1)
        for (const key of atLast ? ['ArrowUp', 'ArrowDown'] : ['ArrowDown', 'ArrowUp']) {
          const was = await dropdown.inputValue()
          await p.keyboard.press(key)
          assert.equal(await settle(async () => await dropdown.inputValue() !== was, true), true, `dropdown ${i + 1}: ${key} changed it`)
          assert.equal(await dropdown.evaluate((el) => el === document.activeElement), true, `dropdown ${i + 1} after ${key}`)
        }
      }
      await p.keyboard.press('Escape')
      await keysReachThePuzzle()
    })

    for (const key of KEYS) {
      it(`${key} on Cancel closes the dialog, and on Restore defaults fills the draft, and neither saves or touches the puzzle`, async () => {
        const saved = await ownedSettings(p, script)
        await open(p)
        const atDefault = await firstValue(p, editor)
        await editFirstControl(p, editor)
        assert.notEqual(await firstValue(p, editor), atDefault, 'the edit took')
        const before = await puzzle(p)
        await tabTo(p, 'restore')
        await p.keyboard.press(key)
        assert.equal(await settle(() => firstValue(p, editor), atDefault), atDefault)
        assert.equal(await focusIsInside(p), true)
        assert.deepEqual(await puzzle(p), before)
        await editFirstControl(p, editor)
        await tabTo(p, 'cancel')
        await p.keyboard.press(key)
        await p.locator('.dialog').waitFor({ state: 'detached' })
        assert.deepEqual(await ownedSettings(p, script), saved)
        assert.deepEqual(await puzzle(p), before)
        await keysReachThePuzzle()
      })
    }

    for (const key of KEYS) {
      it(`${key} on Save saves the draft once and closes the dialog, and enters nothing in the puzzle`, async () => {
        const saved = await ownedSettings(p, script)
        await open(p)
        const board = await boardState(p)
        const tool = await currentTool(p)
        await editFirstControl(p, editor)
        await p.evaluate(() => {
          window.__closes = 0
          const { closeDialog } = Framework
          Framework.closeDialog = function (...args) { window.__closes++; Framework.closeDialog = closeDialog; return closeDialog.apply(this, args) }
        })
        await tabTo(p, 'save')
        await p.keyboard.press(key)
        await p.locator('.dialog').waitFor({ state: 'detached' })
        assert.notDeepEqual(await ownedSettings(p, script), saved)
        assert.equal(await p.evaluate(() => window.__closes), 1)
        // Auto Color Cells' own colors may follow what it saved; the digits and marks may not.
        const withoutColors = (state) => JSON.stringify(JSON.parse(state).map(([value, marks]) => [value, marks]))
        assert.equal(withoutColors(await boardState(p)), withoutColors(board))
        assert.equal(await currentTool(p), tool)
        // Back to the defaults, so the next key's edit is a change too.
        await open(p)
        await footer(p, 'restore').click()
        await closeDialogWith(p, 'Save', editor)
      })
    }

    it('a held Enter presses Restore defaults once, and a held Enter on Cancel stops at the closed dialog', async () => {
      await open(p)
      const before = await puzzle(p)
      await p.evaluate(() => {
        window.__clicks = []
        document.addEventListener('click', (event) => window.__clicks.push(/** @type {HTMLElement} */ (event.target).dataset.role), true)
      })
      for (const role of ['restore', 'cancel']) {
        await tabTo(p, role)
        for (let i = 0; i < 4; i++) await p.keyboard.down('Enter')
        await p.keyboard.up('Enter')
      }
      await p.locator('.dialog').waitFor({ state: 'detached' })
      assert.deepEqual(await p.evaluate(() => window.__clicks), ['restore', 'cancel'])
      assert.deepEqual(await puzzle(p), before)
    })

    it('a press on the overlay still closes it, and the keys then reach the puzzle', async () => {
      await open(p)
      await p.mouse.click(...OFF_DIALOG)
      await keysReachThePuzzle()
    })

    it('Save darkens under the pointer, its white text at 4.5:1 or more', async () => {
      await open(p)
      const look = () => footer(p, 'save').evaluate((el) => {
        const { backgroundColor, color } = window.getComputedStyle(el)
        return [backgroundColor, color].map((c) => c.match(/\d+/g).map(Number))
      })
      await p.mouse.move(0, 0)
      const rest = await look()
      await footer(p, 'save').hover()
      const hover = await look()
      assert.deepEqual(hover[1], [255, 255, 255])
      assert.equal(contrastRatio(...hover) > contrastRatio(...rest), true, `${hover[0]} on hover, ${rest[0]} at rest`)
      assert.equal(contrastRatio(...hover) >= 4.5, true)
      await p.keyboard.press('Escape')
      await p.locator('.dialog').waitFor({ state: 'detached' })
    })

    it('the page raised no error', () => {
      assert.deepEqual(errors, [])
    })
  })
}

describe('SudokuPad\'s own dialog with every script\'s dialog installed', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ({ context, p, errors } = await openWith(browser(), SETTINGS_SCRIPTS.map(({ file }) => file)))
  })
  after(async () => { await context?.close() })

  it('is given no role, name or focus, after a script\'s dialog was open too', async () => {
    const own = () => p.locator('.dialog').evaluate((el) => ({ role: el.getAttribute('role'), label: el.getAttribute('aria-label'), tabindex: el.getAttribute('tabindex'), focused: el.contains(document.activeElement) }))
    const untouched = { role: null, label: null, tabindex: null, focused: false }
    await openSettingsDialog(p)
    assert.deepEqual(await own(), untouched)
    await p.keyboard.press('Escape')
    await SETTINGS_SCRIPTS[0].open(p)
    await p.keyboard.press('Escape')
    await openSettingsDialog(p)
    assert.deepEqual(await own(), untouched)
    // Shift+Tab leaves it for the page, as it does with no script.
    await p.keyboard.press('Shift+Tab')
    assert.equal(await p.locator('.dialog').evaluate((el) => el.contains(document.activeElement)), false)
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})
