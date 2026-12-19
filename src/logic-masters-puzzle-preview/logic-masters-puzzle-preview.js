/* eslint-env browser */
import { onDocumentReady } from '../../lib/boot.js'
import { BusyError, runQueue } from './queue.js'
import { currentAddress, imagesToDrop } from './freshness.js'
import { imageAddressFor, pictureFor, queue } from './network.js'
import { pruneImages } from './storage.js'

// The tests in test/ import these names, and build.js hands them to the built file's module.exports.
export { runQueue, currentAddress, imagesToDrop }

const NEAR_SCREEN_PX = 400
const PRUNE_DELAY_MS = 5000 // the image cache is trimmed once the page has settled
const PREVIEW_PX = 100 // a preview box's width and height, and a picture is fitted inside: real previews are mostly square (docs/research/logic-masters-puzzle-preview/preview-sizes.md)
const LINKS = 'a[href*="zeigen.php"]' // candidates: the portal's menu has more links that match, and isPuzzleLink sorts them out
const LABEL_STYLE = 'font-size: 10px; text-align: center; color: #666; font-style: italic;'
// A label saying the picture is still to come holds its place in the box; "No preview" has none coming and stays plain.
const PLACEHOLDER_STYLE = `${LABEL_STYLE} box-sizing: border-box; width: ${PREVIEW_PX}px; height: ${PREVIEW_PX}px; display: flex; align-items: center; justify-content: center; padding: 0 4px; background: #f7f7f7; border: 1px dashed #bbb; border-radius: 4px;`

// ---- the preview box ----
const loading = new Set() // the previews still waiting for their picture
const loadingText = () => queue.paused ? 'Waiting – the site is busy' : 'Loading...'
queue.onPause = () => { for (const preview of loading) preview.label.textContent = loadingText() }

function stopLoading (preview, ...words) {
  loading.delete(preview)
  preview.label.replaceChildren(...words)
}

function sayNoPreview (preview) {
  preview.label.style.cssText = LABEL_STYLE
  stopLoading(preview, 'No preview')
}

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
    img.alt = `Preview of ${link.textContent.trim()}` // only once loaded: Chromium draws the alt text of a picture that has not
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

// A Busy label is a button: a click asks for this one picture again, ahead of the links still waiting.
function sayBusy (link, preview) {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = 'Busy – retry'
  button.title = 'Try this picture again'
  button.style.cssText = 'font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline;'
  button.onclick = () => showPreview(link, preview, { rank: CLICKED_RANK, clicked: true })
  stopLoading(preview, button)
}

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
    if (error instanceof BusyError) sayBusy(link, preview)
    else sayNoPreview(preview)
  }
}

// ---- every link is looked up, those on or near the screen first, then the rest in page order ----
const FAR_RANK = 1e9
const CLICKED_RANK = -1 // below every link's rank
const seen = new WeakSet()
let linksSeen = 0

// A puzzle's page is /Raetsel/zeigen.php with an id; the menu's "Rätsel anzeigen" has none, and kommentarezeigen.php and loeserzeigen.php are other pages.
function isPuzzleLink (link) {
  const url = new URL(link.href, location.href)
  return url.pathname.endsWith('/Raetsel/zeigen.php') && Boolean(url.searchParams.get('id'))
}

function isNearScreen (link) {
  const rect = link.getBoundingClientRect()
  return rect.bottom > -NEAR_SCREEN_PX && rect.top < window.innerHeight + NEAR_SCREEN_PX
}

function watch (root) {
  const links = root.matches && root.matches(LINKS) ? [root] : root.querySelectorAll(LINKS)
  for (const link of links) {
    if (seen.has(link)) continue
    seen.add(link)
    if (!isPuzzleLink(link)) continue
    const preview = insertPreview(link)
    if (!preview) continue
    // Measured with this box and the ones before it in place.
    const rank = linksSeen++ + (isNearScreen(link) ? 0 : FAR_RANK)
    showPreview(link, preview, { rank, clicked: false })
  }
}

function init () {
  watch(document)
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) watch(node)
      }
    }
  }).observe(document.body, { childList: true, subtree: true })
  setTimeout(pruneImages, PRUNE_DELAY_MS)
}

onDocumentReady(init)
