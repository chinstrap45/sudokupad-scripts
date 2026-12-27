/* eslint-env browser */
import { launch, onDocumentReady } from '../../lib/boot.js'
import { BusyError, runQueue } from './queue.js'
import { currentAddress, imagesToDrop } from './freshness.js'
import { imageAddressFor, pictureFor, queue } from './network.js'
import { pruneImages } from './storage.js'

// The built file's module.exports holds these names.
export { runQueue, currentAddress, imagesToDrop }

const NEAR_SCREEN_PX = 400
const PRUNE_DELAY_MS = 5000 // the image cache is trimmed once the page has settled
const PREVIEW_PX = 100 // a preview box's width and height, and a picture is fitted inside: real previews are mostly square (docs/research/logic-masters-puzzle-preview/preview-sizes.md)
const LINKS = 'a[href*="zeigen.php"]' // candidates: the portal's menu has more links that match, and isPuzzleLink sorts them out
const LABEL_STYLE = 'font-size: 10px; text-align: center; color: #666; font-style: italic;'
// A label saying the picture is still to come holds its place in the box; "No preview" has none coming and stays plain.
const PLACEHOLDER_STYLE = `${LABEL_STYLE} box-sizing: border-box; width: ${PREVIEW_PX}px; height: ${PREVIEW_PX}px; display: flex; align-items: center; justify-content: center; padding: 0 4px; background: #f7f7f7; border: 1px dashed #bbb; border-radius: 4px;`

const loading = new Set()
const loadingText = () => queue.paused ? 'Waiting – the site is busy' : 'Loading...'
queue.onPause = () => { for (const preview of loading) preview.label.textContent = loadingText() }

/** @typedef {{ box: HTMLDivElement, img: HTMLImageElement, label: HTMLDivElement }} Preview */

/**
 * @param {Preview} preview
 * @param {...(Node | string)} words
 */
function stopLoading (preview, ...words) {
  loading.delete(preview)
  preview.label.replaceChildren(...words)
}

/** @param {Preview} preview */
function sayNoPreview (preview) {
  preview.label.style.cssText = LABEL_STYLE
  stopLoading(preview, 'No preview')
}

/**
 * @param {HTMLAnchorElement} link
 * @returns {Preview | null}
 */
function insertPreview (link) {
  const parent = link.parentElement
  if (!parent || parent.querySelector('.puzzle-preview')) return null

  const box = document.createElement('div')
  box.className = 'puzzle-preview'
  // The box has its full size from the start and never changes it, so no row grows or moves once the list is up.
  box.style.cssText = `float: left; margin-right: 10px; margin-bottom: 5px; width: ${PREVIEW_PX}px; height: ${PREVIEW_PX}px;`

  const label = document.createElement('div')

  const img = document.createElement('img')
  img.decoding = 'async'
  img.alt = '' // until it loads, the label says what there is to say
  img.style.cssText = `max-width: ${PREVIEW_PX}px; max-height: ${PREVIEW_PX}px; display: none; border-radius: 2px;`
  img.onload = () => {
    img.alt = `Preview of ${link.textContent.trim()}` // only once loaded: Chromium draws the alt text of a picture that has not loaded
    img.style.display = 'block' // in one step with the label's removal, so the box never holds both
    loading.delete(preview)
    label.remove()
  }
  const preview = { box, img, label }
  img.onerror = () => sayNoPreview(preview)

  box.append(label, img)
  parent.insertBefore(box, parent.firstChild)
  if (parent.style.overflow !== 'hidden') parent.style.overflow = 'auto'
  return preview
}

// A Busy or Failed label is a button: a click asks for this one picture again, ahead of the links still waiting.
/**
 * @param {HTMLAnchorElement} link
 * @param {Preview} preview
 * @param {string} words
 */
function sayRetry (link, preview, words) {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = words
  button.title = 'Try this picture again'
  button.style.cssText = 'font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline;'
  button.onclick = () => showPreview(link, preview, { rank: CLICKED_RANK, clicked: true })
  stopLoading(preview, button)
}

/**
 * @param {HTMLAnchorElement} link
 * @param {Preview} preview
 * @param {import('./network.js').Turn} turn
 */
async function showPreview (link, preview, turn) {
  loading.add(preview)
  preview.label.style.cssText = PLACEHOLDER_STYLE
  preview.label.textContent = loadingText()
  try {
    const src = await imageAddressFor(link.href, turn)
    if (!src) {
      sayNoPreview(preview)
      return
    }
    preview.img.src = await pictureFor(src, turn)
  } catch (error) {
    // No direct load of the address: it would skip the queue, the gap and the pause after a 503, and ask the busy server again.
    // Busy is the site's answer to a pace it cannot keep; any other error is a request that failed, which is not "no picture".
    sayRetry(link, preview, error instanceof BusyError ? 'Busy – retry' : 'Failed – retry')
  }
}

// Every puzzle link with text is looked up, those on or near the screen first, then the rest in page order.
const CLICKED_RANK = -1 // below every link's rank
const seen = new WeakSet()
let linksSeen = 0

// A puzzle's page is /Raetsel/zeigen.php with an id; the menu's "Rätsel anzeigen" has none, and kommentarezeigen.php and loeserzeigen.php are other pages.
/** @param {HTMLAnchorElement} link */
function isPuzzleLink (link) {
  const url = new URL(link.href, location.href)
  return url.pathname.endsWith('/Raetsel/zeigen.php') && Boolean(url.searchParams.get('id'))
}

/** @param {HTMLAnchorElement} link */
function isNearScreen (link) {
  const rect = link.getBoundingClientRect()
  return rect.bottom > -NEAR_SCREEN_PX && rect.top < window.innerHeight + NEAR_SCREEN_PX
}

/** @param {Document | Element} root a page or a node added to it */
function watch (root) {
  const links = /** @type {HTMLAnchorElement[] | NodeListOf<HTMLAnchorElement>} */ ('matches' in root && root.matches(LINKS) ? [root] : root.querySelectorAll(LINKS))
  for (const link of links) {
    if (seen.has(link)) continue
    seen.add(link)
    if (!isPuzzleLink(link) || !link.textContent.trim()) continue // a link with no text is a picture, as the front page's archway
    const preview = insertPreview(link)
    if (!preview) continue
    showPreview(link, preview, { rank: linksSeen++, clicked: false, near: () => isNearScreen(link) })
  }
}

function init () {
  watch(document)
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) watch(/** @type {Element} */ (node))
      }
    }
  }).observe(document.body, { childList: true, subtree: true })
  setTimeout(pruneImages, PRUNE_DELAY_MS)
}

launch('logic-masters-puzzle-preview', () => onDocumentReady(init))
