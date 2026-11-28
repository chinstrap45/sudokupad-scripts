// The harness turns SudokuPad's peeking Sven off on every page it opens (live/README.md § Peeking Sven), so a picture never carries the mascot.
// A page counts as off when SudokuPad's own stylesheet rule for the setting hides it: `display` is `none`, whatever the mascot's animation is doing.
import { after, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { routeSudokuPad } from './cache.mjs'
import { gotoPuzzle, openPage, VIEWPORT } from './page.mjs'
import { addPage, launchPersistent, openWith, reloadWith, useBrowser } from './session.mjs'

const browser = useBrowser()
const profiles = []
after(() => { for (const dir of profiles) rmSync(dir, { recursive: true, force: true }) })

// Read once SudokuPad has applied its saved settings, which a page that has not passed Start Puzzle may not have yet.
const mascotDisplay = async (p) => {
  await p.waitForFunction(() => typeof Framework !== 'undefined' && Framework.settingsInitialized)
  return p.evaluate(() => window.getComputedStyle(document.querySelector('#svenpeek')).display)
}

describe('peeking Sven on a page the harness opened', () => {
  it('is off on a page from openWith, with no seed and no script', async () => {
    const { context, p } = await openWith(browser(), [])
    try {
      assert.equal(await mascotDisplay(p), 'none')
    } finally {
      await context.close()
    }
  })

  it('is off after reloadWith', async () => {
    const { context, p } = await openWith(browser(), [])
    try {
      await reloadWith(p, [])
      assert.equal(await mascotDisplay(p), 'none')
    } finally {
      await context.close()
    }
  })

  it('is off on a second page added to the same context', async () => {
    const { context } = await openWith(browser(), [])
    try {
      const second = await addPage(context, [])
      assert.equal(await mascotDisplay(second.p), 'none')
    } finally {
      await context.close()
    }
  })

  it('is off on a page from openPage', async () => {
    const { context, p } = await openPage(browser())
    try {
      assert.equal(await mascotDisplay(p), 'none')
    } finally {
      await context.close()
    }
  })

  it('is off on a page of a launchPersistent context, even one the suite made with context.newPage()', async () => {
    const profile = mkdtempSync(join(tmpdir(), 'sven-peek-'))
    profiles.push(profile)
    const context = await launchPersistent(profile, { headless: true, viewport: VIEWPORT })
    try {
      const p = await context.newPage()
      await routeSudokuPad(p)
      await gotoPuzzle(p)
      assert.equal(await mascotDisplay(p), 'none')
    } finally {
      await context.close()
    }
  })

  it('is on a page that skips the harness (so this test can tell off from never shown)', async () => {
    const context = await browser().newContext({ viewport: VIEWPORT })
    try {
      const p = await context.newPage()
      await routeSudokuPad(p)
      await gotoPuzzle(p)
      assert.notEqual(await mascotDisplay(p), 'none')
    } finally {
      await context.close()
    }
  })
})
