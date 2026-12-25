import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { closeDialogWith, closeDialogsAFailedCaseOpens } from '../settings.mjs'
import { settle, stable } from '../settle.mjs'
import { IS_FIREFOX, useBrowser } from '../session.mjs'
import { menuPrevented } from '../input.mjs'
import { boxOpen, finishNote, gridPoint } from '../board.mjs'

const { DIALOG, TEXT_BOX, TEXTS } = textAnywhere
// A real mouse lands on whole page pixels, and a note's place is rounded to a hundredth.
const NEAR_PX = 1.5
const ON_AT = [2.5, 2.5]
// What 0.17.0 saved: a note at the middle of r3c3, in board units of 64 to a cell.
const OLD_NOTE = { kind: 'text', color: 1, size: 20, opacity: 100, text: 'old', at: [160, 160] }

const browser = useBrowser()

describe('Text Anywhere\'s notes off the board', { concurrency: false }, () => {
  let context, p, errors, savedNote

  const read = (fn, arg) => p.evaluate(fn, arg)
  const saved = () => textAnywhere.saved(p)
  const texts = () => textAnywhere.texts(p)
  const reload = () => textAnywhere.reloadOnTextAnywhere(p)
  const near = (got, want) => got.length === want.length && got.every((v, i) => Math.abs(v - want[i]) <= NEAR_PX)
  const noteMiddle = (text) => read(([selector, want]) => {
    const box = [...document.querySelectorAll(selector)].find((e) => e.textContent === want).getBoundingClientRect()
    return [box.x + box.width / 2, box.y + box.height / 2]
  }, [TEXTS, text])
  const noteStart = (text) => textAnywhere.noteStart(p, text)
  const noteInCells = (text) => textAnywhere.noteInCells(p, text)
  const blankPoints = () => read(() => {
    const controls = document.querySelector('#controls').getBoundingClientRect()
    const board = Framework.app.svgRenderer.getElem().getBoundingClientRect()
    return { right: [Math.round((controls.right + window.innerWidth) / 2), Math.round(controls.top + controls.height / 2)], below: [Math.round(board.left + board.width / 3), Math.round((board.bottom + window.innerHeight) / 2)] }
  })
  const typeAt = async (point, content) => {
    await p.mouse.click(...point)
    await p.keyboard.type(content)
    await finishNote(p)
  }
  const dragFromTo = async (from, to) => {
    await p.mouse.move(...from)
    await p.mouse.down()
    await p.mouse.move(...to, { steps: 8 })
    await p.mouse.up()
  }
  const closeDialog = () => closeDialogWith(p, 'Cancel', DIALOG)

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser()))
    ;({ savedNote } = textAnywhere.tools(p))
    await textAnywhere.forgetNotes(p)
    await reload()
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('a click right of the controls and one below the board each start a note there, stored in board units and starting at the click', async () => {
    const { right, below } = await blankPoints()
    await typeAt(right, 'R')
    await typeAt(below, 'B')
    assert.deepEqual(await texts(), ['R', 'B'])
    for (const [text, point] of [['R', right], ['B', below]]) {
      const note = await savedNote(text)
      assert.equal(note.fixed, undefined, `${text} is stored in board units, not a screen point`)
      assert.equal(note.at.length, 2)
      const start = await noteStart(text)
      assert.equal(near(start, point), true, `${text} starts at ${start}, clicked at ${point}`)
    }
  })

  // SudokuPad keeps a press in a dialog from reaching any tool; a press on the top bar, or on a drawn part of the control panel, does reach Text
  // Anywhere, and only the script's own check of the controls keeps it from starting a note there.
  it('a click beside the undo button, on the top bar or in an open dialog starts no note', async () => {
    const before = await saved()
    const controls = await p.locator('#controls').boundingBox()
    const undo = await p.locator('#control-undo').boundingBox()
    const topbar = await p.locator('.topbar').boundingBox()
    // The space between the undo button and the left of the panel, and the middle of the top bar. Chromium counts a point there as touching the
    // button, and the press goes to the panel; Firefox hit-tests whole pixels, so there it is the first one inside the button, which undoes.
    const beside = IS_FIREFOX ? Math.ceil(undo.x) : controls.x + 2
    const spots = [[beside, undo.y + undo.height / 2], [topbar.x + topbar.width / 2, topbar.y + topbar.height / 2]]
    for (const spot of spots) {
      await p.mouse.click(...spot)
      assert.equal(await boxOpen(p), false, `a click at ${spot} opened no note`)
    }
    await p.click('.text-anywhere-settings')
    const dialog = await p.locator(DIALOG).boundingBox()
    await p.mouse.click(dialog.x + 4, dialog.y + dialog.height / 2)
    assert.equal(await boxOpen(p), false, 'a click in the dialog opened no note')
    await closeDialog()
    // In Firefox the first spot's press took the last note's undo mark back; Redo brings it back, and does nothing where none was taken.
    await p.click('#control-redo')
    assert.deepEqual(await settle(saved, before), before)
    assert.deepEqual(await settle(texts, ['R', 'B']), ['R', 'B'], 'the notes are drawn again')
  })

  it('a click on another script\'s pop-up menu over the board starts no note', async () => {
    const at = await gridPoint(p, ON_AT)
    await read(([x, y]) => {
      const menu = Object.assign(document.createElement('div'), { id: 'made-up-menu', textContent: 'Menu' })
      menu.setAttribute('role', 'menu')
      Object.assign(menu.style, { position: 'fixed', left: `${x - 40}px`, top: `${y - 40}px`, width: '80px', height: '80px', background: '#fff', zIndex: '9999' })
      document.body.append(menu)
    }, at)
    try {
      await p.mouse.click(...at)
      assert.equal(await boxOpen(p), false)
    } finally {
      await read(() => document.getElementById('made-up-menu').remove())
    }
  })

  it('a right click beside the board has its menu suppressed, and one on a control keeps it', async () => {
    const undo = await p.locator('#control-undo').boundingBox()
    const { below } = await blankPoints()
    assert.deepEqual(await menuPrevented(p, [below[0] + 60, below[1]]), [true], 'beside the board')
    assert.deepEqual(await menuPrevented(p, [undo.x + undo.width / 2, undo.y + undo.height / 2]), [false], 'on the undo button')
    // SudokuPad's Undo button acts on a right press too, which took the last note's mark back; Redo brings it back.
    await p.click('#control-redo')
    assert.deepEqual(await settle(texts, ['R', 'B']), ['R', 'B'], 'the notes are drawn again')
  })

  it('an open dialog is drawn over the notes', async () => {
    await p.click('.text-anywhere-settings')
    await p.locator(DIALOG).waitFor({ state: 'visible' })
    const covered = await textAnywhere.topmostAtNotes(p)
    await closeDialog()
    assert.deepEqual(covered, ['dialog', 'dialog'])
  })

  it('a double-click on an off-board note reopens it in place, and a right click erases it', async () => {
    const { right } = await blankPoints()
    await p.mouse.dblclick(...right)
    assert.equal(await p.locator(TEXT_BOX).textContent(), 'R')
    await finishNote(p)
    await p.mouse.click(...right, { button: 'right' })
    assert.deepEqual(await texts(), ['B'])
    assert.equal(await savedNote('R'), undefined)
  })

  it('after a window resize that leaves it in reach an off-board note and an on-board note stay beside the same cells', async () => {
    await typeAt(await gridPoint(p, ON_AT), 'G')
    const belowCells = await noteInCells('B')
    const cells = await noteInCells('G')
    await p.setViewportSize({ width: 1000, height: 900 })
    assert.deepEqual(await stable(() => noteInCells('G')), cells)
    assert.deepEqual(await stable(() => noteInCells('B')), belowCells, 'the off-board note moved with the board')
    await p.setViewportSize({ width: 1200, height: 900 })
    assert.deepEqual(await stable(() => noteInCells('G')), cells)
    assert.deepEqual(await stable(() => noteInCells('B')), belowCells)
  })

  it('after SudokuPad lays the page out again, with no window resize, an on-board note stays over its cells and an off-board one beside them', async () => {
    const cells = await noteInCells('G')
    const belowCells = await noteInCells('B')
    const cellWidth = () => read(() => Framework.app.grid.getCell(0, 0).elem.getBoundingClientRect().width)
    const widthBefore = await cellWidth()
    // App.resize fits the board to the .game box; a narrower box makes a smaller board.
    await read(() => {
      /** @type {HTMLElement} */ (document.querySelector('.game')).style.width = '800px'
      Framework.app.resize()
    })
    assert.notEqual(await cellWidth(), widthBefore, 'the layout changed the board\'s size')
    assert.deepEqual(await stable(() => noteInCells('G')), cells)
    assert.deepEqual(await stable(() => noteInCells('B')), belowCells, 'the note below the board moved with it')
    await read(() => {
      /** @type {HTMLElement} */ (document.querySelector('.game')).style.width = ''
      Framework.app.resize()
    })
    assert.deepEqual(await stable(() => noteInCells('G')), cells)
  })

  it('after the page scrolls, with no resize and no style written, an on-board note stays over its cells', async () => {
    const cells = await noteInCells('G')
    // A tall block past the page's end, added to the body (a child, so no attribute of the board's parents is written).
    await read(() => {
      const tall = Object.assign(document.createElement('div'), { id: 'tall-page' })
      tall.style.cssText = 'position: absolute; top: 0; left: 0; width: 1px; height: 2000px; visibility: hidden'
      document.body.appendChild(tall)
    })
    await stable(() => noteInCells('G'))
    try {
      await read(() => window.scrollTo(0, 300))
      assert.equal(await read(() => window.scrollY), 300, 'the page scrolled')
      assert.deepEqual(await stable(() => noteInCells('G')), cells)
    } finally {
      await read(() => {
        window.scrollTo(0, 0)
        document.getElementById('tall-page').remove()
      })
    }
    assert.deepEqual(await stable(() => noteInCells('G')), cells)
  })

  it('a note dragged off the board is stored in board units where it was dropped, and dragged back it is over the cells it was dropped on, each over a reload', async () => {
    const { right } = await blankPoints()
    await dragFromTo(await gridPoint(p, ON_AT), right)
    const off = await savedNote('G')
    assert.equal(near(await noteStart('G'), right), true, `starts at ${await noteStart('G')}, dropped at ${right}`)
    assert.equal(off.fixed, undefined)
    assert.equal(off.at.length, 2)
    await reload()
    assert.equal(near(await settle(() => noteStart('G'), await noteStart('G')), right), true, 'after a reload')
    const back = [6.5, 4.5]
    await dragFromTo(right, await gridPoint(p, back))
    const on = await savedNote('G')
    assert.equal(on.fixed, undefined)
    assert.deepEqual(await noteInCells('G'), back)
    await reload()
    assert.deepEqual(await settle(() => noteInCells('G'), back), back)
  })

  it('a note saved before 0.18.0 loads over the cell it was put on', async () => {
    await textAnywhere.plantNotes(p, [OLD_NOTE])
    await reload()
    assert.deepEqual(await settle(texts, ['old']), ['old'])
    // Its stored point is where the text starts, so it starts in the cell the old version drew its middle in.
    assert.deepEqual((await noteInCells('old')).map(Math.floor), ON_AT.map(Math.floor))
  })

  it('a corner drag that carries a selected off-board note past the window\'s edge ends with the note wholly inside the window, and saved there', async () => {
    await typeAt((await blankPoints()).right, 'N')
    await p.mouse.click(...await noteMiddle('N'))
    const before = (await savedNote('N')).at
    const handle = await p.locator(textAnywhere.HANDLES).last().boundingBox()
    const [x, y] = [handle.x + handle.width / 2, handle.y + handle.height / 2]
    const innerWidth = await read(() => window.innerWidth)
    assert.equal(x + 150 > innerWidth - 10, true, `the drag's end ${x + 150} is past the window's edge ${innerWidth}`)
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 150, y + 20, { steps: 8 })
    await textAnywhere.frames(p)
    assert.deepEqual((await savedNote('N')).at, before, 'the point is saved once, on the release, and does not follow the drag')
    await p.mouse.up()
    const edges = await read((selector) => {
      const { right, bottom } = [...document.querySelectorAll(selector)].find((e) => e.textContent === 'N').getBoundingClientRect()
      return { right, bottom, width: window.innerWidth, height: window.innerHeight }
    }, TEXTS)
    assert.equal(edges.right <= edges.width && edges.bottom <= edges.height, true, `the note ends at ${edges.right}, ${edges.bottom} in a ${edges.width} x ${edges.height} window`)
    const note = await savedNote('N')
    assert.equal(note.box.length, 2)
    assert.equal(note.fixed, undefined)
    assert.notDeepEqual(note.at, before, 'saved where it was drawn, inside the window')
    const cells = await noteInCells('N')
    await p.setViewportSize({ width: 1600, height: 900 })
    assert.deepEqual(await stable(() => noteInCells('N')), cells, 'the note stays where it was drawn when the window widens')
    await p.setViewportSize({ width: 1200, height: 900 })
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})
