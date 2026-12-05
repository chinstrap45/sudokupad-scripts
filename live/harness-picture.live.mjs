// The harness opens every page with the one set of picture options and quiets a page before a picture (live/README.md § The picture options).
// The options a Chromium default already satisfies (device scale, color scheme) are pinned where they are passed, in live/page.test.mjs.
import { after, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PICTURE_SETTINGS, pictureOf, readyForPicture, VIEWPORT } from './page.mjs'
import { openWith, useBrowser } from './session.mjs'
import { openSettingsDialog } from './settings.mjs'

const browser = useBrowser()
const pictures = mkdtempSync(join(tmpdir(), 'picture-options-'))
after(() => rmSync(pictures, { recursive: true, force: true }))

const onPage = async (check) => {
  const { context, p } = await openWith(browser(), [])
  try {
    await check(p)
  } finally {
    await context.close()
  }
}

describe('a page the harness opened (the page `npm run look` looks at)', () => {
  it('has one viewport, a device scale of 1, the light color scheme, the picture settings saved and no dark mode saved', () => onPage(async (p) => {
    const seen = await p.evaluate(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
      scale: window.devicePixelRatio,
      dark: window.matchMedia('(prefers-color-scheme: dark)').matches,
      settings: JSON.parse(window.localStorage.getItem('svencodes_settings'))
    }))
    assert.deepEqual([seen.width, seen.height], [VIEWPORT.width, VIEWPORT.height], 'one viewport')
    assert.equal(seen.scale, 1, 'a device scale of 1')
    assert.equal(seen.dark, false, 'the light color scheme')
    for (const [key, value] of Object.entries(PICTURE_SETTINGS)) assert.equal(seen.settings[key], value, `${key} is saved`)
    assert.equal(seen.settings.darkmode ?? false, false, "SudokuPad's own dark mode is not saved on")
  }))
})

describe('a picture is taken on a quiet page', () => {
  it('has nothing selected', () => onPage(async (p) => {
    await p.evaluate(() => Framework.app.select([Framework.app.puzzle.cells[0]]))
    await readyForPicture(p)
    assert.equal(await p.evaluate(() => Framework.app.puzzle.selectedCells.length), 0)
  }))

  it('has no dialog, and leaves one when keepDialog says so', () => onPage(async (p) => {
    await openSettingsDialog(p)
    await readyForPicture(p, { keepDialog: true })
    assert.equal(await p.locator('.dialog').count(), 1, 'keepDialog leaves the dialog')
    await readyForPicture(p)
    assert.equal(await p.locator('.dialog').count(), 0)
  }))

  it('has nothing hovered', () => onPage(async (p) => {
    await p.locator('#control-undo').hover()
    assert.equal(await p.evaluate(() => document.querySelector('#control-undo').matches(':hover')), true, 'the hover took')
    await readyForPicture(p)
    assert.equal(await p.evaluate(() => document.querySelector('#control-undo').matches(':hover')), false)
  }))

  it('has nothing focused', () => onPage(async (p) => {
    await p.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('#control-undo')).focus())
    assert.equal(await p.evaluate(() => document.activeElement.id), 'control-undo', 'the focus took')
    await readyForPicture(p)
    assert.equal(await p.evaluate(() => document.activeElement === document.body), true)
  }))

  it('has no animation or transition running, and does not wait on a paused or an endless one or fail on a cancelled one', () => onPage(async (p) => {
    await p.evaluate(() => {
      const box = document.body.appendChild(document.createElement('div'))
      box.animate([{ opacity: 0 }, { opacity: 1 }], 1500)
      const cancelled = box.animate([{ opacity: 0 }, { opacity: 1 }], 1500)
      setTimeout(() => cancelled.cancel(), 150) // cancelled while the wait is reading it
      box.animate([{ opacity: 0 }, { opacity: 1 }], 1500).pause()
      box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, iterations: Infinity })
    })
    await readyForPicture(p)
    assert.equal(await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().iterations !== Infinity).length), 0)
  }))

  it('has the header timer held at 00:00, with its button still showing a running timer', () => onPage(async (p) => {
    await p.waitForFunction(() => document.querySelector('.timer').textContent !== '00:00')
    await readyForPicture(p)
    // A "nothing happened" window of two of SudokuPad's 250 ms redraws.
    await p.waitForTimeout(600)
    assert.deepEqual(await p.evaluate(() => {
      const timer = document.querySelector('.timer')
      return [timer.textContent, timer.parentElement.getAttribute('title')]
    }), ['00:00', 'Timer Running'])
  }))

  it('writes the picture', () => onPage(async (p) => {
    const path = join(pictures, 'page.png')
    await pictureOf(p, { path })
    assert.ok(statSync(path).size > 0)
  }))
})
