/* eslint-env browser */
import { inBrowser, launch } from '../../lib/boot.js'

const FORK_URL = 'https://chinstrap45.github.io/penpa-edit/'
// Where links are sent. The dev copy's is the fork's dev site: build-site.js rewrites this line.
const TARGET_URL = FORK_URL
// Penpa+, Zach Wegner's copy of it, and the fork itself, which only the dev copy's header matches.
const SOURCE_URLS = ['https://swaroopg92.github.io/penpa-edit/', 'https://zwegner.github.io/penpa-edit/', FORK_URL]

/** @param {string} href @returns {string | null} the address the link opens at, or null when it stays */
function targetOf (href) {
  // The added `/` takes in the target's own address without its last one.
  if ((href.split(/[?#]/)[0] + '/').startsWith(TARGET_URL)) return null
  const source = SOURCE_URLS.find((url) => href.startsWith(url))
  if (!source) return null
  const tail = href.slice(source.length)
  const data = tail.replace(/^[^?#]*/, '')
  const parts = data.split(/[?#&]/)
  // The fork's Penpa+ button adds `ui=penpa` to the link it sends to Penpa+. Without this check that link would be sent straight back.
  if (parts.includes('ui=penpa')) return null
  // A solve link says `m=solve` in its query or its # data. It opens on solve.html whatever page it named.
  return TARGET_URL + (parts.includes('m=solve') ? 'solve.html' + data : tail)
}

launch('penpa-redirect', () => inBrowser(() => {
  const target = targetOf(location.href)
  // `replace`, so Back does not return to the link and loop.
  if (target) location.replace(target)
}), { alone: true }) // It leaves the page before anything can be looked for, and two copies do the same thing (ADR 0016).
