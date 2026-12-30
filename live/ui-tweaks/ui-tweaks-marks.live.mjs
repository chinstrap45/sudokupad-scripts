/* global Framework, PuzzleTools, Element, Node, requestAnimationFrame */
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { UI_TWEAKS_DIALOG, UI_TWEAKS_STYLE } from '../scripts.mjs'
import { closeDialogWith, dialogButton, openScriptDialog, closeDialogsAFailedCaseOpens } from '../settings.mjs'
import { chromiumOnly, addScripts, openWith, reloadWith, IS_FIREFOX, useBrowser } from '../session.mjs'
import { installShapeBox } from '../shape-box.mjs'
import { answerTagManager, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { lateHides, startPuzzle } from '../page.mjs'
import { decode } from '../pixels.mjs'
import { settle } from '../settle.mjs'
import { draw } from '../pen.mjs'

const SCRIPT_FILE = 'ui-tweaks.user.js'
const DIALOG = UI_TWEAKS_DIALOG
const HALO = `${DIALOG} input[data-option="markHalo"]`
const STRENGTH = `${DIALOG} input[data-option="haloStrength"]`
const slideTo = (p, selector, label) => p.locator(selector).fill(String(parseInt(label) || 0))
// A drag in progress: the `input` event of each step with no `change`, which fires only when the drag is let go.
const dragTo = (p, selector, label) => p.locator(selector).evaluate((el, value) => { el.value = value; el.dispatchEvent(new Event('input', { bubbles: true })) }, String(parseInt(label) || 0))
const TUCK = `${DIALOG} input[data-option="tuckTotals"]`
const HALO_GROUP = '#ui-tweaks-halo-layer > .ui-tweaks-halo'
// The copies, in both layers, that kept SudokuPad's own white stroke: a copy made before the halo's rule took the text's stroke off.
const whiteStrokes = (p) => p.evaluate(() => [...document.querySelectorAll('#ui-tweaks-halo-layer text')]
  .map((copy) => /** @type {SVGElement} */ (copy).style.getPropertyValue('stroke')).filter((stroke) => /^rgba?\(255, 255, 255/.test(stroke)))
// How a halo group draws its copies, as the page computes it. Tspans are read too: a center mark is one text with a tspan per digit, and each tspan paints the digit.
const haloLook = (p, group = HALO_GROUP) => p.evaluate((sel) => {
  const el = document.querySelector(sel)
  if (!el) return null
  const style = window.getComputedStyle(el.querySelector('text'))
  const all = [...el.querySelectorAll('text, tspan')].map((part) => window.getComputedStyle(part))
  return {
    opacity: window.getComputedStyle(el).opacity,
    filter: window.getComputedStyle(el).filter,
    stroke: style.stroke,
    strokeWidth: style.strokeWidth,
    linejoin: style.strokeLinejoin,
    linecap: style.strokeLinecap,
    tspans: el.querySelectorAll('tspan').length,
    widths: [...new Set(all.map((s) => s.strokeWidth))],
    fills: [...new Set(all.map((s) => s.fill))],
    strokes: [...new Set(all.map((s) => s.stroke))]
  }
}, group)
const CELL_GROUPS = ['cell-givens', 'cell-values', 'cell-candidates', 'cell-pencilmarks']
// The width SudokuPad's Outlines on digits gives every text's stroke (--text-stroke-width); with it off the stroke has no width.
const OUTLINE_WIDTH = '2px'

const browser = useBrowser()

// A setter's text with a stroke of its own, as SudokuPad's f-puzzles import gives white text a black one; it comes after the first overlay's text, which `state` reads.
const SETTER_TEXT = 'W'
// One text in each board-text group, each beside a rect (docs/research/sudokupad-board-text-groups.md).
const BOARD = puzzleData({
  id: 'ui-tweaks-board-text',
  givens: [[4, 4, 5]],
  metadata: { title: 'board text' },
  cages: [{ cells: [[0, 0], [0, 1]], value: '12' }, { cells: [[2, 2], [2, 3], [3, 3]], value: '15' }],
  overlays: [{ center: [6, 6], width: 0.8, height: 0.8, rounded: true, backgroundColor: '#ffffff', borderColor: '#000000', borderThickness: 1, text: '7', fontSize: 16, color: '#000000' },
    { center: [1, 7], width: 0.25, height: 0.25, rounded: false, text: SETTER_TEXT, fontSize: 32, color: '#ffffff', textStroke: '#000' }],
  underlays: [{ center: [7, 2], width: 0.8, height: 0.8, backgroundColor: '#cccccc', borderColor: '#cccccc', borderThickness: 1, text: '9', fontSize: 16, color: '#000000' }]
})

// Runs `read(document, arg)` on the page and again on SudokuPad's screenshot (PuzzleTools.puzzleToSvg), which is read in an iframe of its own,
// so the page's rules do not reach it. `read` runs in the page: it uses nothing of this file's scope.
const onPageAndScreenshot = (p, read, arg) => p.evaluate(async ({ source, arg }) => {
  const readIn = (0, eval)(`(${source})`) // eslint-disable-line no-eval
  const svg = await PuzzleTools.puzzleToSvg({ width: 800, height: 800, trim: false, showselection: false })
  const frame = document.createElement('iframe')
  frame.style.cssText = 'position: fixed; left: 0; top: 0; width: 800px; height: 800px;'
  document.body.append(frame)
  await new Promise((resolve) => { frame.onload = resolve; frame.srcdoc = `<!DOCTYPE html><html><body style="margin: 0">${svg}</body></html>` })
  const screenshot = readIn(frame.contentDocument, arg)
  frame.remove()
  return { page: readIn(document, arg), screenshot }
}, { source: read.toString(), arg })

async function openBoard (board = BOARD) {
  const opened = await openWith(browser(), [])
  const { p } = opened
  await answerTagManager(p)
  await p.goto(`https://sudokupad.app/${await puzzleIdFor(p, board)}`, { waitUntil: 'load' })
  await startPuzzle(p)
  await addScripts(p, [SCRIPT_FILE])
  await p.evaluate(installShapeBox)
  await p.evaluate(() => Framework.setSetting('outlinesondigits', true))
  return opened
}

const enterAll = (p, entries) => p.evaluate((entries) => {
  const a = Framework.app
  for (const [row, col, type, digits] of entries) {
    a.deselect()
    a.select(a.grid.getCell(row, col))
    for (const arg of digits) a.act({ type, arg })
  }
  a.deselect()
}, entries)
const putMarks = (p, more = []) => enterAll(p, [[0, 2, 'candidates', '4'], [1, 1, 'pencilmarks', '5'], [3, 1, 'value', '6'], ...more])

const state = (p) => p.evaluate(([groups, setterText]) => {
  const read = (text) => {
    const style = window.getComputedStyle(text)
    const group = window.getComputedStyle(text.parentElement)
    return { filter: style.filter, groupFilter: group.filter, stroke: style.stroke, strokeWidth: style.strokeWidth }
  }
  const out = { cells: {}, filters: document.querySelectorAll('filter[id^="ui-tweaks-"], #ui-tweaks-mark-halo-defs').length, shapes: {} }
  for (const id of groups) {
    const text = document.querySelector(`#svgrenderer #${id} text`)
    out.cells[id] = text && read(text)
  }
  for (const id of ['cages', 'overlay', 'underlay']) {
    const text = document.querySelector(`#svgrenderer #${id} text`)
    out[id] = text && read(text)
    out.shapes[id] = [...document.querySelectorAll(`#svgrenderer #${id} > *:not(text), #svgrenderer #${id} :is(rect, path, line, polyline)`)].map((el) => window.getComputedStyle(el).filter)
  }
  const setter = [...document.querySelectorAll('#svgrenderer #overlay text')].find((text) => text.textContent === setterText)
  out.setter = setter && read(setter)
  const box = document.querySelector('#svgrenderer #cages rect')
  out.cageBoxFill = box && window.getComputedStyle(box).fill
  const layer = document.querySelector('#ui-tweaks-halo-layer')
  out.layer = layer && {
    under: layer.nextElementSibling.id,
    halo: [...layer.querySelectorAll('.ui-tweaks-halo text')].map((text) => text.textContent).sort(),
    top: [...layer.querySelectorAll('.ui-tweaks-halo-top text')].map((text) => text.textContent).sort()
  }
  const textsOf = (ids) => ids.flatMap((id) => [...document.querySelectorAll(`#svgrenderer #${id} text`)].map((text) => text.textContent)).sort()
  out.boardTexts = { halo: textsOf([...groups, 'cages', 'overlay', 'underlay']), top: textsOf(['cell-givens', 'cages', 'overlay', 'underlay']) }
  return out
}, [CELL_GROUPS, SETTER_TEXT])

const INK_MAX = 80
const midRowPixel = (image, x) => [0, 1, 2].map((channel) => image.data[(Math.floor(image.height / 2) * image.width + x) * 4 + channel])
function firstInk (image) {
  let ink = Math.floor(image.width / 8)
  while (ink < image.width - 1 && midRowPixel(image, ink).some((channel) => channel > INK_MAX)) ink++
  return ink
}
const outlineColor = (p) => p.evaluate(() => window.getComputedStyle(document.documentElement).getPropertyValue('--puzzle-outlines').match(/[\d.]+/g).slice(0, 3).map(Number))
function assertHaloLeftOf (image, ink, halo) {
  const outside = [2, 3, 4].map((back) => midRowPixel(image, ink - back))
  assert.ok(outside.some((pixel) => pixel.every((channel, i) => channel === halo[i])), `left of the ink at ${ink}: ${JSON.stringify(outside)}, outline ${halo}`)
}

async function choose (p, label, strength) {
  await openScriptDialog(p, 'UI Tweaks', DIALOG)
  await slideTo(p, HALO, label)
  if (strength) await slideTo(p, STRENGTH, strength)
  await closeDialogWith(p, 'Save', DIALOG)
}

describe('Halo size on a puzzle with cages, an overlay and an underlay, with no reload between choices', { concurrency: false }, () => {
  let context, p, errors, plain
  before(async () => {
    ;({ context, p, errors } = await openBoard())
    await putMarks(p)
    plain = await state(p)
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('Off by default: no filter element, and SudokuPad\'s Outlines on digits stroke on every text', async () => {
    assert.equal(plain.filters, 0)
    for (const id of CELL_GROUPS) {
      assert.equal(plain.cells[id].filter, 'none', id)
      assert.equal(plain.cells[id].groupFilter, 'none', id)
      assert.equal(plain.cells[id].strokeWidth, OUTLINE_WIDTH, id)
    }
    for (const id of ['cages', 'overlay', 'underlay']) {
      assert.ok(plain[id], `the puzzle has text in #${id}`)
      assert.equal(plain[id].strokeWidth, OUTLINE_WIDTH, id)
    }
  })

  it('the dialog has a Board text heading over Halo size at Off and Halo strength at 70%', async () => {
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    assert.equal(await p.locator(HALO).inputValue(), '0')
    assert.equal(await p.locator(STRENGTH).inputValue(), '70')
    assert.deepEqual(await p.locator(`${DIALOG} .ui-tweaks-section-title`).allTextContents(), ['Keys and buttons', 'Board text', 'Color pages'])
    const range = (selector) => p.locator(selector).evaluate((el) => ({ type: el.type, min: el.min, max: el.max, step: el.step }))
    assert.deepEqual(await range(HALO), { type: 'range', min: '0', max: '10', step: '1' })
    assert.deepEqual(await range(STRENGTH), { type: 'range', min: '20', max: '100', step: '5' })
    for (const size of [CENTER, CORNER]) assert.deepEqual(await range(size), { type: 'range', min: '100', max: '150', step: '5' })
    assert.deepEqual(await p.locator(`${DIALOG} output[data-readout]`).allTextContents(), ['Off', '70%', '100%', '100%', '100%', 'Off'])
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('after Save at 8 px every kind of board text carries the halo and no stroke, no filter exists, each copy is a round stroke at the size, a cage total keeps its white box and no cage line or overlay rect is filtered', async () => {
    await choose(p, '8 px')
    const now = await state(p)
    assert.equal(now.filters, 0)
    assert.equal(now.layer.under, 'cell-pencilmarks')
    const look = await haloLook(p)
    assert.equal(look.filter, 'none')
    assert.equal(look.opacity, '0.7')
    assert.equal(look.strokeWidth, '8px')
    assert.equal(look.linejoin, 'round')
    assert.equal(look.linecap, 'round')
    assert.match(look.stroke, /^(rgb|color)\(/)
    assert.ok(look.tspans > 0, 'the board has a center mark to check')
    assert.deepEqual(look.widths, ['8px'])
    assert.deepEqual(look.fills, [look.stroke])
    assert.deepEqual(look.strokes, [look.stroke])
    assert.deepEqual({ halo: now.layer.halo, top: now.layer.top }, now.boardTexts)
    for (const id of CELL_GROUPS) {
      assert.equal(now.cells[id].groupFilter, 'none', id)
      assert.equal(now.cells[id].stroke, 'none', id)
    }
    for (const id of ['cages', 'overlay', 'underlay']) {
      assert.equal(now[id].filter, 'none', `text in #${id}`)
      assert.equal(now[id].groupFilter, 'none', `#${id} itself is not filtered`)
      assert.equal(now[id].stroke, 'none', id)
      assert.deepEqual(now.shapes[id].filter((filter) => filter !== 'none'), [], `a shape in #${id} is filtered`)
    }
    assert.equal(now.cageBoxFill, plain.cageBoxFill)
  })

  it('the halo\'s layer is hidden from accessibility tools from the moment it is added, and the board\'s own texts are not (#2296)', async () => {
    await choose(p, 'Off')
    assert.equal(await p.locator('#ui-tweaks-halo-layer').count(), 0)
    const late = await lateHides(p, '#svgrenderer')
    await choose(p, '8 px')
    assert.equal(await p.locator('#ui-tweaks-halo-layer').getAttribute('aria-hidden'), 'true')
    assert.equal(await late(), 0)
    const own = await p.evaluate(() => [...document.querySelectorAll('#svgrenderer text')].filter((text) => !text.closest('#ui-tweaks-halo-layer')).map((text) => text.closest('[aria-hidden="true"]') !== null))
    assert.ok(own.length > 0)
    assert.ok(!own.includes(true), 'no text of the board is hidden')
  })

  it('a setter\'s own text stroke (a puzzle\'s textStroke) is the same after Save at 8 px', async () => {
    assert.equal(plain.setter.stroke, 'rgb(0, 0, 0)')
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    await slideTo(p, HALO, '8')
    await closeDialogWith(p, 'Save', DIALOG)
    const now = await state(p)
    assert.equal(now.setter.stroke, plain.setter.stroke)
    assert.equal(now.setter.strokeWidth, plain.setter.strokeWidth)
  })

  it('another size changes the stroke width, and a strength changes only the opacity of the halo group', async () => {
    await choose(p, '4 px')
    const at4 = await haloLook(p)
    assert.equal(at4.strokeWidth, '4px')
    assert.equal(at4.opacity, '0.7')
    await choose(p, '4 px', '100%')
    assert.deepEqual(await haloLook(p), { ...at4, opacity: '1' })
    assert.equal((await state(p)).filters, 0)
  })

  it('at Halo strength 100% the halo just outside a given\'s glyph over a colored cell is the outline color with no cell color in it', async () => {
    await p.evaluate(() => {
      const a = Framework.app
      a.deselect()
      a.select(a.grid.getCell(4, 4))
      a.act({ type: 'colour', arg: '4' })
      a.deselect()
    })
    await choose(p, '10 px', '100%')
    const clip = await p.evaluate(() => {
      const { x, y, width, height } = Framework.app.grid.getCell(4, 4).elem.getBoundingClientRect()
      return { x, y, width, height }
    })
    const image = decode(await p.screenshot({ clip, animations: 'disabled' }))
    const ink = firstInk(image)
    assert.ok(ink < image.width - 1, 'the row crosses the glyph')
    assertHaloLeftOf(image, ink, await outlineColor(p))
  })

  it('a corner mark beside a center mark keeps its own color where the center mark\'s halo reaches it',
    chromiumOnly('Firefox draws a stroked and an unstroked digit on different pixels, so the halo Off and on cannot be compared pixel by pixel'), async () => {
      await p.evaluate(() => {
        const a = Framework.app
        a.deselect()
        a.select(a.grid.getCell(5, 2))
        for (const arg of '123456789') a.act({ type: 'pencilmarks', arg })
        for (const arg of '12345') a.act({ type: 'candidates', arg })
        a.deselect()
      })
      const clip = await p.evaluate(() => {
        const { x, y, width, height } = Framework.app.grid.getCell(5, 2).elem.getBoundingClientRect()
        return { x, y, width, height }
      })
      const shot = async () => decode(await p.screenshot({ clip, animations: 'disabled' }))
      await choose(p, 'Off')
      const off = await shot()
      const ink = await p.evaluate(() => window.getComputedStyle(document.querySelector('#cell-pencilmarks text')).fill.match(/\d+/g).slice(0, 3).map(Number))
      const solid = []
      for (let i = 0; i < off.data.length; i += 4) if (ink.every((channel, c) => Math.abs(off.data[i + c] - channel) <= 8)) solid.push(i)
      assert.ok(solid.length > 20, `solid pixels of the corner marks: ${solid.length}`)
      await choose(p, '10 px', '100%')
      const on = await shot()
      const covered = solid.filter((i) => ink.some((channel, c) => Math.abs(on.data[i + c] - channel) > 40))
      assert.equal(covered.length, 0, `${covered.length} of ${solid.length} corner mark pixels lost their color`)
    })

  it('the halo\'s copies follow a new entry, an erased one and SudokuPad\'s Large digits', async () => {
    await choose(p, '8 px')
    const inStep = async (when) => {
      const now = await state(p)
      assert.deepEqual({ halo: now.layer.halo, top: now.layer.top }, now.boardTexts, when)
    }
    const act = (type, arg) => p.evaluate(([type, arg]) => {
      const a = Framework.app
      a.deselect()
      a.select(a.grid.getCell(7, 7))
      a.act({ type, arg })
      a.deselect()
    }, [type, arg])
    await act('value', '3')
    await inStep('after an entry')
    await act('clear')
    await inStep('after an erase')
    const sizes = () => p.evaluate(() => ['#cell-candidates text', '#ui-tweaks-halo-layer [data-count]'].map((selector) => window.getComputedStyle(document.querySelector(selector)).fontSize))
    for (const large of [true, false]) {
      await p.evaluate((value) => Framework.setSetting('largedigits', value), large)
      const [board, copy] = await sizes()
      assert.equal(copy, board, `center mark with Large digits ${large}`)
    }
  })

  it('no page error', () => { assert.deepEqual(errors, []) })
})

describe('Halo size over a pen line', { concurrency: false }, () => {
  it('beside a given a pen line through it shows the halo, and the given\'s ink shows over both', async () => {
    const { context, p, errors } = await openBoard()
    await choose(p, '10 px', '100%')
    const clip = await p.evaluate(() => {
      const { x, y, width, height } = Framework.app.grid.getCell(4, 4).elem.getBoundingClientRect()
      return { x, y, width, height }
    })
    const shot = async () => decode(await p.screenshot({ clip, animations: 'disabled' }))
    const before = await shot()
    const ink = firstInk(before)
    assert.ok(ink < before.width - 1, 'the row crosses the glyph')
    await p.evaluate(() => Framework.setSetting('toolpen', true))
    await draw(p, 4, { col: 5, dx: -110, dy: 0 })
    const after = await shot()
    const edge = after.width - 3
    const halo = await outlineColor(p)
    assert.ok(midRowPixel(after, edge).some((channel, i) => channel !== halo[i]), `the pen line runs along the row: ${midRowPixel(after, edge)}`)
    assertHaloLeftOf(after, ink, halo)
    assert.ok(midRowPixel(after, ink).every((channel) => channel <= INK_MAX), `the given's ink at ${ink}: ${midRowPixel(after, ink)}`)
    assert.deepEqual(errors, [])
    await context.close()
  })
})

// The overlay's color carries an alpha, which keeps SudokuPad from halving the shape's opacity.
const FOGGED = puzzleData({
  id: 'ui-tweaks-halo-fog',
  givens: [[0, 0, 5], [4, 4, 3]],
  foglight: [[4, 4], [4, 5]],
  cages: [{ cells: [[2, 2], [2, 3]], value: '15' }]
})
const COVERED = puzzleData({
  id: 'ui-tweaks-halo-covered',
  underlays: [[2.5, 'U'], [5.5, 'T']].map(([at, text]) => ({ center: [at, at], width: 0.5, height: 0.5, backgroundColor: '#cccccc', borderColor: '#cccccc', text, fontSize: 16, color: '#000000' })),
  overlays: [[2.5, '#ffffffff'], [5.5, '#ffffff40']].map(([at, backgroundColor]) => ({ center: [at, at], width: 0.9, height: 0.9, backgroundColor, borderColor: '#000000', borderThickness: 1 }))
})

// Underlay texts, all drawn before the overlays: C and D under a long bar turned 45 degrees, off its middle; N in the bar's box on the page but clear of its outline;
// WIDE under a square narrower than it, over its middle only; F clear of everything; S under a small square only once that is scaled up.
const letter = (center, text, more = {}) => ({ center, width: 0.5, height: 0.5, backgroundColor: '#cccccc', borderColor: '#cccccc', text, fontSize: 16, color: '#000000', ...more })
const cover = (center, more) => ({ center, width: 0.4, height: 0.4, backgroundColor: '#ffffffff', borderColor: '#000000', borderThickness: 1, ...more })
const TURNED = puzzleData({
  id: 'ui-tweaks-halo-turned',
  underlays: [letter([2.5, 2.5], 'C'), letter([5.5, 5.5], 'D', { angle: 30 }), letter([2.5, 5.5], 'N'), letter([8.5, 0.5], 'F'), letter([8.5, 4.5], 'WIDE'), letter([7.5, 7.5], 'S')],
  overlays: [cover([4, 4], { width: 6, height: 0.8, angle: 45 }), cover([8.5, 4.5]), cover([7, 7])]
})
// A text on an opaque shape of its own in every cell: each text has about as many later shapes as there are cells left.
const CROWDED = puzzleData({
  id: 'ui-tweaks-halo-crowded',
  overlays: Array.from({ length: 81 }, (_, i) => cover([Math.floor(i / 9) + 0.5, i % 9 + 0.5], { width: 0.8, height: 0.8, text: String(i), fontSize: 16, color: '#000000' }))
})

const copied = (p) => p.evaluate(() => [...document.querySelectorAll('#ui-tweaks-halo-layer text')].map((text) => text.textContent))

describe('Halo size on puzzles that hide text', { concurrency: false }, () => {
  it('a fogged given and cage total look the same at 8 px as with the halo Off', async () => {
    const { context, p, errors } = await openBoard(FOGGED)
    const shots = async () => {
      const out = []
      for (const [row, col] of [[0, 0], [2, 2]]) {
        const clip = await p.evaluate(([r, c]) => {
          const { x, y, width, height } = Framework.app.grid.getCell(r, c).elem.getBoundingClientRect()
          return { x, y, width, height }
        }, [row, col])
        out.push(decode(await p.screenshot({ clip, animations: 'disabled' })))
      }
      return out
    }
    const off = await shots()
    await choose(p, '8 px')
    const on = await shots()
    assert.ok((await copied(p)).includes('3'), 'the lit given is copied')
    for (const [i, name] of ['the given', 'the cage total'].entries()) {
      const differing = on[i].data.filter((value, at) => Math.abs(value - off[i].data[at]) > 40).length
      assert.equal(differing, 0, `${name} shows through the fog`)
    }
    assert.deepEqual(errors, [])
    await context.close()
  })

  it('an underlay\'s text under an opaque overlay gets no copy, and one under a see-through overlay does', async () => {
    const { context, p, errors } = await openBoard(COVERED)
    assert.deepEqual(await p.locator('#svgrenderer #underlay text').allTextContents(), ['U', 'T'])
    await choose(p, '8 px')
    // One in the halo and one drawn again over it.
    assert.deepEqual(await copied(p), ['T', 'T'])
    assert.deepEqual(errors, [])
    await context.close()
  })

  it('a shape hides a text by its middle, a turned one the texts under its outline and not those its box alone holds, and a shape scaled over a text hides it', async () => {
    const { context, p, errors } = await openBoard(TURNED)
    await choose(p, '8 px')
    const haloed = async () => [...new Set(await copied(p))].sort()
    assert.deepEqual(await haloed(), ['F', 'N', 'S'])
    await p.evaluate(() => {
      const shapes = [...document.querySelectorAll('#svgrenderer #overlay :is(rect, path)')]
      const square = /** @type {SVGGraphicsElement} */ (shapes[shapes.length - 1])
      const { x, y, width, height } = square.getBBox()
      const [cx, cy] = [x + width / 2, y + height / 2]
      square.setAttribute('transform', `translate(${cx} ${cy}) scale(5) translate(${-cx} ${-cy})`)
    })
    assert.deepEqual(await settle(haloed, ['F', 'N']), ['F', 'N'])
    assert.deepEqual(errors, [])
    await context.close()
  })

  it('on a board full of texts and opaque shapes, a text\'s middle is held against the outlines at that spot only (#2093)', async () => {
    const { context, p, errors } = await openBoard(CROWDED)
    const checks = await p.evaluateHandle(() => {
      const count = { made: 0 }
      const own = window.SVGGeometryElement.prototype.isPointInFill
      window.SVGGeometryElement.prototype.isPointInFill = function (...args) { count.made++; return own.apply(this, args) }
      return count
    })
    await choose(p, '8 px')
    assert.equal(new Set(await copied(p)).size, 81, 'a text over an earlier shape keeps its halo')
    const { made } = await checks.jsonValue()
    assert.ok(made <= 81, `${made} outline checks for 81 texts and 81 shapes`)
    assert.deepEqual(errors, [])
    await context.close()
  })

  // The layer lies under #cell-pencilmarks and the givens under the layer.
  for (const [what, id] of [['givens', 'cell-givens'], ['corner marks', 'cell-pencilmarks']]) {
    it(`a board with no layer of ${what} turns the digit halo off and keeps SudokuPad's outline`, async () => {
      const { context, p } = await openBoard()
      // An entered digit's group keeps its id in both rows, so a halo rule left on would reach it.
      await act(p, 0, 2, 'value', '4')
      await p.evaluate((from) => { document.querySelector(`#svgrenderer #${from}`).id = 'renamed' }, id)
      const stroke = () => p.evaluate(() => window.getComputedStyle(document.querySelector('#svgrenderer #cell-values text')).stroke)
      const outline = await stroke()
      await choose(p, '8 px')
      assert.equal(await stroke(), outline)
      assert.equal(await p.locator('#ui-tweaks-halo-layer').count(), 0)
      assert.equal(await p.evaluate(() => window.getComputedStyle(document.querySelector('#svgrenderer .cell-given')).strokeWidth), OUTLINE_WIDTH)
      assert.match(await p.locator('[data-script="ui-tweaks"]').textContent(), /digit halo/)
      await context.close()
    })
  }
})

const act = (p, row, col, type, arg) => p.evaluate(([r, c, t, a]) => {
  const app = Framework.app
  app.deselect()
  app.select(app.grid.getCell(r, c))
  app.act({ type: t, arg: a })
  app.deselect()
}, [row, col, type, arg])
const COPIED = '#ui-tweaks-halo-layer .ui-tweaks-halo text'

describe('Halo upkeep after an entry', { concurrency: false }, () => {
  const mark = (p) => p.evaluate(() => {
    const out = []
    for (const group of ['cell-values', 'cell-candidates']) {
      for (const copy of document.querySelectorAll(`#ui-tweaks-halo-layer .ui-tweaks-halo > .${group} text`)) { copy.setAttribute('data-kept', 'yes'); out.push(`${group}:${copy.textContent}`) }
    }
    return out.sort()
  })
  const fresh = (p, group) => p.evaluate((id) => [...document.querySelectorAll(`#ui-tweaks-halo-layer .ui-tweaks-halo > .${id} text`)].map((copy) => `${copy.textContent}:${copy.getAttribute('data-kept') ?? 'new'}`), group)

  const order = (p) => p.evaluate(() => {
    const shown = new Set([...document.querySelectorAll('#ui-tweaks-halo-layer .ui-tweaks-halo > .cell-values text')].map((t) => t.textContent))
    return [[...document.querySelectorAll('#cell-values text')].map((t) => t.textContent).filter((t) => shown.has(t)), [...document.querySelectorAll('#ui-tweaks-halo-layer .ui-tweaks-halo > .cell-values text')].map((t) => t.textContent)]
  })

  it('an entry in one cell adds its own copy and leaves the others in its group the same nodes', async () => {
    const { context, p, errors } = await openBoard()
    await choose(p, '8 px')
    await act(p, 3, 1, 'value', '6')
    await act(p, 1, 1, 'value', '5')
    await act(p, 0, 3, 'candidates', '7')
    assert.deepEqual(await mark(p), ['cell-candidates:7', 'cell-values:5', 'cell-values:6'])
    await act(p, 0, 2, 'value', '4')
    assert.deepEqual((await fresh(p, 'cell-values')).sort(), ['4:new', '5:yes', '6:yes'])
    assert.deepEqual(await fresh(p, 'cell-candidates'), ['7:yes'])
    // The copies stay in the texts' order, whichever cell was entered last.
    const [board, copies] = await order(p)
    assert.deepEqual(copies, board)
    await act(p, 0, 2, 'clear', 'normal')
    assert.deepEqual((await fresh(p, 'cell-values')).sort(), ['5:yes', '6:yes'])
    assert.deepEqual(errors, [])
    await context.close()
  })

  it('a text that stays in the page but is hidden loses its copy, and gets one when shown again', async () => {
    const { context, p, errors } = await openBoard()
    await choose(p, '8 px')
    await act(p, 1, 1, 'value', '5')
    await act(p, 3, 1, 'value', '6')
    await mark(p)
    await p.evaluate(() => { document.querySelector('#cell-values text').setAttribute('style', 'display: none') })
    assert.equal((await fresh(p, 'cell-values')).length, 1)
    await p.evaluate(() => { document.querySelector('#cell-values text').removeAttribute('style') })
    assert.equal((await fresh(p, 'cell-values')).length, 2)
    const [board, copies] = await order(p)
    assert.deepEqual(copies, board)
    assert.deepEqual(errors, [])
    await context.close()
  })

  it('a style sheet added in the same moment as an entry still restyles the copies', async () => {
    const { context, p, errors } = await openBoard()
    await choose(p, '8 px')
    await act(p, 1, 1, 'value', '5')
    await p.evaluate(() => {
      const a = Framework.app
      a.select(a.grid.getCell(3, 1))
      a.act({ type: 'value', arg: '6' })
      const style = document.createElement('style')
      style.textContent = '#cell-values text, #cell-givens text { font-size: 40px !important; }'
      document.head.append(style)
    })
    await p.waitForTimeout(200)
    const sizes = await p.evaluate(() => [...document.querySelectorAll('#ui-tweaks-halo-layer .ui-tweaks-halo > .cell-values text')].map((t) => window.getComputedStyle(t).fontSize))
    assert.deepEqual(sizes, ['40px', '40px'])
    // A rule scoped to a group does not reach a copy by its class, under the layer or over it.
    const givens = await p.evaluate(() => ['.ui-tweaks-halo', '.ui-tweaks-halo-top'].map((layer) => window.getComputedStyle(document.querySelector(`#ui-tweaks-halo-layer > ${layer} > .cell-givens text`)).fontSize))
    assert.deepEqual(givens, ['40px', '40px'])
    assert.deepEqual(errors, [])
    await context.close()
  })

  it('a picture of the board leaves the copies the same nodes, and a style or root style that stays and restyles the texts makes them again', async () => {
    const { context, p, errors } = await openBoard()
    await choose(p, '8 px')
    const kept = async (change) => {
      await p.evaluate((selector) => document.querySelectorAll(selector).forEach((copy) => copy.setAttribute('data-kept', '')), COPIED)
      await change()
      // A frame later the halo's observers have run.
      await p.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined))))
      return p.locator(`${COPIED}[data-kept]`).count()
    }
    const size = () => p.locator(COPIED).first().evaluate((copy) => window.getComputedStyle(copy).fontSize)
    const all = await p.locator(COPIED).count()
    assert.ok(all > 0)
    assert.equal(await kept(() => p.evaluate(async () => { await PuzzleTools.puzzleToSvg({ width: 100, height: 100 }) })), all)
    assert.equal(await kept(() => p.evaluate(() => { document.querySelector('#svgrenderer').setAttribute('style', 'letter-spacing: 1px') })), 0)
    assert.equal(await kept(() => p.evaluate(() => {
      const style = document.createElement('style')
      style.id = 'stays'
      style.textContent = '#svgrenderer text { font-size: 40px !important; }'
      document.querySelector('#svgrenderer defs').prepend(style)
    })), 0)
    assert.equal(await size(), '40px')
    assert.equal(await kept(() => p.evaluate(() => document.querySelector('#stays').remove())), 0)
    assert.notEqual(await size(), '40px')
    assert.deepEqual(errors, [])
    await context.close()
  })

  // A full listing of a group, or a check of every saved copy, grows with the marks already there; the two counts show either.
  it('one entry lists and checks no more texts on a board of many entries than on an empty one', async () => {
    const { context, p, errors } = await openBoard()
    await choose(p, '8 px')
    // The halo's observer runs before the next paint, so a frame later the entry's redraw is done.
    const work = (row, col, arg) => p.evaluate(async ([r, c, a]) => {
      let listed = 0
      let checked = 0
      const list = Element.prototype.querySelectorAll
      const contains = Node.prototype.contains
      try {
        Element.prototype.querySelectorAll = function (...args) { const found = list.apply(this, args); listed += found.length; return found }
        Node.prototype.contains = function (...args) { checked++; return contains.apply(this, args) }
        const app = Framework.app
        app.deselect()
        app.select(app.grid.getCell(r, c))
        app.act({ type: 'value', arg: a })
        app.deselect()
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      } finally {
        Element.prototype.querySelectorAll = list
        Node.prototype.contains = contains
      }
      return { listed, checked }
    }, [row, col, arg])
    await work(0, 0, '1')
    const empty = await work(0, 2, '3')
    for (let i = 1; i < 9; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2) await act(p, i, j, 'value', String(1 + ((i + j) % 9)))
    assert.ok((await fresh(p, 'cell-values')).length >= 30)
    const full = await work(0, 3, '2')
    assert.ok(full.listed <= empty.listed && full.checked <= empty.checked, `${JSON.stringify(full)} against ${JSON.stringify(empty)} on the empty board`)
    assert.deepEqual(errors, [])
    await context.close()
  })
})

// Texts the redraw must not mix up: a text over an opaque shape of its own group, and one turned.
const KEPT = puzzleData({
  id: 'ui-tweaks-halo-kept',
  givens: [[4, 4, 5], [8, 8, 9]],
  cages: [{ cells: [[0, 0], [0, 1]], value: '12' }],
  underlays: [letter([5.5, 5.5], 'U')],
  overlays: [cover([5.5, 5.5]), letter([6.5, 6.5], 'O', { angle: 30 })]
})
describe('Halo copies that did not change (#2099)', { concurrency: false }, () => {
  // Four center and four corner marks in every empty cell, many in conflict, with a check that shows it.
  let opened
  beforeEach(async () => {
    opened = await openBoard(KEPT)
    await opened.p.evaluate(() => {
      Framework.setSetting('checkpencilmarks', true)
      const a = Framework.app
      for (const [i, cell] of a.puzzle.cells.entries()) {
        if (cell.given) continue
        a.deselect()
        a.select(cell)
        for (let k = 0; k < 4; k++) for (const type of ['candidates', 'pencilmarks']) a.act({ type, arg: String(1 + (i + k) % 9) })
      }
      a.deselect()
    })
    await choose(opened.p, '8 px')
  })
  afterEach(async () => {
    await opened.context.close()
    assert.deepEqual(opened.errors, [])
  })
  // Runs `change` and gives the texts of the copies the page then has that it did not have before.
  const madeBy = async (p, change) => {
    await p.evaluate((selector) => document.querySelectorAll(selector).forEach((copy) => copy.setAttribute('data-kept', '')), COPIED)
    await change()
    await redrawn(p)
    return p.locator(`${COPIED}:not([data-kept])`).allTextContents()
  }
  // The halo's observers run before the next paint.
  const redrawn = (p) => p.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)))))
  // The style element, which `takeOut` takes from the page again.
  const addStyle = async (p, content) => {
    const style = await p.addStyleTag({ content })
    await redrawn(p)
    return style
  }
  const takeOut = async (p, style) => {
    await style.evaluate((el) => el.remove())
    await redrawn(p)
  }
  // Each copy held against its own text as the page computes it now: the paint written on it, its shape styles, its class but for SudokuPad's `conflict` (#2151), and its group's opacity. `hidden` is a text under a shape.
  const wrong = (p, hidden = 'U') => p.evaluate((hidden) => {
    const PAINT = ['display', 'visibility', 'opacity', 'fill', 'fill-opacity', 'stroke', 'stroke-width']
    const SHAPE = ['font-family', 'font-size', 'font-weight', 'letter-spacing', 'text-transform', 'text-anchor', 'transform', 'transform-origin']
    const parts = (element) => [element, ...element.querySelectorAll('*')]
    const out = []
    for (const group of document.querySelectorAll('#ui-tweaks-halo-layer > g > g')) {
      const source = document.getElementById(group.getAttribute('class'))
      if (window.getComputedStyle(group).opacity !== window.getComputedStyle(source).opacity) out.push(`${source.id}: opacity`)
      const texts = [...source.querySelectorAll('text')].filter((text) => text.getClientRects().length > 0 && text.textContent !== hidden)
      const copies = [...group.children]
      if (copies.map((copy) => copy.textContent).join() !== texts.map((text) => text.textContent).join()) out.push(`${source.id}: ${copies.length} copies of ${texts.length} texts`)
      else {
        texts.forEach((text, i) => parts(text).forEach((part, at) => {
          const copy = parts(copies[i])[at]
          const [wanted, own] = [window.getComputedStyle(part), window.getComputedStyle(copy)]
          for (const name of PAINT) if (/** @type {SVGElement} */ (copy).style.getPropertyValue(name) !== wanted.getPropertyValue(name)) out.push(`${source.id} ${text.textContent}: ${name}`)
          for (const name of SHAPE) if (own.getPropertyValue(name) !== wanted.getPropertyValue(name)) out.push(`${source.id} ${text.textContent}: ${name}`)
          if ([...copy.classList].join() !== [...part.classList].filter((name) => name !== 'conflict').join()) out.push(`${source.id} ${text.textContent}: class`)
        }))
      }
    }
    return [...new Set(out)].slice(0, 8)
  }, hidden)

  it('a mark, a color and an undo on a full board make copies of the changed marks alone, and the copies of conflicting marks have the style of the class conflict', async () => {
    const { p } = opened
    await addStyle(p, '#svgrenderer .conflict { font-weight: bold; }')
    assert.ok(await p.locator(COPIED).count() > 300)
    assert.ok(await p.locator('#cell-candidates .conflict, #cell-pencilmarks .conflict').count() > 20)
    assert.deepEqual(await wrong(p), [])
    // The cell held 6 to 9.
    assert.deepEqual(await madeBy(p, () => act(p, 0, 5, 'candidates', '1')), ['16789'])
    assert.deepEqual(await wrong(p), [])
    assert.deepEqual(await madeBy(p, () => act(p, 0, 6, 'colour', '4')), [])
    assert.deepEqual(await wrong(p), [])
    // Undo also takes back selections, which change no mark.
    const undone = await madeBy(p, () => p.evaluate(() => {
      const a = Framework.app
      for (let i = 0; i < 9 && a.grid.getCell(0, 5).candidates.length === 5; i++) a.act({ type: 'undo' })
    }))
    assert.deepEqual(undone, ['6789'])
    assert.deepEqual(await wrong(p), [])
    // A digit takes its cell's marks and the conflicts it ends or makes along its row, column and box.
    const made = await madeBy(p, () => act(p, 0, 5, 'value', '3'))
    assert.ok(made.length > 0 && made.length < 40, `${made.length} new copies`)
    assert.deepEqual(await wrong(p), [])
  })

  it('a page change that restyles no text keeps every copy, and an entry made with it still gets its own', async () => {
    const { p } = opened
    let style
    for (const [what, change] of Object.entries({
      'a class on the body': () => p.evaluate(() => { document.body.classList.toggle('a-test') }),
      'a class on the root': () => p.evaluate(() => { document.documentElement.classList.toggle('a-test') }),
      'a style sheet': async () => { style = await addStyle(p, '.nothing { color: red; }') },
      'its removal': () => takeOut(p, style),
      'an attribute of the board': () => p.evaluate(() => { document.querySelector('#svgrenderer').setAttribute('data-test', '1') })
    })) assert.deepEqual(await madeBy(p, change), [], what)
    const made = await madeBy(p, () => p.evaluate(() => {
      const a = Framework.app
      document.body.classList.toggle('a-test')
      a.select(a.grid.getCell(0, 5))
      a.act({ type: 'candidates', arg: '1' })
    }))
    assert.deepEqual(made, ['16789'])
    assert.deepEqual(await wrong(p), [])
  })

  // One rule at a time. A rule on the group's id does not reach a copy, so the copy shows it only once made again. The last four uncover the text U.
  for (const [what, css, hidden] of [
    ['one corner mark\'s size', '#cell-pencilmarks .cell-pencilmark[data-val="6"] { font-size: 30px !important; }'],
    ['one digit of the center marks', '#svgrenderer .cell-candidate tspan[data-val="3"] { opacity: 0.5; }'],
    ['the conflicting marks alone', '#cell-pencilmarks .conflict { letter-spacing: 2px; }'],
    ['the givens\' color, by a variable', ':root body { --puzzle-given: #0000cc; }'],
    ['whether a group is shown', '#cell-givens { display: none; }'],
    ['whether one kind of mark is shown', '.cell-pencilmark[data-val="6"] { display: none; }'],
    ['a group\'s opacity', '#svgrenderer #cell-candidates { opacity: 0.3; }'],
    ['a covering shape\'s fill', '#svgrenderer #overlay rect { fill: none !important; }', ''],
    ['whether a covering shape is shown', '#overlay rect { display: none; }', ''],
    ['a covering shape\'s place', '#overlay rect { x: 0px; }', ''],
    ['a covering shape\'s transform', '#overlay rect { transform: translate(-300px, 0px); }', '']
  ]) {
    it(`a style sheet that changes ${what} makes the copies again, and so does its removal`, async () => {
      const { p } = opened
      const plain = await p.locator('#ui-tweaks-halo-layer').innerHTML()
      const style = await addStyle(p, css)
      assert.notEqual(await p.locator('#ui-tweaks-halo-layer').innerHTML(), plain)
      assert.deepEqual(await wrong(p, hidden), [])
      await takeOut(p, style)
      assert.equal(await p.locator('#ui-tweaks-halo-layer').innerHTML(), plain)
      assert.deepEqual(await wrong(p), [])
    })
  }

  it('a rule that does not reach the copies, taking a size over from one that did, reaches every copy', async () => {
    const { p } = opened
    const reaching = await addStyle(p, '.cell-pencilmark { font-size: 30px !important; }')
    await addStyle(p, '#cell-pencilmarks .cell-pencilmark { font-size: 30px !important; }')
    assert.deepEqual(await wrong(p), [])
    await takeOut(p, reaching)
    assert.deepEqual(await wrong(p), [])
  })

  // The halo watches no element between the body and the board, so the next mark SudokuPad writes is what shows it.
  it('a class on the board\'s parent that restyles the marks reaches every copy when a mark is next written, changed or not', async () => {
    const { p } = opened
    await addStyle(p, '.a-test #cell-pencilmarks text, .a-test #cell-candidates text { font-size: 30px !important; }')
    await p.evaluate(() => { document.querySelector('#board').classList.add('a-test') })
    await redrawn(p)
    await p.evaluate(() => { const mark = document.querySelector('#cell-pencilmarks text'); mark.setAttribute('class', mark.getAttribute('class')) })
    await redrawn(p)
    assert.deepEqual((await wrong(p)).filter((line) => line.startsWith('cell-pencilmarks')), [])
    await act(p, 0, 5, 'candidates', '1')
    await redrawn(p)
    assert.deepEqual(await wrong(p), [])
  })

  it('marks of one class that differ by their own style, their count or their group keep looks of their own', async () => {
    const { p } = opened
    await p.evaluate(() => {
      document.querySelectorAll('#cell-pencilmarks text').forEach((mark, i) => { if (i % 3 === 0) mark.setAttribute('style', 'font-size: 25px; opacity: 0.5') })
      const a = Framework.app
      a.select(a.grid.getCell(0, 5))
      for (const arg of ['1', '2', '3']) a.act({ type: 'candidates', arg })
    })
    await redrawn(p)
    assert.deepEqual(await wrong(p), [])
    // Made all at once, not one by one. A digit of a center mark takes its color from the mark it is in, which now has 7.
    await addStyle(p, '#svgrenderer .cell-candidate[data-count="7"] { fill: #0000cc; }')
    assert.deepEqual(await wrong(p), [])
  })

  it('a redraw of the whole board reads the styles of each kind of mark once, however many marks there are', async () => {
    const { p } = opened
    await p.evaluate(() => { const a = Framework.app; a.select(a.puzzle.cells); for (let i = 0; i < 2; i++) a.act({ type: 'clear', arg: 'normal' }); a.deselect() })
    assert.equal(await p.locator('#cell-candidates text, #cell-pencilmarks text').count(), 0)
    const reads = (spacing) => p.evaluate(async (spacing) => {
      let made = 0
      const own = window.getComputedStyle
      window.getComputedStyle = (...args) => { made++; return own.apply(window, args) }
      try {
        /** @type {SVGElement} */ (document.querySelector('#svgrenderer')).style.letterSpacing = spacing
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      } finally { window.getComputedStyle = own }
      return made
    }, spacing)
    const mark = (rows) => p.evaluate((rows) => {
      const a = Framework.app
      a.deselect()
      a.select(a.puzzle.cells.filter((cell) => !cell.given && rows.includes(cell.row)))
      for (const arg of ['1', '2']) for (const type of ['candidates', 'pencilmarks']) a.act({ type, arg })
      a.deselect()
    }, rows)
    await mark([0])
    const few = await reads('1px')
    await mark([1, 2, 3, 5, 6, 7])
    assert.equal(await p.locator('#cell-candidates text').count(), 63)
    assert.equal(await reads('2px'), few)
    assert.deepEqual(await wrong(p), [])
  })

  it('a text moved under a shape of its own group loses its copy, though its markup is the same', async () => {
    const { p } = opened
    const over = () => p.locator('#ui-tweaks-halo-layer .ui-tweaks-halo > .overlay text').allTextContents()
    assert.deepEqual(await over(), ['O'])
    await p.evaluate(() => {
      const [text, shape] = [[...document.querySelectorAll('#overlay text')].find((text) => text.textContent === 'O'), document.querySelector('#overlay rect')]
      for (const name of ['x', 'y']) shape.setAttribute(name, String(Number(text.getAttribute(name)) - 20))
      for (const name of ['width', 'height']) shape.setAttribute(name, '40')
    })
    await redrawn(p)
    assert.deepEqual(await over(), ['O'])
    await p.evaluate(() => { document.querySelector('#overlay').prepend([...document.querySelectorAll('#overlay text')].find((text) => text.textContent === 'O')) })
    await redrawn(p)
    assert.deepEqual(await over(), [])
  })

  // SudokuPad's emoji feature puts a picture in the place of every text of the board that is an emoji, the copies too.
  it('a copy that SudokuPad replaced with a picture leaves no picture in the halo', async () => {
    const { p } = opened
    await p.evaluate(() => {
      for (const text of [...document.querySelectorAll('#svgrenderer text')].filter((text) => text.textContent === 'O')) {
        text.insertAdjacentHTML('afterend', '<image class="twemoji"/>')
        text.remove()
      }
    })
    await redrawn(p)
    assert.equal(await p.locator('#overlay image').count(), 1)
    assert.equal(await p.locator('#ui-tweaks-halo-layer image').count(), 0)
    assert.deepEqual(await wrong(p), [])
  })
})

