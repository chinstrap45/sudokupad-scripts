// A page of site/, opened from disk. Not a check itself, so `live/**/*.live.mjs` skips it.
import { PICTURE_CONTEXT } from './page.mjs'

const ROOT = new URL('../', import.meta.url)
/** @param {string} file */
export const siteAddress = (file) => new URL(`site/${file}`, ROOT).href

// Opens `site/<file>` in a context of its own, its pictures read from this checkout by the paths the page names. The caller closes
// `context`.
/**
 * @param {import('playwright').Browser} browser
 * @param {string} file
 * @param {{ viewport?: { width: number, height: number } }} [options]
 */
export async function openSitePage (browser, file, { viewport = PICTURE_CONTEXT.viewport } = {}) {
  const context = await browser.newContext({ ...PICTURE_CONTEXT, viewport })
  const p = await context.newPage()
  await p.goto(siteAddress(file), { waitUntil: 'load' })
  return { context, p }
}
