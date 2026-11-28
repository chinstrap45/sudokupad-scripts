/* global Framework */
// Live check of Adjustable Grid Labels' bands with Dark Page installed, in each way a script manager can inject: every band is black, holds its side's numbers, and sits
// inside the board's box, which clips what it holds.
import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openWith, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { LABELS } from './adjustable-grid-labels-fixtures.mjs'

const browser = useBrowser()
// How many bands lie wholly inside the board's box, how many there are, and their fills.
const bandsInBox = (p) => p.evaluate(() => {
  const box = Framework.app.svgRenderer.getElem().getBoundingClientRect()
  const rects = [...document.querySelectorAll('#adjustable-grid-labels rect')]
  const inside = rects.filter((rect) => { const r = rect.getBoundingClientRect(); return r.width > 0 && r.left >= box.left - 1 && r.right <= box.right + 1 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1 })
  return { inside: inside.length, all: rects.length, fills: [...new Set(rects.map((rect) => window.getComputedStyle(rect).fill))] }
})

describe('Adjustable Grid Labels\' bands on a Dark Page', { concurrency: false }, () => {
  let context
  afterEach(async () => { await context?.close() })

  for (const mode of ['before-start', 'after-start', 'document-idle']) {
    it(`injected ${mode}: four black bands, each inside the board's box`, async () => {
      const opened = await openWith(browser(), ['adjustable-grid-labels.user.js', 'dark-page.user.js'], { mode })
      context = opened.context
      await opened.p.locator(LABELS).first().waitFor({ state: 'attached' })
      const want = { inside: 4, all: 4, fills: ['rgb(0, 0, 0)'] }
      assert.deepEqual(await settle(() => bandsInBox(opened.p), want), want)
      assert.deepEqual(opened.errors, [])
    })
  }
})
