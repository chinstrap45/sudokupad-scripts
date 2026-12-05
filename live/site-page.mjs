// A page of site/, opened from disk. Not a check itself, so `live/**/*.live.mjs` skips it.
import { fileURLToPath } from 'node:url'
import { PICTURE_CONTEXT } from './page.mjs'
import { RAW, pictureFile } from '../tag-pictures.js'

const ROOT = new URL('../', import.meta.url)
/** @param {string} file */
export const siteAddress = (file) => new URL(`site/${file}`, ROOT).href

// Opens `site/<file>` in a context of its own, with its tagged pictures served from this checkout's pictures, since a branch is not
// on main yet. The route stays on the page, so a later `goto` of another site page is served the same way. The caller closes `context`.
/**
 * @param {import('playwright').Browser} browser
 * @param {string} file
 * @param {{ viewport?: { width: number, height: number } }} [options]
 */
export async function openSitePage (browser, file, { viewport = PICTURE_CONTEXT.viewport } = {}) {
  const context = await browser.newContext({ ...PICTURE_CONTEXT, viewport })
  const p = await context.newPage()
  await p.route(RAW + '**', (r) => r.fulfill({ path: fileURLToPath(new URL(pictureFile(r.request().url()), ROOT)) }))
  await p.goto(siteAddress(file), { waitUntil: 'load' })
  return { context, p }
}
