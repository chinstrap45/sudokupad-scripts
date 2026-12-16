// Takes docs/research/progress-backup/progress-backup.png, the homepage's picture of Progress Backup: a puzzle that opened with no
// saved progress, with the bar that offers its backup copy. The bar is moved over the grid and drawn nearly as wide as the crop, so it reads at card size. Mascot hidden.
// Run from the repo root: node docs/research/progress-backup/progress-backup-screenshot.mjs
import { chromium } from 'playwright'
import { openPage, startPuzzle } from '../../../live/page.mjs'
import { addScripts } from '../../../live/session.mjs'
import { boardClip, GRID_CROP, LEAD_SCALE, writeLead } from '../site/lead-picture.mjs'

const out = new URL('./progress-backup.png', import.meta.url).pathname
const SAVED = new Date('2026-12-14T20:15:00').getTime()

const browser = await chromium.launch()
const { p } = await openPage(browser, { contextOptions: { viewport: { width: 1200, height: 900 }, deviceScaleFactor: LEAD_SCALE, locale: 'en-US' } })
await startPuzzle(p)
await p.addStyleTag({ content: '#svenpeek { display: none !important }' })
// A backup copy of this puzzle, as a session before the site data was cleared left it.
await p.evaluate((time) => {
  // The recorded puzzle is an inline one with no id, which gets no offer.
  const puzzleId = 'lead'
  Framework.app.puzzle.puzzleId = puzzleId
  const text = JSON.stringify({ puzzleId, time, replay: '' })
  window.localStorage.setItem(`__gm__:progress_${puzzleId}`, JSON.stringify({ v: 0, data: { text, time } }))
}, SAVED)
await addScripts(p, ['progress-backup.user.js'])
const bar = p.locator('.progress-backup-restore-bar')
await bar.waitFor({ state: 'visible' })
const clip = await boardClip(p, GRID_CROP[0], GRID_CROP[1])
await bar.evaluate((el, box) => {
  const scale = box.width * 0.92 / el.getBoundingClientRect().width
  Object.assign(el.style, { position: 'fixed', left: `${box.x + box.width / 2}px`, top: `${box.y + box.height - 24}px`, transform: `translate(-50%, -100%) scale(${scale})`, transformOrigin: 'bottom center', zIndex: '10000' })
  document.body.append(el)
}, clip)
await p.mouse.move(0, 0)
writeLead(await p.screenshot({ clip }), out)
await browser.close()
