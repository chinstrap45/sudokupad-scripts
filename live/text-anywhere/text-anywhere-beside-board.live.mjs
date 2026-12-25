import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { gridPoint } from '../board.mjs'

const HOME = { width: 1200, height: 900 }
const BESIDE = [3.5, 9.8]

const browser = useBrowser()

describe('Text Anywhere\'s note beside the board', { concurrency: false }, () => {
  let context, p, errors

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser()))
    await p.setViewportSize(HOME)
    await textAnywhere.forgetNotes(p)
    await textAnywhere.reloadOnTextAnywhere(p)
  })
  after(async () => { await context.close() })

  it('a note saved by the earlier version, fixed on the screen, still loads where it was', async () => {
    await p.setViewportSize(HOME)
    await textAnywhere.forgetNotes(p)
    const point = await gridPoint(p, BESIDE)
    await textAnywhere.plantNotes(p, [{ kind: 'text', color: 1, size: 20, opacity: 100, text: 'beside', fixed: point.map(Math.round) }])
    await textAnywhere.reloadOnTextAnywhere(p)
    await settle(() => textAnywhere.texts(p), ['beside'])
    const [x, y] = await textAnywhere.notePoint(p, 'beside')
    assert.ok(Math.abs(x - point[0]) <= 2 && Math.abs(y - point[1]) <= 2, `drawn at ${x},${y}, saved at ${point}`)
    assert.deepEqual(errors, [])
  })
})
