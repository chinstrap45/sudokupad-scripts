import { after, afterEach, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { allFillsOn, BUTTON, DEFAULT_FILL, EDITOR, group, MENU, MODE_STORAGE_KEY, SAVED_MODE, ODD_EVEN, openSession, pressTo, ROW_CORNER, savedProfiles, watch, reloadSession, openEditorOn, openMenuOn, tools as pageTools } from './auto-color-cells-fixtures.mjs'
import { enter, markMode } from '../board.mjs'
import { closeDialogWith, closeLeftoverDialog } from '../settings.mjs'
import { settle } from '../settle.mjs'
import { scriptSource, useBrowser } from '../session.mjs'

const script = scriptSource('auto-color-cells.user.js')

const CELL_SELECT = `${EDITOR} select[data-role="cell-profile"]`
// 1 to 5 on palette key 4, 8 and 9 on key 6: its icon shows 3 and 9, Odd/Even's 5 and 4.
const SPLIT = [group('4', ['1', '2', '3', '4', '5']), group('6', ['8', '9'])]
const SPLIT_ICON = ['3', '9']
const ODD_EVEN_ICON = ['5', '4']
const TWO = [{ name: 'Split', groups: SPLIT }, { name: 'Odd/Even', groups: ODD_EVEN }]
// The given 5 at (0,0) and 6 at (1,0): Split colors the first with key 4 and leaves the second; Odd/Even gives keys 1 and 2.
const SPLIT_CELLS = [['4'], []]
const ODD_EVEN_CELLS = [['1'], ['2']]
// What the script added while it also colored digits (#1619): its stylesheet of digit shades, the conflict circles' layer, and the digit attributes.
const DIGIT_COLORING = ['#color-by-digit-digits', '#color-by-digit-circles', '[data-color-by-digit]', '[data-color-by-digit-on]']

const browser = useBrowser()

const tools = (p) => {
  const { read, label, getState, undo } = pageTools(p)
  const cells = () => read(() => [[0, 0], [1, 0]].map(([r, c]) => [...(Framework.app.grid.getCell(r, c).colours || [])]))
  const icon = () => p.$$eval(`${BUTTON} svg text`, (es) => es.map((e) => e.textContent))
  const redo = () => p.click('#control-redo')
  const closeMenu = async () => {
    await p.keyboard.press('Escape')
    await p.locator(MENU).waitFor({ state: 'detached' })
  }
  // Each pick as `<target><index>`, with `*` on the marked one, and every checkbox the menu holds.
  const menu = async () => {
    await openMenuOn(p)
    const rows = await p.$$eval(`${MENU} [data-act=pick]`, (es) => es.map((e) => `${e.dataset.target}${e.dataset.index}${e.getAttribute('aria-checked') === 'true' ? '*' : ''}`))
    const boxes = await p.locator(`${MENU} input[type=checkbox], ${MENU} [data-act=tick]`).count()
    await closeMenu()
    return { rows, boxes }
  }
  const pick = async (index) => {
    await openMenuOn(p)
    await p.click(`${MENU} [data-act=pick][data-index="${index}"]`)
    await p.locator(MENU).waitFor({ state: 'detached' })
  }
  const save = () => closeDialogWith(p, 'Save', EDITOR)
  const digitColoring = () => read((selectors) => selectors.filter((s) => document.querySelector(s) !== null), DIGIT_COLORING)
  return { read, label, cells, getState, icon, undo, redo, menu, pick, save, digitColoring }
}

describe('the profile picks, saved on, injected after Start Puzzle', { concurrency: false }, () => {
  let context, p, errors, t

  before(async () => {
    ;({ context, p, errors } = await openSession(browser(), script, { saved: { ...savedProfiles({ profiles: TWO, active: 0 }), [MODE_STORAGE_KEY]: SAVED_MODE.On } }))
    t = tools(p)
    await enter(p, 0, 2, '4')
  })
  after(async () => { await context.close() })

  it('the menu lists the profiles alone, the cell profile marked, with no checkbox and no second column', async () => {
    assert.deepEqual(await settle(t.cells, SPLIT_CELLS), SPLIT_CELLS)
    assert.deepEqual(await t.menu(), { rows: ['cells0*', 'cells1'], boxes: 0 })
  })

  it('a pick recolors the cells as one undo step, and Undo and Redo move the pick with them', async () => {
    // Opening and closing the menu first takes SudokuPad's own deselect step, so the one undo below is the pick's.
    await t.menu()
    await t.pick(1)
    assert.deepEqual(await settle(t.cells, ODD_EVEN_CELLS), ODD_EVEN_CELLS)
    assert.deepEqual(await t.icon(), ODD_EVEN_ICON)
    await t.undo()
    assert.deepEqual(await settle(t.cells, SPLIT_CELLS), SPLIT_CELLS)
    assert.deepEqual(await settle(t.icon, SPLIT_ICON), SPLIT_ICON)
    await t.redo()
    assert.deepEqual(await settle(t.cells, ODD_EVEN_CELLS), ODD_EVEN_CELLS)
    assert.deepEqual(await t.menu(), { rows: ['cells0', 'cells1*'], boxes: 0 })
  })

  it('nothing colors entered digits, corner marks or centre marks, and the script adds no digit stylesheet, circle layer or digit attribute', async () => {
    await markMode(p, '#control-corner', () => enter(p, 0, 5, '8'))
    await markMode(p, '#control-centre', () => enter(p, 1, 6, '8'))
    for (const [place, digit] of [['entered', '4'], ['corner', '8'], ['centre', '8']]) {
      assert.deepEqual(await watch(allFillsOn(p, place, digit)), [[DEFAULT_FILL]], place)
    }
    assert.deepEqual(await t.digitColoring(), [])
  })

  it('the icon shows the cell profile, on and off', async () => {
    await pressTo(p, 'Off')
    assert.deepEqual(await t.icon(), ODD_EVEN_ICON)
    await pressTo(p, 'On')
    assert.deepEqual(await t.icon(), ODD_EVEN_ICON)
  })

  it('a reload keeps the pick', async () => {
    await reloadSession(p, script)
    assert.equal(await t.label(), 'On')
    assert.deepEqual(await t.icon(), ODD_EVEN_ICON)
    assert.deepEqual(await t.menu(), { rows: ['cells0', 'cells1*'], boxes: 0 })
  })

  it('no uncaught page errors', () => {
    assert.deepEqual(errors, [])
  })
})

describe('the dialog\'s Profile pulldown, saved on, injected after Start Puzzle', { concurrency: false }, () => {
  let context, p, errors, t
  const ROW = (index) => `${EDITOR} [data-role=profile-row][data-index="${index}"]`

  before(async () => {
    ;({ context, p, errors } = await openSession(browser(), script, { saved: { ...savedProfiles({ profiles: TWO, active: 0 }), [MODE_STORAGE_KEY]: SAVED_MODE.On } }))
    t = tools(p)
  })
  after(async () => { await context.close() })
  afterEach(() => closeLeftoverDialog(p))

  it('the dialog shows the Profile pulldown, with no On box and no Digit pulldown', async () => {
    await openEditorOn(p)
    assert.equal(await p.locator(`${EDITOR} input[type=checkbox]`).count(), 0)
    assert.deepEqual(await p.$$eval(`${EDITOR} select[data-role$="-profile"]`, (es) => es.map((e) => /** @type {HTMLElement} */ (e).dataset.role)), ['cell-profile'])
    assert.doesNotMatch(await p.locator(EDITOR).innerText(), /Digit\b(?!s)|Same as cell/)
    await closeDialogWith(p, 'Cancel', EDITOR)
  })

  it('selecting a row changes no color and saves no pick, and the in use tag stays on the pulldown\'s row', async () => {
    assert.deepEqual(await settle(t.cells, SPLIT_CELLS), SPLIT_CELLS)
    await openEditorOn(p)
    assert.equal(await p.locator(`${ROW(1)} button:not([data-act=delete])`).count(), 0)
    await p.click(ROW(1), ROW_CORNER)
    assert.equal(await p.locator(`${ROW(1)}[aria-checked=true]`).count(), 1)
    assert.deepEqual([await p.locator(`${ROW(0)} .cbd-in-use`).count(), await p.locator(`${ROW(1)} .cbd-in-use`).count()], [1, 0])
    assert.equal(await p.locator(CELL_SELECT).inputValue(), '0')
    await t.save()
    assert.equal((await t.getState()).active, 0)
    assert.deepEqual(await watch(t.cells), [SPLIT_CELLS])
  })

  it('the Profile pulldown sets the cell profile, and Save recolors the cells', async () => {
    await openEditorOn(p)
    await p.selectOption(CELL_SELECT, '1')
    await t.save()
    assert.equal((await t.getState()).active, 1)
    assert.deepEqual(await settle(t.cells, ODD_EVEN_CELLS), ODD_EVEN_CELLS)
  })

  it('Cancel drops the pulldown\'s pick', async () => {
    await openEditorOn(p)
    await p.selectOption(CELL_SELECT, '0')
    await closeDialogWith(p, 'Cancel', EDITOR)
    assert.equal((await t.getState()).active, 1)
    assert.equal(await t.label(), 'On')
    assert.deepEqual(await watch(t.cells), [ODD_EVEN_CELLS])
  })

  it('no uncaught page errors', () => {
    assert.deepEqual(errors, [])
  })
})
