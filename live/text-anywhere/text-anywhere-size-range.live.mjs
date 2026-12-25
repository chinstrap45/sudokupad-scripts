import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openPage } from '../page.mjs'
import { openPuzzleId, puzzleData, puzzleIdFor, installAll, CLASSIC_GIVENS } from '../puzzles.mjs'
import { clickAt, pickTool, typeText } from '../board.mjs'
import { slideTo } from '../slider.mjs'
import { SIZE_SLIDER, TEXTS, WIDTH_KEY, valueOf } from './text-anywhere-fixtures.mjs'
import { useBrowser } from '../session.mjs'

const browser = useBrowser()
const FOUR = ['4x4', 4, 2, [[0, 0, 1]]]
const NINE = ['9x9', 9, 3, CLASSIC_GIVENS]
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
    await openShape(['16x16', 16, 4, [[0, 0, 1]]])
    assert.ok(await p.locator(SIZE_SLIDER).evaluate((e) => Number(e.max)) > 16)
    await openShape(NINE, 'size-range-9x9-max')
    assert.deepEqual(await p.locator(SIZE_SLIDER).evaluate((e) => [Number(e.min), Number(e.max), Number(e.step)]), [1, 16, 0.5])
  })
})
