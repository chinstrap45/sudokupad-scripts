import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openPage } from '../page.mjs'
import { loadInPlace, openPuzzleId, puzzleData, puzzleIdFor, installAll, CLASSIC_GIVENS } from '../puzzles.mjs'
import { clickAt, pickTool, typeText } from '../board.mjs'
import { slideTo } from '../slider.mjs'
import { SIZE_SLIDER, TEXTS, WIDTH_KEY, reloadOnTextAnywhere, saved, valueOf } from './text-anywhere-fixtures.mjs'
import { useBrowser } from '../session.mjs'

const browser = useBrowser()
/** @typedef {[name: string, size: number, box: number, givens: number[][]]} Shape */
/** @type {Shape} */
const FOUR = ['4x4', 4, 2, [[0, 0, 1]]]
/** @type {Shape} */
const NINE = ['9x9', 9, 3, CLASSIC_GIVENS]
/** @type {Shape} */
const SIXTEEN = ['16x16', 16, 4, [[0, 0, 1]]]
// A step on a 4x4 is the 9x9's, finer: the text may be this much taller than the 9x9's smallest, which is the one step and the pixels a font rounds to.
const WITHIN = 1.12

describe('Text Anywhere\'s size slider follows the grid\'s size (#2049)', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => { ;({ context, p, errors } = await openPage(browser(), { seed: (page) => installAll(page) })) })
  afterEach(async () => {
    try {
      assert.deepEqual(errors, [], 'no page error or skip line')
    } finally {
      await context?.close()
    }
  })

  const openShape = async ([name, size, box, givens], id = `size-range-${name}`) => {
    await openPuzzleId(p, await puzzleIdFor(p, puzzleData({ id, rows: size, cols: size, boxRows: box, boxCols: box, givens })))
    await pickTool(p, 'textanywhere')
  }
  const heightOf = () => p.locator(TEXTS).first().evaluate((e) => e.getBoundingClientRect().height)
  // The height on screen of the first note's line once its size is `change`d, with the note up for editing on the shape.
  const smallestOn = async (shape, change, id) => {
    await openShape(shape, id)
    await typeText(p, [0.5, 0.5], 'A')
    await clickAt(p, [0.5, 0.5])
    await change()
    return heightOf()
  }
  const ninesSmallest = () => smallestOn(NINE, () => slideTo(p, SIZE_SLIDER, 1), 'size-range-9x9-smallest')

  it('the slider\'s low end on a 4x4 makes text no taller on screen than a 9x9\'s smallest', async () => {
    const nine = await ninesSmallest()
    const four = await smallestOn(FOUR, async () => {
      const min = await p.locator(SIZE_SLIDER).evaluate((e) => Number(e.min))
      assert.ok(min < 1, `the slider's low end is ${min}`)
      await slideTo(p, SIZE_SLIDER, min)
    })
    assert.ok(four <= nine * WITHIN, `a 4x4's smallest is ${four}px, a 9x9's ${nine}px`)
  })

  it('the - key on a 4x4 goes down to the same smallest', async () => {
    const nine = await ninesSmallest()
    const four = await smallestOn(FOUR, async () => {
      for (let i = 0; i < 40; i++) await p.keyboard.press('-')
    })
    assert.ok(four <= nine * WITHIN, `a 4x4's smallest by the - key is ${four}px, a 9x9's ${nine}px`)
    assert.equal(await p.evaluate((key) => Framework.getData(key), WIDTH_KEY), 1, 'the next note takes the 9x9\'s smallest')
  })

  it('a size picked on a 4x4 is saved in 9x9 units: the next 9x9 note is the 9x9\'s smallest, not shrunk below it', async () => {
    const nine = await ninesSmallest()
    await smallestOn(FOUR, async () => {
      const min = await p.locator(SIZE_SLIDER).evaluate((e) => Number(e.min))
      await slideTo(p, SIZE_SLIDER, min)
    })
    assert.equal(await p.evaluate((key) => Framework.getData(key), WIDTH_KEY), 1)
    await openShape(NINE, 'size-range-9x9-after')
    await typeText(p, [0.5, 0.5], 'A')
    assert.equal(await valueOf(p, SIZE_SLIDER), 1)
    const after = await heightOf()
    assert.ok(Math.abs(after / nine - 1) < 0.05, `the 9x9 note after is ${after}px, a 9x9's smallest ${nine}px`)
  })

  it('a 16x16\'s slider reaches past 16, and a 9x9\'s stops there', async () => {
    await openShape(SIXTEEN)
    assert.ok(await p.locator(SIZE_SLIDER).evaluate((e) => Number(e.max)) > 16)
    await openShape(NINE, 'size-range-9x9-max')
    assert.deepEqual(await p.locator(SIZE_SLIDER).evaluate((e) => [Number(e.min), Number(e.max), Number(e.step)]), [1, 16, 0.5])
  })

  it('a note typed on a 4x4 has a whole-number size and is still there after a reload', async () => {
    await openShape(FOUR)
    await typeText(p, [0.5, 0.5], 'A')
    const [note] = await saved(p)
    assert.ok(Number.isInteger(note.size), `saved size ${note.size}`)
    await reloadOnTextAnywhere(p)
    assert.deepEqual((await saved(p)).map((n) => n.size), [note.size], 'the note is kept, never dropped as unreadable')
    assert.equal(await p.locator(TEXTS).first().textContent(), 'A', 'and drawn again')
  })

  it('with no note open, the slider on a 4x4 sets the next note in 9x9 units and stays where it is dragged', async () => {
    await openShape(FOUR)
    const { min, max } = await p.locator(SIZE_SLIDER).evaluate((e) => ({ min: Number(e.min), max: Number(e.max) }))
    assert.ok(min < 1 && max < 16, `the range with no note is ${min} to ${max}`)
    await slideTo(p, SIZE_SLIDER, max)
    assert.equal(await valueOf(p, SIZE_SLIDER), max)
    assert.equal(await p.evaluate((key) => Framework.getData(key), WIDTH_KEY), 16)
  })

  it('the + and - keys step the next note on a 16x16 with no note open, and never stick', async () => {
    await openShape(SIXTEEN)
    const sizes = []
    for (let i = 0; i < 6; i++) {
      await p.keyboard.press('+')
      sizes.push(await valueOf(p, SIZE_SLIDER))
    }
    assert.ok(sizes.every((size, i) => i === 0 || size > sizes[i - 1]), `+ steps ${sizes}`)
    const down = []
    for (let i = 0; i < 6; i++) {
      await p.keyboard.press('-')
      down.push(await valueOf(p, SIZE_SLIDER))
    }
    assert.ok(down.every((size, i) => i === 0 || size < down[i - 1]), `- steps ${down}`)
  })

  it('a puzzle loaded in place takes the slider\'s range with it, with the tool still picked', async () => {
    await openShape(NINE, 'size-range-9x9-first')
    const minOf = () => p.locator(SIZE_SLIDER).evaluate((e) => Number(e.min))
    assert.equal(await minOf(), 1)
    await loadInPlace(p, undefined, { source: await puzzleIdFor(p, puzzleData({ id: 'size-range-4x4-second', rows: 4, cols: 4, boxRows: 2, boxCols: 2, givens: [[0, 0, 1]] })) })
    await typeText(p, [0.5, 0.5], 'A')
    await clickAt(p, [0.5, 0.5])
    assert.ok(await minOf() < 1, `the minimum is ${await minOf()}`)
  })
})
