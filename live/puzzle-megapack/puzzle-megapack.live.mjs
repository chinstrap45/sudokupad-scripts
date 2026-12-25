// The Megapack on the recorded SudokuPad (#2005, spec #1933): every part is on, none has a switch yet.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { pickTool } from '../board.mjs'
import { closeRouted } from '../cache.mjs'
import { captureConsoleErrors } from '../page.mjs'
import { SCRIPTS, seedColorByDigitOn } from '../scripts.mjs'
import { readFileSync } from 'node:fs'
import { openWith, scriptSource, useBrowser } from '../session.mjs'
import { headerVersion } from '../../userscript-header.js'

const browser = useBrowser()
const MEGAPACK = { code: readFileSync(new URL('../../puzzle-megapack.user.js', import.meta.url), 'utf8') }

const openMegapack = () => openWith(browser(), [MEGAPACK], {
  seed: async (p, errors) => { captureConsoleErrors(p, errors); await seedColorByDigitOn(p) }
})

describe('the Puzzle Megapack on SudokuPad', () => {
  it('starts every part together with no error and no skip line', async () => {
    const { context, p, errors } = await openMegapack()
    try {
      for (const script of SCRIPTS) await script.ready(p)
      await pickTool(p, 'textanywhere')
      await p.click('#control-normal')
      assert.deepEqual(errors, [])
      assert.equal(await p.locator('#sudokupad-scripts-notices [data-script]').count(), 0, 'a part put up its notice bar')
    } finally {
      await closeRouted(context)
    }
  })

  for (const script of SCRIPTS) {
    it(`${script.name} works by its representative action`, async () => {
      const { context, p, errors } = await openWith(browser(), [MEGAPACK])
      try {
        await script.ready(p)
        await script.act(p)
        assert.deepEqual(errors, [])
      } finally {
        await closeRouted(context)
      }
    })
  }

  it('keeps each part\'s own version, which a separate copy shows too', () => {
    for (const script of SCRIPTS) {
      const own = headerVersion(scriptSource(script.file))
      assert.ok(new RegExp(`var VERSION\\d* = "${own.replaceAll('.', '\\.')}"`).test(MEGAPACK.code), `${script.file} ${own} is in the Megapack`)
    }
  })
})