const DIGIT = `${DIALOG} input[data-option="digitSize"]`
const CENTER = `${DIALOG} input[data-option="centerMarkSize"]`
const CORNER = `${DIALOG} input[data-option="cornerMarkSize"]`
// SudokuPad's own sizes in px at a 16px root: 1.2rem and 1.3rem for center marks, 1.1rem and 1.3rem for corner marks.
const BASE_PX = { candidate: { plain: 19.2, large: 20.8 }, pencilmark: { plain: 17.6, large: 20.8 } }

const putSizedMarks = (p) => p.evaluate(() => {
  const a = Framework.app
  const cells = []
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (!a.grid.getCell(r, c).given) cells.push(a.grid.getCell(r, c))
  const center = ['1', '12345', '123456', '1234567', '12345678', '123456789']
  center.forEach((digits, i) => {
    a.deselect()
    a.select(cells[i])
    for (const arg of digits) a.act({ type: 'candidates', arg })
  })
  a.deselect()
  a.select(cells[center.length])
  for (const arg of '12345678') a.act({ type: 'pencilmarks', arg })
  a.deselect()
  return cells.slice(0, center.length + 1).map((cell) => cell.elem.getBoundingClientRect().width)
})

// A 9x9 holds no tenth digit, so the 10-digit mark is the 9-digit mark's element cloned with data-count 10.
const sizes = (p) => p.evaluate(() => {
  document.querySelectorAll('#cell-candidates text.ten').forEach((t) => t.remove())
  const nine = /** @type {SVGTextElement} */ (document.querySelector('#cell-candidates text[data-count="9"]'))
  const ten = /** @type {SVGTextElement} */ (nine.cloneNode(true))
  ten.setAttribute('data-count', '10')
  ten.classList.add('ten')
  ten.textContent = '0123456789'
  nine.parentNode.appendChild(ten)
  const box = (t) => ({ font: parseFloat(window.getComputedStyle(t).fontSize), width: t.getComputedTextLength() * t.getScreenCTM().a })
  const cell = Framework.app.grid.getCell(0, 0).elem.getBoundingClientRect().width
  const out = { cell, center: {}, corner: box(document.querySelector('#cell-pencilmarks text')) }
  for (const t of document.querySelectorAll('#cell-candidates text')) out.center[t.getAttribute('data-count')] = box(t)
  return out
})

