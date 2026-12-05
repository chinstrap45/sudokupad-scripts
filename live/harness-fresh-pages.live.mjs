// The two openers of an audit or a mock-up: a page of site/ with its pictures from this checkout, and SudokuPad as a new install.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openFresh, useBrowser } from './session.mjs'
import { openSitePage } from './site-page.mjs'
import { GRID_LABELS_BUTTON, SCRIPTS } from './scripts.mjs'

// No host resolves, so a picture loads only if the harness serves it: one on main would otherwise come from GitHub.
const browser = useBrowser({ args: ['--host-resolver-rules=MAP * ~NOTFOUND'] })

describe('openSitePage', () => {
  it('opens the homepage at the viewport asked for, light, at device scale 1, with every picture loaded', async () => {
    const viewport = { width: 1000, height: 800 }
    // Light and scale 1 are Playwright's defaults too: those two checks catch a wrong value, not a helper that sets neither.
    const { context, p } = await openSitePage(browser(), 'index.html', { viewport })
    const seen = await p.evaluate(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
      scale: window.devicePixelRatio,
      light: window.matchMedia('(prefers-color-scheme: light)').matches,
      pictures: document.images.length,
      broken: [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src)
    }))
    await context.close()
    assert.ok(seen.pictures > 0, 'the homepage has pictures')
    assert.deepEqual(seen, { ...viewport, scale: 1, light: true, pictures: seen.pictures, broken: [] })
  })
})

describe('openFresh', () => {
  it('runs a script at document-idle on a page with no script setting saved', async () => {
    const { context, p, errors } = await openFresh(browser(), ['adjustable-grid-labels.user.js'])
    await p.locator(GRID_LABELS_BUTTON).waitFor({ state: 'visible' })
    const { atIdle, keys } = await p.evaluate(() => ({ atIdle: typeof window.__fwAtIdle, keys: Object.keys(window.localStorage) }))
    await context.close()
    // Every script's keys, not only the installed one's: a harness that planted another's is no fresh install either.
    const saved = keys.filter((key) => SCRIPTS.some(({ dialog }) => dialog?.owns.test(key.replace(/^svencodes_/, ''))))
    assert.deepEqual({ atIdle, saved }, { atIdle: 'string', saved: [] })
    assert.deepEqual(errors, [])
  })
})
