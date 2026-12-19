import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { useBrowser } from '../session.mjs'
import { boxOpen, cellProps, clickAt, finishNote, gridPoint, typeText } from '../board.mjs'

const { HANDLES, SELECTED, SELECTION_RECTANGLE, TEXT_BOX, TEXTS } = textAnywhere
// In cells from the grid's top left: two notes, and empty space for new ones.
const A_AT = [1.5, 1.5]
const B_AT = [4.5, 4.5]
const EMPTY = [7.5, 1.5]
const EMPTY_TWO = [7.5, 6.5]
// Still empty once the notes above are typed.
const FREE = [2.5, 7.5]
const BOTTOM_RIGHT = 3
const NEAR_CELLS = 0.1

const browser = useBrowser()

describe('Text Anywhere\'s endings, clicks and cancelled drags', { concurrency: false }, () => {
  let context, p, errors, savedNote

  const saved = () => textAnywhere.saved(p)
  const texts = () => textAnywhere.texts(p)
  const slip = async (at, dx, dy) => {
    const [x, y] = await gridPoint(p, at)
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + dx, y + dy, { steps: 3 })
    await p.mouse.up()
  }
  const near = (a, b) => Math.abs(a - b) <= NEAR_CELLS
  const handleMiddle = async () => {
    const { x, y, width, height } = await p.locator(HANDLES).nth(BOTTOM_RIGHT).boundingBox()
    // Rounded outward: the middle is the open box's corner, and Firefox hit-tests a whole pixel, which rounded down is in the box.
    return [Math.ceil(x + width / 2), Math.ceil(y + height / 2)]
  }

  const resizeUndoneBy = async (key) => {
    await textAnywhere.reopen(p, await gridPoint(p, A_AT))
    const open = await p.locator(TEXT_BOX).boundingBox()
    const [ox, oy] = await handleMiddle()
    await p.mouse.move(ox, oy)
    await p.mouse.down()
    await p.mouse.move(ox + 90, oy + 50, { steps: 6 })
    assert.ok((await p.locator(TEXT_BOX).boundingBox()).width > open.width + 20, 'the drag resized the open note')
    await p.keyboard.press(key)
    await p.mouse.up()
    assert.equal(await boxOpen(p), true, 'the note stays open')
    const back = await p.locator(TEXT_BOX).boundingBox()
    assert.ok(Math.abs(back.width - open.width) < 1 && Math.abs(back.height - open.height) < 1, `size back to ${open.width}x${open.height}, now ${back.width}x${back.height}`)
  }

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser(), { contextOptions: { viewport: { width: 1200, height: 900 } } }))
    ;({ savedNote } = textAnywhere.tools(p))
    await textAnywhere.forgetNotes(p)
    await textAnywhere.reloadOnTextAnywhere(p)
    await typeText(p, A_AT, 'A')
    await typeText(p, B_AT, 'B')
    assert.deepEqual(await texts(), ['A', 'B'])
  })
  after(async () => { await context.close() })

  it('Escape closes the open note and leaves it selected, so an arrow key nudges it at once', async () => {
    await clickAt(p, EMPTY)
    await p.keyboard.type('X')
    await p.keyboard.press('Escape')
    assert.equal(await boxOpen(p), false)
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['X'])
    assert.equal(await textAnywhere.tool(p), 'textanywhere')
    const before = (await savedNote('X')).at
    await p.keyboard.press('ArrowRight')
    assert.ok((await savedNote('X')).at[0] > before[0], 'the arrow key moved the note')
    await p.keyboard.press('Escape')
    assert.deepEqual(await textAnywhere.selectedTexts(p), [])
    assert.deepEqual(await texts(), ['A', 'B', 'X'])
  })

  it('a click on empty space only finishes the open note, and the next click there starts a new one', async () => {
    await textAnywhere.reopen(p, await gridPoint(p, A_AT))
    await clickAt(p, EMPTY_TWO)
    assert.equal(await boxOpen(p), false, 'no new note is open')
    assert.deepEqual(await textAnywhere.selectedTexts(p), [], 'and nothing is selected')
    assert.deepEqual(await texts(), ['A', 'B', 'X'])
    await clickAt(p, EMPTY_TWO)
    assert.equal(await boxOpen(p), true, 'the second click opened a new note')
    assert.equal(await p.locator(TEXT_BOX).textContent(), '')
    const box = await p.locator(TEXT_BOX).boundingBox()
    const [x, y] = await gridPoint(p, EMPTY_TWO)
    assert.ok(Math.abs(box.x - x) < 6 && y > box.y && y < box.y + box.height, `the new note starts at the click, ${x},${y}, not ${box.x},${box.y}`)
    await clickAt(p, FREE)
    assert.equal(await boxOpen(p), false, 'a click away from the empty note')
    assert.deepEqual(await texts(), ['A', 'B', 'X'], 'leaves nothing behind')
    assert.deepEqual((await textAnywhere.saved(p)).map((note) => note.text), ['A', 'B', 'X'])
  })

  it('digits typed after the click away pick a color, as with no note open', async () => {
    const color = () => p.evaluate((key) => Framework.getData(key), textAnywhere.COLOR_KEY)
    await textAnywhere.reopen(p, await gridPoint(p, A_AT))
    await clickAt(p, EMPTY_TWO)
    await p.keyboard.press('5')
    assert.equal(await color(), 5)
    // Color 2 is the one a new note starts in.
    await p.keyboard.press('2')
    assert.equal(await color(), 2)
    assert.deepEqual(await texts(), ['A', 'B', 'X'])
  })

  it('a drag or a slip from empty space with a note open only closes it', async () => {
    await textAnywhere.reopen(p, await gridPoint(p, A_AT))
    const [x, y] = await gridPoint(p, [0.4, 0.4])
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 150, y + 150, { steps: 5 })
    await textAnywhere.frames(p)
    assert.equal(await p.locator(SELECTION_RECTANGLE).count(), 0, 'no rectangle is drawn')
    await p.mouse.up()
    assert.equal(await boxOpen(p), false)
    assert.deepEqual(await textAnywhere.selectedTexts(p), [])
    await textAnywhere.reopen(p, await gridPoint(p, A_AT))
    await slip(EMPTY_TWO, 6, 3)
    assert.equal(await boxOpen(p), false, 'a 6 px slip opens nothing either')
    assert.deepEqual(await texts(), ['A', 'B', 'X'])
  })

  it('a press that only the closed note reaches, its header drawn taller than typed, only finishes it and selects nothing', async () => {
    await clickAt(p, FREE)
    await p.keyboard.type('# a\n# b\n# c')
    const open = await p.locator(TEXT_BOX).boundingBox()
    await p.mouse.click(open.x + 5, open.y + open.height + 8)
    assert.equal(await boxOpen(p), false)
    assert.deepEqual(await textAnywhere.selectedTexts(p), [])
    assert.equal((await texts()).length, 4)
    const closed = await p.locator(TEXTS).last().boundingBox()
    assert.ok(open.y + open.height + 8 < closed.y + closed.height, `the press was on the closed note, which ends at ${closed.y + closed.height}`)
    await p.mouse.click(closed.x + 5, closed.y + 5)
    await p.keyboard.press('Delete')
    assert.deepEqual(await texts(), ['A', 'B', 'X'])
  })

  it('a press whose release never came leaves the next press as it would be', async () => {
    await textAnywhere.reopen(p, await gridPoint(p, A_AT))
    await p.evaluate(([x, y]) => document.elementFromPoint(x, y).dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: x, clientY: y })), await gridPoint(p, EMPTY_TWO))
    assert.equal(await boxOpen(p), false, 'the lost press closed the note')
    await textAnywhere.clickNote(p, B_AT)
    assert.equal(await boxOpen(p), false, 'the next press is on the note, and opens none')
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['B'])
    await p.keyboard.press('Escape')
  })

  it('a click on a control with a note open only finishes it', async () => {
    await textAnywhere.reopen(p, await gridPoint(p, A_AT))
    await p.locator('.topbar').click({ position: { x: 5, y: 5 } })
    assert.equal(await boxOpen(p), false)
  })

  it('Enter reopens the one selected note with the caret at its end, and starts no new line', async () => {
    await textAnywhere.clickNote(p, A_AT)
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['A'])
    await p.keyboard.press('Enter')
    assert.equal(await boxOpen(p), true)
    assert.equal(await p.locator(TEXT_BOX).textContent(), 'A', 'no line break came with the Enter')
    await p.keyboard.type('z')
    await p.keyboard.press('Escape')
    assert.deepEqual(await texts(), ['Az', 'B', 'X'])
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['Az'])
    await p.keyboard.press('Escape')
    assert.deepEqual(await textAnywhere.selectedTexts(p), [])
  })

  it('a click that slips opens a note on empty space and only ends a selection; a real rectangle still selects', async () => {
    await slip(EMPTY_TWO, 6, 3)
    assert.equal(await boxOpen(p), true, 'a 6 px slip on empty space opened a note')
    await p.keyboard.type('S')
    await finishNote(p)
    assert.deepEqual(await texts(), ['Az', 'B', 'X', 'S'])
    await textAnywhere.clickNote(p, B_AT)
    await slip(FREE, 5, 5)
    assert.equal(await boxOpen(p), false, 'with a selection, a slip only ends it')
    assert.deepEqual(await textAnywhere.selectedTexts(p), [])
    await slip(FREE, 40, 40)
    assert.equal(await boxOpen(p), false, 'a larger rectangle that selects nothing opens no note')
    await slip([0.4, 0.4], 150, 150)
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['Az'], 'a rectangle over a note selects it')
    await p.keyboard.press('Escape')
  })

  it('a press on a note that moves 4 px is still a click: it selects the note and moves nothing', async () => {
    const before = (await savedNote('B')).at
    const drawnAt = () => p.evaluate((selector) => {
      const r = [...document.querySelectorAll(selector)].find((e) => e.textContent === 'B').getBoundingClientRect()
      return [r.left, r.top]
    }, TEXTS)
    const [x, y] = await textAnywhere.noteAt(p, B_AT)
    const start = await drawnAt()
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 4, y, { steps: 2 })
    await textAnywhere.frames(p)
    const held = await drawnAt()
    assert.ok(Math.abs(held[0] - start[0]) <= 0.5 && Math.abs(held[1] - start[1]) <= 0.5, `with the button held the note is drawn at ${held}, not ${start}: it follows a drag`)
    await p.mouse.up()
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['B'])
    assert.deepEqual((await savedNote('B')).at, before)
    await p.keyboard.press('Escape')
  })

  it('a note of only spaces is removed when it closes, and typing spaces into a new note makes none', async () => {
    await clickAt(p, FREE)
    await p.keyboard.type('   ')
    await p.keyboard.press('Escape')
    assert.deepEqual(await texts(), ['Az', 'B', 'X', 'S'])
    assert.deepEqual(await textAnywhere.selectedTexts(p), [])
    await textAnywhere.reopen(p, await gridPoint(p, B_AT))
    await p.keyboard.press('Backspace')
    await p.keyboard.type('  ')
    await p.keyboard.press('Escape')
    assert.deepEqual(await texts(), ['Az', 'X', 'S'])
    assert.deepEqual((await saved()).map((note) => note.text), ['Az', 'X', 'S'])
  })

  it('trailing spaces are trimmed from every line when a note closes', async () => {
    await clickAt(p, FREE)
    await p.keyboard.type('ab   ')
    await p.keyboard.press('Enter')
    await p.keyboard.type('cd  ')
    await p.keyboard.press('Escape')
    assert.deepEqual((await saved()).map((note) => note.text), ['Az', 'X', 'S', 'ab\ncd'])
    await p.keyboard.press('Delete')
    assert.deepEqual((await saved()).map((note) => note.text), ['Az', 'X', 'S'])
  })

  it('Escape during a drag puts the notes back and ends the drag, and the release does nothing', async () => {
    await textAnywhere.clickNote(p, A_AT)
    await p.keyboard.down('Shift')
    try {
      await textAnywhere.clickNote(p, EMPTY_TWO)
    } finally {
      await p.keyboard.up('Shift')
    }
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['Az', 'S'])
    const [az, s] = [await textAnywhere.noteInCells(p, 'Az'), await textAnywhere.noteInCells(p, 'S')]
    const [x, y] = await textAnywhere.noteAt(p, A_AT)
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 120, y + 60, { steps: 8 })
    const moved = await textAnywhere.noteInCells(p, 'Az')
    assert.ok(!near(moved[0], az[0]) || !near(moved[1], az[1]), 'the note followed the pointer')
    await p.keyboard.press('Escape')
    const back = await textAnywhere.noteInCells(p, 'Az')
    assert.ok(near(back[0], az[0]) && near(back[1], az[1]), `back at ${az}, now ${back}`)
    await p.mouse.move(x + 200, y + 100, { steps: 5 })
    await p.mouse.up()
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['Az', 'S'], 'the selection stays')
    for (const [text, was] of /** @type {[text: string, was: number[]][]} */ ([['Az', az], ['S', s]])) {
      const now = await textAnywhere.noteInCells(p, text)
      assert.ok(near(now[0], was[0]) && near(now[1], was[1]), `${text} stayed at ${was}, now ${now}`)
    }
    assert.equal(await p.locator(SELECTION_RECTANGLE).count(), 0)
    await p.keyboard.press('Escape')
  })

  it('Escape during a selection rectangle drops the rectangle, and the release selects nothing', async () => {
    const [x, y] = await gridPoint(p, [0.4, 0.4])
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(...await gridPoint(p, [3, 3]), { steps: 6 })
    assert.equal(await p.locator(SELECTION_RECTANGLE).count(), 1, 'the rectangle shows')
    await p.keyboard.press('Escape')
    assert.equal(await p.locator(SELECTION_RECTANGLE).count(), 0, 'Escape dropped it')
    await p.mouse.move(...await gridPoint(p, A_AT), { steps: 3 })
    await p.mouse.up()
    assert.deepEqual(await textAnywhere.selectedTexts(p), [], 'the release over a note selected nothing')
    assert.equal(await boxOpen(p), false)
  })

  it('Escape during a resize puts the size back: a selected note, and the open note, which stays open', async () => {
    await textAnywhere.clickNote(p, A_AT)
    const before = await p.evaluate((selector) => document.querySelector(selector).getBoundingClientRect().toJSON(), SELECTED)
    const [hx, hy] = await handleMiddle()
    await p.mouse.move(hx, hy)
    await p.mouse.down()
    await p.mouse.move(hx + 90, hy + 50, { steps: 6 })
    const grown = await p.evaluate((selector) => document.querySelector(selector).getBoundingClientRect().width, SELECTED)
    assert.ok(grown > before.width + 20, 'the drag resized the note')
    await p.keyboard.press('Escape')
    await p.mouse.move(hx + 120, hy + 80, { steps: 3 })
    await p.mouse.up()
    const after = await p.evaluate((selector) => document.querySelector(selector).getBoundingClientRect().toJSON(), SELECTED)
    assert.ok(Math.abs(after.width - before.width) < 1 && Math.abs(after.height - before.height) < 1, `size back to ${before.width}x${before.height}, now ${after.width}x${after.height}`)
    assert.equal((await savedNote('Az')).box, undefined, 'nothing saved')
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['Az'])
    await p.keyboard.press('Escape')

    await resizeUndoneBy('Escape')
    await p.keyboard.press('Escape')
    assert.equal(await boxOpen(p), false, 'a second Escape closes it')
    assert.equal((await savedNote('Az')).box, undefined)
  })

  it('Ctrl+Enter closes the open note like Escape, with no extra line, and leaves it selected; Shift+Enter still adds a line', async () => {
    await p.keyboard.press('Escape')
    await clickAt(p, FREE)
    await p.keyboard.type('one')
    await p.keyboard.press('Shift+Enter')
    assert.equal(await boxOpen(p), true, 'Shift+Enter keeps the note open')
    await p.keyboard.type('two')
    await p.keyboard.press('Control+Enter')
    assert.equal(await boxOpen(p), false, 'Ctrl+Enter closed the note')
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['one\ntwo'])
    assert.deepEqual((await saved()).map((note) => note.text), ['Az', 'X', 'S', 'one\ntwo'])
    await p.keyboard.press('Delete')
    assert.deepEqual((await saved()).map((note) => note.text), ['Az', 'X', 'S'])
  })

  it('Ctrl+Enter and Cmd+Enter keydowns in the open note are default-prevented, and Shift+Enter and Enter are not', async () => {
    await clickAt(p, FREE)
    await p.keyboard.type('x')
    // The page's own keydown events, since the browser adds no line on its own and closing trims one anyway.
    const prevented = (init) => p.evaluate(([selector, options]) => {
      const event = new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...options })
      document.querySelector(selector).dispatchEvent(event)
      return event.defaultPrevented
    }, [TEXT_BOX, init])
    assert.equal(await prevented({ shiftKey: true }), false)
    assert.equal(await prevented({}), false)
    assert.equal(await boxOpen(p), true)
    assert.equal(await prevented({ metaKey: true }), true)
    assert.equal(await boxOpen(p), false, 'Cmd+Enter closed the note')
    await p.keyboard.press('Delete')
    await clickAt(p, FREE)
    await p.keyboard.type('y')
    assert.equal(await prevented({ ctrlKey: true }), true)
    assert.equal(await boxOpen(p), false, 'Ctrl+Enter closed the note')
    await p.keyboard.press('Delete')
    assert.deepEqual((await saved()).map((note) => note.text), ['Az', 'X', 'S'])
  })

  it('Meta+Enter closes the open note the same way', async () => {
    await clickAt(p, FREE)
    await p.keyboard.type('m')
    await p.keyboard.press('Meta+Enter')
    assert.equal(await boxOpen(p), false)
    assert.deepEqual(await textAnywhere.selectedTexts(p), ['m'])
    await p.keyboard.press('Delete')
  })

  it('Ctrl+Enter during a resize puts the size back like Escape, and the note stays open', async () => {
    await resizeUndoneBy('Control+Enter')
    await p.keyboard.press('Control+Enter')
    assert.equal(await boxOpen(p), false, 'a second Ctrl+Enter closes it')
    assert.equal((await savedNote('Az')).box, undefined)
    await p.keyboard.press('Escape')
  })

  it('Tab in an open note does nothing: the note stays open and nothing reaches the cells or the tool', async () => {
    const cells = await cellProps(p)
    await textAnywhere.reopen(p, await gridPoint(p, A_AT))
    await p.keyboard.press('Tab')
    assert.equal(await boxOpen(p), true)
    await p.keyboard.type('k')
    assert.equal(await p.locator(TEXT_BOX).textContent(), 'Azk', 'Tab typed nothing')
    await p.keyboard.press('Shift+Tab')
    assert.equal(await boxOpen(p), true)
    await p.keyboard.press('Escape')
    assert.deepEqual((await saved()).map((note) => note.text), ['Az' + 'k', 'X', 'S'])
    assert.equal(await cellProps(p), cells)
    assert.equal(await textAnywhere.tool(p), 'textanywhere')
  })

  it('raised no page error', () => {
    assert.deepEqual(errors, [])
  })
})