async function chooseSizes (p, center, corner) {
  await openScriptDialog(p, 'UI Tweaks', DIALOG)
  await slideTo(p, CENTER, `${center}%`)
  await slideTo(p, CORNER, `${corner}%`)
  await closeDialogWith(p, 'Save', DIALOG)
}

describe('Center mark size and Corner mark size on the recording, with no reload between choices', { concurrency: false }, () => {
  let context, p, errors, cellWidth
  before(async () => {
    ;({ context, p, errors } = await openWith(browser(), [SCRIPT_FILE]))
    await p.evaluate(installShapeBox)
    await putSizedMarks(p)
    cellWidth = (await sizes(p)).cell
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  for (const large of [false, true]) {
    it(`${large ? 'with' : 'without'} Large digits, after Save each step scales the 1-digit center mark and the corner mark, and a 5, 6, 9 or 10 digit center mark stays inside its cell`, async () => {
      await p.evaluate((value) => Framework.setSetting('largedigits', value), large)
      const key = large ? 'large' : 'plain'
      await chooseSizes(p, 100, 100)
      const plain = await sizes(p)
      assert.ok(Math.abs(plain.center[1].font - BASE_PX.candidate[key]) < 0.05, `1-digit mark at 100%: ${plain.center[1].font}`)
      assert.ok(Math.abs(plain.corner.font - BASE_PX.pencilmark[key]) < 0.05, `corner mark at 100%: ${plain.corner.font}`)
      for (const step of [110, 120, 130]) {
        await chooseSizes(p, step, step)
        const now = await sizes(p)
        assert.ok(Math.abs(now.center[1].font - plain.center[1].font * step / 100) < 0.05, `1 digit at ${step}%: ${now.center[1].font}`)
        assert.ok(Math.abs(now.corner.font - plain.corner.font * step / 100) < 0.05, `corner mark at ${step}%: ${now.corner.font}`)
        for (const count of [5, 6, 9, 10]) {
          assert.ok(now.center[count].font >= plain.center[count].font - 0.05, `${count} digits at ${step}% is not smaller`)
          assert.ok(now.center[count].font <= plain.center[count].font * step / 100 + 0.05, `${count} digits at ${step}% is no larger than the step`)
          assert.ok(now.center[count].width <= cellWidth + 0.5, `${count} digits at ${step}%: ${now.center[count].width} in a cell of ${cellWidth}`)
        }
      }
    })
  }

  it('no page error', () => { assert.deepEqual(errors, []) })
})

// Headless Chromium rounds each digit to a whole pixel by default. A real Chrome on Windows does not, and sets a 7 to 9 digit mark wider.
describe('Center mark size where Chromium does not round digit widths', { concurrency: false, ...chromiumOnly('--font-render-hinting is a Chromium switch') }, () => {
  const unhinted = useBrowser({ args: ['--font-render-hinting=none'] })
  let context, p, errors
  before(async () => {
    ;({ context, p, errors } = await openWith(unhinted(), [SCRIPT_FILE]))
    await p.evaluate(installShapeBox)
    await putSizedMarks(p)
  })
  after(async () => { await context?.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('at the largest step, every 6 to 10 digit center mark is no wider than its cell, with and without Large digits', async () => {
    await chooseSizes(p, 150, 100)
    for (const large of [false, true]) {
      await p.evaluate((value) => Framework.setSetting('largedigits', value), large)
      const { cell, center } = await sizes(p)
      for (const count of [6, 7, 8, 9, 10]) {
        assert.ok(center[count].width <= cell + 0.1, `${count} digits, Large digits ${large}: ${center[count].width} in a cell of ${cell}`)
      }
    }
  })

  it('no page error', () => { assert.deepEqual(errors, []) })
})

const SAMPLE = `${DIALOG} #ui-tweaks-sample`
const SAMPLE_HALO = `${SAMPLE} > .ui-tweaks-halo`

// The digits of the sample's cells, on the board. The corner marks of a cell of their own come first, then those beside the cage total.
const SAMPLE_CORNERS = '123'
const putSampleMarks = (p) => enterAll(p, [
  [0, 2, 'candidates', '123456789'], [1, 2, 'candidates', '4567'], [1, 1, 'pencilmarks', SAMPLE_CORNERS], [0, 0, 'pencilmarks', '12'], [3, 1, 'value', '7']
])

const KINDS = [
  ['given', '#svgrenderer #cell-givens text', '.sample-given'],
  ['value', '#svgrenderer #cell-values text', '.sample-value'],
  ['center mark, 9 digits', '#svgrenderer #cell-candidates text[data-count="9"]', '.sample-candidate[data-count="9"]'],
  ['center mark, 4 digits', '#svgrenderer #cell-candidates text[data-count="4"]', '.sample-candidate[data-count="4"]'],
  ['corner mark', '#svgrenderer #cell-pencilmarks text', '.sample-pencilmark'],
  ['cage total', '#svgrenderer #cages text', '.sample-label']
]
const looks = (p) => p.evaluate(([kinds, sampleSel]) => {
  const read = (text, copies) => {
    const style = window.getComputedStyle(text)
    const place = (el) => JSON.stringify([el.textContent, window.getComputedStyle(el).fontSize, ...['x', 'y', 'width', 'height'].map((side) => Math.round(/** @type {any} */ (window).__shapeBox(el)[side]))])
    const haloed = [...document.querySelectorAll(copies)].some((copy) => place(copy) === place(text) && window.getComputedStyle(copy).strokeWidth !== '0px' && [...copy.querySelectorAll('tspan')].every((part) => window.getComputedStyle(part).strokeWidth !== '0px'))
    return { fontSize: style.fontSize, fill: style.fill, stroke: style.stroke, strokeWidth: style.strokeWidth, haloed }
  }
  const out = { board: {}, sample: {} }
  for (const [name, boardSel, sampleClass] of kinds) {
    const board = document.querySelector(boardSel)
    const sample = document.querySelector(`${sampleSel} > ${sampleClass}`)
    out.board[name] = board && read(board, '#ui-tweaks-halo-layer .ui-tweaks-halo text')
    out.sample[name] = sample && read(sample, `${sampleSel} > .ui-tweaks-halo text`)
  }
  return out
}, [KINDS, SAMPLE])

async function pick (p, selects) {
  for (const [select, label] of selects) await slideTo(p, `${DIALOG} input[data-option="${select}"]`, label)
}

// Under Compact marks SudokuPad writes the 9-digit mark as the range 1-9, and `data-count` counts the characters written.
const geometry = async (p) => p.evaluate(([sampleSel, nine, ownCorners]) => {
  const svg = document.querySelector(sampleSel)
  const boxIn = (el, cell, name) => {
    if (!el) throw new Error(`no element for ${name}`)
    const own = /** @type {any} */ (window).__shapeBox(el)
    const [box, frame] = [own, cell.getBoundingClientRect()]
    const unit = 64 / frame.width
    return { text: el.textContent, left: (box.left - frame.left) * unit, top: (box.top - frame.top) * unit, width: box.width * unit, height: box.height * unit }
  }
  const boardCell = (row, col) => Framework.app.grid.getCell(row, col).elem
  const sampleCell = (i) => svg.querySelectorAll(':scope > rect')[i]
  const read = (text, path, label, labelBox, cell) => {
    const out = {}
    for (const [name, [el, at]] of Object.entries(text)) out[name] = { ...boxIn(el, cell(at), name), font: parseFloat(window.getComputedStyle(el).fontSize) }
    const style = window.getComputedStyle(path)
    const [start, end] = [boxIn(path, cell('cage')), boxIn(path, cell('cageEnd'))]
    out.cage = { left: start.left, top: start.top, right: 64 - end.left - end.width, bottom: 64 - end.top - end.height, dash: style.strokeDasharray, width: style.strokeWidth }
    out.total = boxIn(label, cell('cage'))
    out.totalBox = boxIn(labelBox, cell('cage'))
    return out
  }
  const corners = (selector) => [...document.querySelectorAll(selector)].map((el, i) => [`corner ${i}`, [el, i < ownCorners ? 'corner' : 'cage']])
  const board = read({
    ...Object.fromEntries(corners('#cell-pencilmarks text')),
    given: [document.querySelector('#cell-givens text'), 'given'],
    value: [document.querySelector('#cell-values text'), 'value'],
    'center 9': [document.querySelector(`#cell-candidates text[data-count="${nine}"]`), 'nine'],
    'center 4': [document.querySelector('#cell-candidates text[data-count="4"]'), 'four']
  }, document.querySelector('#cages path.cage-killer'), document.querySelector('#cages text.cage-label'), document.querySelector('#cages rect.cage-label'),
  (at) => boardCell(...{ given: [4, 4], value: [3, 1], corner: [1, 1], nine: [0, 2], four: [1, 2], cage: [0, 0], cageEnd: [0, 1] }[at]))
  const sample = read({
    ...Object.fromEntries(corners(`${sampleSel} > .sample-pencilmark`)),
    given: [svg.querySelector(':scope > .sample-given'), 'given'],
    value: [svg.querySelector(':scope > .sample-value'), 'value'],
    'center 9': [svg.querySelector(`:scope > .sample-candidate[data-count="${nine}"]`), 'nine'],
    'center 4': [svg.querySelector(':scope > .sample-candidate[data-count="4"]'), 'four']
  }, svg.querySelector('.sample-cage'), svg.querySelector(':scope > .sample-label'), svg.querySelector('.sample-label-box'),
  (at) => sampleCell({ given: 0, value: 1, corner: 3, nine: 2, four: 3, cage: 4, cageEnd: 4 }[at]))
  return { board, sample }
}, [SAMPLE, await p.evaluate(() => Framework.getSetting('compactmarks') ? '1-9'.length : '123456789'.length), SAMPLE_CORNERS.length])

describe('The sample board\'s geometry against the real board\'s', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ;({ context, p, errors } = await openBoard())
    await putSampleMarks(p)
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  // SudokuPad's own settings that move or rewrite a mark: Large digits, Compact marks (a run of 5 or more center marks as a range) and alt marks (a corner mark placed by its value).
  const NAMES = ['largedigits', 'compactmarks', 'altmarks']
  const SETTINGS = [[], ...NAMES.map((name) => [name]), NAMES]

  for (const on of SETTINGS) {
    for (const [center, corner, tuck] of /** @type {[string, string, boolean][]} */ ([['100%', '100%', false], ['150%', '150%', true]])) {
      it(`at ${center} center and ${corner} corner marks, with ${on.join(', ') || 'no settings'} on and the totals ${tuck ? '' : 'not '}tucked, each text, the cage and its total are within 1 board unit (a cell is 64) of the board's`, async () => {
        await p.evaluate(([names, on]) => names.forEach((name) => Framework.setSetting(name, on.includes(name))), [NAMES, on])
        await openScriptDialog(p, 'UI Tweaks', DIALOG)
        await pick(p, [['centerMarkSize', center], ['cornerMarkSize', corner]])
        await p.locator(TUCK).setChecked(tuck)
        await closeDialogWith(p, 'Save', DIALOG)
        await openScriptDialog(p, 'UI Tweaks', DIALOG)
        // A failure with the dialog left open would time out every later case.
        const { board, sample } = await geometry(p).finally(() => closeDialogWith(p, 'Cancel', DIALOG))
        assert.deepEqual(Object.keys(sample), Object.keys(board))
        assert.equal(sample.cage.dash, board.cage.dash)
        assert.equal(sample.cage.width, board.cage.width)
        assert.equal(sample['center 9'].text, board['center 9'].text)
        for (const [name, values] of Object.entries(board)) {
          for (const [key, value] of Object.entries(values)) {
            // Firefox sizes a long run of digits about 1.5% apart at the two scales.
            if (typeof value === 'number') assert.ok(Math.abs(sample[name][key] - value) <= (IS_FIREFOX ? 1.1 : 1), `${name} ${key}: sample ${sample[name][key]}, board ${value}`)
          }
        }
      })
    }
  }

  it('no page error', () => { assert.deepEqual(errors, []) })
})

describe('Digit size', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ;({ context, p, errors } = await openBoard())
    await putSampleMarks(p)
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  const digitFonts = () => p.evaluate((sample) => [['#cell-givens text', '.sample-given'], ['#cell-values text', '.sample-value']].flatMap(([board, mine]) =>
    [document.querySelector(`#svgrenderer ${board}`), document.querySelector(`${sample} ${mine}`)].map((el) => el && parseFloat(window.getComputedStyle(el).fontSize))), SAMPLE)

  // SudokuPad's Custom Puzzle Font sizes the digits itself, by a class on the body; Mountains of Christmas's is 53px. The class alone brings its rule in.
  it('leaves a custom puzzle font at SudokuPad\'s own size', async () => {
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    await slideTo(p, DIGIT, '120%')
    await closeDialogWith(p, 'Save', DIALOG)
    const fonts = await p.evaluate(() => {
      document.body.classList.add('puzzlefont-mountainsofchristmas')
      const sizes = ['#cell-givens text', '#cell-values text'].map((text) => window.getComputedStyle(document.querySelector(`#svgrenderer ${text}`)).fontSize)
      document.body.classList.remove('puzzlefont-mountainsofchristmas')
      return sizes
    })
    assert.deepEqual(fonts, ['53px', '53px'])
  })

  // SudokuPad's Screenshot and the map copy only a rule whose text starts with a cell class (#2033). A cell is 64 units wide on the board and in the
  // screenshot alike, so the same font size in units is the same share of a cell.
  it('130% grows givens and entered digits in SudokuPad\'s screenshot to the board\'s share of a cell', async () => {
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    await slideTo(p, DIGIT, '130%')
    await closeDialogWith(p, 'Save', DIALOG)
    const { page, screenshot } = await onPageAndScreenshot(p, (doc) => ['#cell-givens text', '#cell-values text'].map((text) => {
      const el = doc.querySelector(text)
      return el && parseFloat(doc.defaultView.getComputedStyle(el).fontSize)
    }))
    assert.deepEqual(page.map((font) => Math.round(font * 10)), [624, 624], `the board's givens and entered digits: ${page}`)
    assert.deepEqual(screenshot.map((font) => Math.round(font * 10)), [624, 624], `the screenshot's givens and entered digits: ${screenshot}`)
  })

  it('dragging the slider shows each step on the board and the sample at once, the readout follows, and Cancel puts the saved size back', async () => {
    const saved = (await digitFonts()).filter((f) => f !== null)
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    for (const font of await digitFonts()) assert.ok(Math.abs(font - 62.4) < 0.05, `the saved 130% as the dialog opens: ${font}`)
    for (const [value, px] of [[103, 49.44], [117, 56.16]]) {
      await dragTo(p, DIGIT, `${value}%`)
      assert.equal(await p.locator(`${DIALOG} output[data-readout="digitSize"]`).textContent(), `${value}%`)
      for (const font of await digitFonts()) assert.ok(Math.abs(font - px) < 0.05, `${value}%: ${font}`)
    }
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.deepEqual((await digitFonts()).filter((f) => f !== null), saved, 'after Cancel')
  })

  it('survives a reload', async () => {
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    await slideTo(p, DIGIT, '117%')
    await closeDialogWith(p, 'Save', DIALOG)
    await reloadWith(p, [SCRIPT_FILE])
    const font = await p.locator('#svgrenderer #cell-givens text').first().evaluate((el) => parseFloat(window.getComputedStyle(el).fontSize))
    assert.ok(Math.abs(font - 56.16) < 0.05, String(font))
  })

  it('no page error', () => { assert.deepEqual(errors, []) })
})

describe('The sample board in Board text, with no reload between checks', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ;({ context, p, errors } = await openBoard())
    await putSampleMarks(p)
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('opening the dialog draws the sample once', async () => {
    await p.evaluate(() => {
      globalThis.draws = 0
      globalThis.drawWatch = new window.MutationObserver((records) => {
        for (const { target, addedNodes } of records) if (/** @type {Element} */ (target).classList?.contains('ui-tweaks-sample-holder') && addedNodes.length > 0) globalThis.draws++
      })
      globalThis.drawWatch.observe(document.body, { subtree: true, childList: true })
    })
    try {
      await openScriptDialog(p, 'UI Tweaks', DIALOG)
      await p.locator(SAMPLE).waitFor({ state: 'attached' })
      assert.equal(await p.evaluate(() => globalThis.draws), 1)
      // A Keys and buttons switch changes nothing the sample shows, so it draws no more.
      await p.locator(`${DIALOG} input[data-option="hideSelect"]`).setChecked(true)
      await p.waitForTimeout(200)
      assert.equal(await p.evaluate(() => globalThis.draws), 1, 'a Keys and buttons switch redraws no sample')
      await closeDialogWith(p, 'Cancel', DIALOG)
    } finally {
      await p.evaluate(() => globalThis.drawWatch.disconnect())
    }
  })

  it('sits at the top of Board text, with five cells and one text of each kind', async () => {
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    assert.equal(await p.locator(`${DIALOG} .ui-tweaks-section-title + .ui-tweaks-sample-holder > #ui-tweaks-sample`).count(), 1)
    // Five cells and the cage total's label box.
    assert.equal(await p.locator(`${SAMPLE} > rect`).count(), 6)
    for (const [name, , sampleClass] of KINDS) assert.ok(await p.locator(`${SAMPLE} ${sampleClass}`).count() >= 1, name)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('each slider redraws it, the real board shows the same step while the dialog is open, and Cancel leaves the board as it was', async () => {
    const before = await looks(p)
    const plain = await state(p)
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    const shown = await looks(p)
    assert.equal(shown.sample.given.haloed, false)
    await pick(p, [['markHalo', '8 px']])
    assert.equal((await looks(p)).sample.given.haloed, true, 'Halo size')
    await pick(p, [['haloStrength', '100%']])
    assert.equal((await haloLook(p, SAMPLE_HALO)).opacity, '1', 'Halo strength')
    await pick(p, [['centerMarkSize', '130%']])
    const bigger = await looks(p)
    assert.ok(parseFloat(bigger.sample['center mark, 4 digits'].fontSize) > parseFloat(shown.sample['center mark, 4 digits'].fontSize), 'Center mark size')
    await pick(p, [['cornerMarkSize', '130%']])
    assert.ok(parseFloat((await looks(p)).sample['corner mark'].fontSize) > parseFloat(shown.sample['corner mark'].fontSize), 'Corner mark size')
    await p.locator(HALO_GROUP).waitFor({ state: 'attached' })
    assert.notDeepEqual((await looks(p)).board, before.board, 'the real board shows the sliders while the dialog is open')
    assert.equal((await haloLook(p)).strokeWidth, '8px', 'the real board has the halo while the dialog is open')
    // A drag of a size or strength is a style rule alone: the halo layer is not rebuilt. The layer's outer <g> survives a rebuild of the copies, so the copies are
    // tagged too. A dialog just closed holds a press marker on <html> for a moment, and its release makes the halo compare the page's looks; the copies are tagged after it.
    await p.waitForFunction(() => !document.documentElement.hasAttribute('data-sudokupad-scripts-press-claimed'))
    const tagged = await p.evaluate(() => {
      document.querySelector('#ui-tweaks-halo-layer').setAttribute('data-kept', '')
      const copies = [...document.querySelectorAll('#ui-tweaks-halo-layer text')]
      for (const copy of copies) copy.setAttribute('data-kept', '')
      return { count: copies.length }
    })
    assert.deepEqual(await whiteStrokes(p), [], 'no copy kept SudokuPad\'s own white stroke')
    assert.ok(tagged.count > 0, 'the board has copies to tag')
    await dragTo(p, STRENGTH, '90%')
    assert.equal(await p.locator('#ui-tweaks-halo-layer[data-kept]').count(), 1, 'the same halo layer after a drag of Halo strength')
    assert.equal(await p.locator('#ui-tweaks-halo-layer text[data-kept]').count(), tagged.count, 'every copy is the same node after a drag of Halo strength')
    await dragTo(p, HALO, '6 px')
    assert.equal(await p.locator('#ui-tweaks-halo-layer text[data-kept]').count(), tagged.count, 'every copy is the same node after a drag of Halo size')
    assert.equal((await haloLook(p)).opacity, '0.9')
    // A frame another script puts under the board is no change to a text: no copy is made again.
    await p.evaluate(() => { const frame = document.createElementNS('http://www.w3.org/2000/svg', 'g'); frame.id = 'sibling-frame-test'; document.querySelector('#svgrenderer').append(frame) })
    await p.waitForTimeout(300)
    assert.equal(await p.locator('#ui-tweaks-halo-layer text[data-kept]').count(), tagged.count, 'every copy is the same node after a sibling element joined the board')
    await p.evaluate(() => document.querySelector('#sibling-frame-test').remove())
    await dialogButton(p, 'Restore defaults').click()
    assert.deepEqual((await looks(p)).sample, shown.sample, 'Restore defaults redraws the sample')
    // Moved again, as Restore defaults already put the board back.
    await pick(p, [['markHalo', '8 px'], ['centerMarkSize', '130%'], ['cornerMarkSize', '130%']])
    assert.equal((await haloLook(p)).strokeWidth, '8px')
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.deepEqual((await looks(p)).board, before.board)
    assert.deepEqual(await state(p), plain)
    assert.equal(await haloLook(p), null)
  })

  it('at the same settings its font size, fill and halo match the real board\'s for each kind of text, with and without Large digits', async () => {
    for (const large of [false, true]) {
      await p.evaluate((value) => Framework.setSetting('largedigits', value), large)
      for (const [halo, strength, center, corner] of [['Off', null, '100%', '100%'], ['6 px', '85%', '120%', '130%']]) {
        await openScriptDialog(p, 'UI Tweaks', DIALOG)
        await pick(p, [['markHalo', halo], ...(halo === 'Off' ? [] : [['haloStrength', strength]]), ['centerMarkSize', center], ['cornerMarkSize', corner]])
        await closeDialogWith(p, 'Save', DIALOG)
        assert.deepEqual(await whiteStrokes(p), [], `${halo}: Save makes the copies after the style, so none keeps the white stroke`)
        await openScriptDialog(p, 'UI Tweaks', DIALOG)
        const now = await looks(p)
        for (const [name] of KINDS) {
          const [board, sample] = [now.board[name], now.sample[name]]
          const where = `${name}, ${halo}, ${center}/${corner}, large ${large}`
          assert.ok(board && sample, `${where}: both exist`)
          assert.equal(sample.fontSize, board.fontSize, `${where}: font size`)
          assert.equal(sample.fill, board.fill, `${where}: fill`)
          assert.equal(sample.haloed, board.haloed, `${where}: halo`)
          assert.equal(sample.stroke, board.stroke, `${where}: stroke`)
          assert.equal(sample.strokeWidth, board.strokeWidth, `${where}: stroke width`)
        }
        const [sampleHalo, boardHalo] = [await haloLook(p, SAMPLE_HALO), await haloLook(p)]
        const same = ({ opacity, stroke, strokeWidth, linejoin, linecap }) => ({ opacity, stroke, strokeWidth, linejoin, linecap })
        assert.deepEqual(sampleHalo && same(sampleHalo), boardHalo && same(boardHalo), `${halo}: the halo's alpha and stroke`)
        await closeDialogWith(p, 'Cancel', DIALOG)
      }
    }
  })

  it('no page error', () => { assert.deepEqual(errors, []) })
})

// SudokuPad's Screenshot copies only some of the page's rules (docs/research/sudokupad-screenshot-tool.md), Large digits' not among them (Digit size's is, since #2033),
// so a copy has to take its place and size from the same rules as its text.
describe('Each halo copy lies on its text, on the board and in SudokuPad\'s screenshot', { concurrency: false }, () => {
  const layersOf = (id) => id === 'cell-givens' || !CELL_GROUPS.includes(id) ? ['ui-tweaks-halo', 'ui-tweaks-halo-top'] : ['ui-tweaks-halo']
  const boxes = (p) => onPageAndScreenshot(p, (doc, groups) => groups.flatMap(([id, layers]) => layers.map((layer) => {
    const box = (el) => { const { x, y, width, height } = /** @type {any} */ (window).__shapeBox(el); return [x, y, width, height] }
    return { what: `${layer} ${id}`, texts: [...doc.querySelectorAll(`#${id} text`)].map(box), copies: [...doc.querySelectorAll(`#ui-tweaks-halo-layer > .${layer} > .${id} text`)].map(box) }
  })), [...CELL_GROUPS, 'cages', 'overlay', 'underlay'].map((id) => [id, layersOf(id)]))

  function assertOnTheirTexts (read) {
    const off = []
    for (const [where, groups] of Object.entries(read)) {
      for (const { what, texts, copies } of groups) {
        assert.equal(copies.length, texts.length, `${where}, ${what}: a copy for each text`)
        copies.forEach((copy, i) => { if (copy.some((side, at) => Math.abs(side - texts[i][at]) > 0.5)) off.push(`${where}, ${what} ${i}: copy at ${copy.map(Math.round)}, text at ${texts[i].map(Math.round)}`) })
      }
      for (const id of CELL_GROUPS) assert.ok(groups.find(({ what }) => what === `ui-tweaks-halo ${id}`).texts.length > 0, `${where}: ${id} has a text`)
    }
    assert.deepEqual(off, [])
  }

  for (const [name, settings, digit, tuck = false] of /** @type {[name: string, settings: Record<string, boolean>, digit: string, tuck?: boolean][]} */ ([
    ['Large digits and Compact marks', { largedigits: true, compactmarks: true }, '100%'],
    ['Large digits and alt marks', { largedigits: true, altmarks: true }, '100%'],
    ['Digit size 130%', {}, '130%'],
    ['Digit size 120% with Large digits', { largedigits: true }, '120%'],
    ['tucked killer totals', {}, '100%', true]
  ])) {
    it(`with ${name}`, async () => {
      const { context, p, errors } = await openBoard()
      try {
        await p.evaluate((values) => Object.entries(values).forEach(([setting, on]) => Framework.setSetting(setting, on)), settings)
        await putMarks(p, [[5, 5, 'candidates', '12345'], [6, 2, 'pencilmarks', '1267']])
        await openScriptDialog(p, 'UI Tweaks', DIALOG)
        for (const [selector, label] of [[HALO, '5 px'], [STRENGTH, '100%'], [DIGIT, digit], [CENTER, '115%'], [CORNER, '105%']]) await slideTo(p, selector, label)
        await p.locator(TUCK).setChecked(tuck)
        await closeDialogWith(p, 'Save', DIALOG)
        assertOnTheirTexts(await boxes(p))
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    })
  }
})

describe('Mark weight (#1974)', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ;({ context, p } = await openBoard())
    await putMarks(p)
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)
  const WEIGHT = `${DIALOG} input[data-option="markWeight"]`
  const choose = async (weight, halo) => {
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    await slideTo(p, WEIGHT, String(weight))
    await slideTo(p, HALO, String(halo))
    await closeDialogWith(p, 'Save', DIALOG)
  }
  // The stroke, fill and text-shadow of a center mark's digit, a corner mark and a given, as the page computes them.
  const marks = () => p.evaluate(() => {
    const read = (el) => { const s = window.getComputedStyle(el); return { stroke: s.stroke, fill: s.fill, width: s.strokeWidth, shadow: s.textShadow } }
    return { center: read(document.querySelector('#svgrenderer #cell-candidates tspan')), corner: read(document.querySelector('#svgrenderer #cell-pencilmarks text')), given: read(document.querySelector('#svgrenderer #cell-givens text')) }
  })

  it('Off: marks keep SudokuPad\'s outline, with the halo off and on', async () => {
    const before = await marks()
    assert.equal(before.center.width, OUTLINE_WIDTH)
    await choose(0, 4)
    assert.equal((await marks()).center.shadow, 'none')
    await choose(0, 0)
  })

  for (const halo of [0, 4]) {
    it(`at 0.75 px with Halo size ${halo}: a center and a corner mark are thickened by shadows in their own fill, a given digit is left alone, and the halo copies are wider by the weight`, async () => {
      await choose(75, halo)
      const now = await marks()
      for (const kind of ['center', 'corner']) {
        // Four copies of the digit in its own fill, 0.375px left, right, up and down; no stroke over the fill (#2338).
        const copies = now[kind].shadow.split(/, (?=rgb)/)
        assert.equal(copies.length, 4, kind)
        for (const copy of copies) assert.ok(copy.startsWith(now[kind].fill), `${kind}: ${copy} is the fill`)
        assert.deepEqual(copies.map((c) => c.replace(/^rgba?\([^)]*\) /, '')).sort(), ['-0.375px 0px 0px', '0.375px 0px 0px', '0px -0.375px 0px', '0px 0.375px 0px'].sort(), kind)
        assert.equal(now[kind].stroke, 'none', kind)
      }
      assert.equal(now.given.shadow, 'none')
      if (halo) assert.deepEqual((await haloLook(p, `${HALO_GROUP} .cell-candidates`))?.widths, ['4.75px'])
    })
  }

  it('the readout shows the weight, and the sample draws it', async () => {
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    assert.equal(await p.locator(`${DIALOG} output[data-readout="markWeight"]`).textContent(), '0.75 px')
    assert.ok(await p.locator('#ui-tweaks-sample > text.sample-candidate').first().evaluate((el) => window.getComputedStyle(el).textShadow.includes('0.375px')))
    await closeDialogWith(p, 'Cancel', DIALOG)
    await choose(0, 0)
  })
})

// Made-up killer cages with one- and two-digit totals, each with the corner marks of its first cell: 1, 2, 4 and 8 of them. The last text is an overlay's, drawn where a total would be.
const KILLER = [[0, 0, '10', '1234'], [0, 3, '23', '56'], [2, 0, '7', '12345678'], [2, 3, '45', '9'], [4, 0, '38', '12345678'], [4, 3, '8', '4']]
const PLAIN_TOTAL = '19'
const KILLER_BOARD = puzzleData({
  id: 'ui-tweaks-killer-totals',
  metadata: { title: 'killer totals' },
  cages: KILLER.map(([row, col, value]) => ({ cells: [[row, col], [row, Number(col) + 1]], value })),
  overlays: [{ center: [6.15, 0.15], width: 0.25, height: 0.25, text: PLAIN_TOTAL, fontSize: 13, color: '#000000' }]
})

describe('Tuck killer totals into the corner (#2343)', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ;({ context, p, errors } = await openBoard(KILLER_BOARD))
    await enterAll(p, KILLER.map(([row, col, , digits]) => [row, col, 'pencilmarks', digits]))
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  const choose = async (on) => {
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    await p.locator(TUCK).setChecked(on)
    await closeDialogWith(p, 'Save', DIALOG)
  }
  const ownRules = () => p.evaluate((style) => document.querySelector(style)?.textContent ?? '', UI_TWEAKS_STYLE)
  const totals = () => p.evaluate(() => [...document.querySelectorAll('#cages .cage-label, #overlay text')].map((el) => {
    const { x, y, width, height } = /** @type {any} */ (window).__shapeBox(el)
    return { tag: el.tagName, text: el.textContent, box: [x, y, width, height] }
  }))
  // The board's scale and each cage's first cell, in px of the window.
  const cells = () => p.evaluate((at) => at.map(([row, col]) => {
    const { x, y, width } = Framework.app.grid.getCell(row, col).elem.getBoundingClientRect()
    return { x, y, size: width }
  }), KILLER)
  // The picture's dark pixels with the texts `selector` names alone on the board, in black.
  const inkOf = async (selector) => {
    const style = await p.addStyleTag({ content: `#svgrenderer * { visibility: hidden !important; } #svgrenderer ${selector} { visibility: visible !important; fill: #000 !important; stroke: none !important; }` })
    const { width, data } = decode(await p.screenshot({ animations: 'disabled' }))
    await style.evaluate((el) => el.remove())
    return ([left, top, right, bottom]) => {
      const dark = []
      for (let y = Math.floor(top); y < Math.ceil(bottom); y++) for (let x = Math.floor(left); x < Math.ceil(right); x++) if (data[(y * width + x) * 4] < 128) dark.push([x, y])
      return dark
    }
  }
  // The total's box, by its first cell. Firefox's box of a text is its font's whole line, 3 units past the digits at the top and the bottom, so there it is the box of what is drawn.
  const totalBoxes = async () => {
    if (!IS_FIREFOX) return (await totals()).filter(({ tag, text }) => tag === 'text' && text !== PLAIN_TOTAL).map(({ box: [x, y, width, height] }) => [x, y, x + width, y + height])
    const ink = await inkOf('#cages text')
    return (await cells()).map(({ x, y, size }) => {
      const dark = ink([x - 6, y - 6, x + size / 2, y + size / 2])
      const [xs, ys] = [0, 1].map((side) => dark.map((at) => at[side]))
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1]
    })
  }
  const covered = async () => {
    const ink = await inkOf('#cell-pencilmarks text')
    return (await totalBoxes()).map((box) => ink(box).length)
  }

  it('off by default: no rule is added, and two-digit totals lie over a corner mark', async () => {
    assert.equal(await ownRules(), '')
    assert.ok((await covered()).some((pixels) => pixels > 0), 'the board has the fault to fix')
  })

  it('on, no total\'s box holds a pixel of a corner mark, each total and its white box lie inside their cell, and an overlay\'s plain text stays', async () => {
    const before = await totals()
    await choose(true)
    const now = await totals()
    assert.deepEqual(await covered(), KILLER.map(() => 0))
    const first = await cells()
    const whiteBoxes = now.filter(({ tag }) => tag === 'rect').map(({ box: [x, y, width, height] }) => [x, y, x + width, y + height])
    for (const [what, boxes] of Object.entries({ total: await totalBoxes(), 'white box': whiteBoxes })) {
      assert.equal(boxes.length, KILLER.length, what)
      boxes.forEach(([left, top, right, bottom], i) => {
        const { x, y, size } = first[i]
        assert.ok(left >= x && top >= y && right <= x + size && bottom <= y + size, `${what} of ${KILLER[i][2]}: ${[left, top, right, bottom]}, its cell at ${x}, ${y}, ${size} wide`)
      })
    }
    assert.deepEqual(now.at(-1), before.at(-1))
    assert.equal(now.at(-1).text, PLAIN_TOTAL)
    now.slice(0, -1).forEach(({ box }, i) => {
      assert.ok(box[0] < before[i].box[0] && box[1] < before[i].box[1], `${i} is nearer the corner`)
      assert.ok(box[2] < before[i].box[2] && box[3] < before[i].box[3], `${i} is smaller`)
    })
  })

  it('a corner mark added or taken away moves no total', async () => {
    const before = await totals()
    await enterAll(p, [[4, 3, 'pencilmarks', '123']])
    assert.deepEqual(await totals(), before)
    await enterAll(p, [[4, 3, 'pencilmarks', '123']])
    assert.deepEqual(await totals(), before)
  })

  it('SudokuPad\'s screenshot draws the totals and their boxes as the board does', async () => {
    const { page, screenshot } = await onPageAndScreenshot(p, (doc) => {
      const boxOf = /** @type {any} */ (window).__shapeBox
      // The first cage's outline gives each drawing's place and scale: 118 units across.
      const frame = boxOf(doc.querySelector('#cages path.cage-killer'))
      const share = (px) => px / frame.width * 118
      return {
        boxes: [...doc.querySelectorAll('#cages rect.cage-label')].map(boxOf).map(({ x, y, width, height }) => [share(x - frame.x), share(y - frame.y), share(width), share(height)]),
        // Not the texts' boxes: Firefox rounds a text's box to the font it draws at each scale.
        texts: [...doc.querySelectorAll('#cages text.cage-label')].map((el) => {
          const { transform, transformBox, transformOrigin, fontSize } = doc.defaultView.getComputedStyle(el)
          return { x: el.getAttribute('x'), y: el.getAttribute('y'), transform, transformBox, transformOrigin, fontSize }
        })
      }
    })
    assert.equal(screenshot.texts.length, KILLER.length)
    assert.deepEqual(screenshot.texts, page.texts)
    assert.notEqual(page.texts[0].transform, 'none')
    assert.equal(screenshot.boxes.length, KILLER.length)
    screenshot.boxes.forEach((box, i) => box.forEach((side, at) => assert.ok(Math.abs(side - page.boxes[i][at]) <= 0.5, `${i}: screenshot ${box}, board ${page.boxes[i]}`)))
  })

  it('the switch shows on the board and in the sample at once, Cancel puts the board back, and a reload keeps what was saved', async () => {
    const tucked = await totals()
    const sampleTotal = () => p.locator(`${SAMPLE} > .sample-label`).evaluate((el) => window.getComputedStyle(el).transform)
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    assert.equal(await p.locator(TUCK).isChecked(), true)
    assert.notEqual(await sampleTotal(), 'none')
    await p.locator(TUCK).setChecked(false)
    assert.equal(await sampleTotal(), 'none')
    assert.notDeepEqual(await totals(), tucked)
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.deepEqual(await totals(), tucked)
    await reloadWith(p, [SCRIPT_FILE])
    await p.evaluate(installShapeBox)
    assert.deepEqual(await totals(), tucked)
    await choose(false)
    assert.equal(await ownRules(), '')
  })

  it('no page error', () => { assert.deepEqual(errors, []) })
})
