// The pages of site/ in a browser: the details pages' slideshows, the homepage's divider and old addresses, and the side menu.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { useBrowser } from './session.mjs'
import { openSitePage, siteAddress } from './site-page.mjs'
import { publishedScriptFiles } from '../script-registry.js'
import { pageOf } from '../site-pages.js'

const ROOT = new URL('../', import.meta.url)
// The slideshows: the heading, the details page, the slideshow's place on it (the main one follows the Install button), and its id in
// site/slideshows.json, which holds the slide count and each picture and caption.
const SOURCE = JSON.parse(readFileSync(new URL('site/slideshows.json', ROOT), 'utf8'))
const slideOf = (slides, i) => [slides.at(i).picture, slides.at(i).caption]
// The checks' view of the slideshow `id`.
const showOf = (id) => {
  const { slides } = SOURCE[id]
  return { slides: slides.length, first: slideOf(slides, 0), second: slideOf(slides, 1), last: slideOf(slides, -1), beforeLast: slideOf(slides, -2) }
}
const SHOWS = [
  { heading: 'Auto Color Cells', details: 'auto-color-cells.html', at: '.actions + .slideshow', id: 'auto-color-cells' },
  { heading: 'Pen Tool Extras', details: 'pen-tool-extras.html', at: '.actions + .slideshow', id: 'pen-tool-extras' },
  { heading: 'Text Anywhere', details: 'text-anywhere.html', at: '.actions + .slideshow', id: 'text-anywhere' },
  { heading: 'Adjustable Grid Labels', details: 'adjustable-grid-labels.html', at: '.actions + .slideshow', id: 'adjustable-grid-labels' },
  { heading: 'Penpa+ Redirect', details: 'penpa-redirect.html', at: '.actions + .slideshow', id: 'penpa-redirect' },
  { heading: 'Text Anywhere formatting', details: 'text-anywhere.html', at: 'h2 + .slideshow', id: 'text-anywhere-formatting' }
]

const DEFAULT_VIEWPORT = { width: 1280, height: 720 }
const browser = useBrowser()
let page, made
// The one page every check uses, made by the first suite's `before`. A `before` at the top of the file would not wait for
// useBrowser's: node:test starts a file's top-level hooks together, and the browser would not exist yet.
const sitePage = () => (made ??= (async () => {
  ({ p: page } = await openSitePage(browser(), 'index.html', { viewport: DEFAULT_VIEWPORT }))
})())

const shown = (root) => page.evaluate((root) => {
  const show = document.querySelector(root)
  const current = [...show.querySelectorAll('.slide.current')]
  return {
    count: show.querySelector('.slide-count').textContent,
    captions: [...show.querySelectorAll('.slide-caption.current')].map((c) => c.textContent),
    pictures: current.map((i) => i.src.replace(/^.*\/|\?.*$/g, '')),
    visible: [...show.querySelectorAll('.slide')].filter((i) => window.getComputedStyle(i).visibility === 'visible').length
  }
}, root)
const at = (n, /** @type {string[]} */ [picture, caption], slides) => ({ count: `${n} / ${slides}`, captions: [caption], pictures: [picture], visible: 1 })

// Each slide's gap to the frame's inside edge on all four sides, and the frame's inset (.6rem) in px. All slides stack in one cell, so each is measured though only one shows.
const gaps = (root) => page.evaluate((root) => {
  const frame = document.querySelector(`${root} .slide-frame`)
  const f = frame.getBoundingClientRect()
  const gap = (img) => {
    const i = img.getBoundingClientRect()
    return { left: i.left - f.left - frame.clientLeft, right: f.right - i.right - frame.clientLeft, top: i.top - f.top - frame.clientTop, bottom: f.bottom - i.bottom - frame.clientTop }
  }
  return { inset: 0.6 * parseFloat(window.getComputedStyle(document.documentElement).fontSize), gaps: [...frame.querySelectorAll('.slide')].map(gap) }
}, root)
const sizes = (root) => page.evaluate((root) => [...document.querySelectorAll(`${root} .slide`)].map((i) => ({ shown: i.getBoundingClientRect().width, own: Number(i.getAttribute('width')) })), root)
const openDetails = async (show, width, height) => {
  await sitePage()
  await page.setViewportSize({ width, height })
  await page.goto(siteAddress(show.details), { waitUntil: 'load' })
  await page.waitForFunction(() => [...document.images].every((i) => i.complete))
}

for (const show of SHOWS) {
  for (const [width, height] of [[1280, 720], [1600, 900]]) {
    describe(`${show.heading}'s details page at ${width}x${height}`, () => {
      after(() => page.setViewportSize(DEFAULT_VIEWPORT))
      // A slide of another shape would sit off the inset at the top, so every slide of a show must share one size.
      it('every slide fills its frame to the inset at the top and bottom, and is centered in it', async () => {
        await openDetails(show, width, height)
        const { inset, gaps: all } = await gaps(show.at)
        assert.equal(all.length, showOf(show.id).slides)
        for (const g of all) {
          for (const side of ['top', 'bottom']) assert.ok(Math.abs(g[side] - inset) <= 1, `${side} gap ${g[side]} px, want ${inset} px: ${JSON.stringify(g)}`)
          assert.ok(Math.abs(g.left - g.right) <= 1 && g.left >= inset - 1, `not centered: ${JSON.stringify(g)}`)
        }
      })
      it('no slide is shown wider than its own width', async () => {
        await openDetails(show, width, height)
        for (const { shown, own } of await sizes(show.at)) assert.ok(shown <= own + 1, `slide shown ${shown} px wide, its own width is ${own} px`)
      })
    })
  }
}

for (const show of SHOWS) {
  const { at: root, details: file, heading } = show
  const here = showOf(show.id)
  describe(`${heading} slideshow on ${file}`, { concurrency: false }, () => {
    before(async () => {
      await sitePage()
      await page.goto(siteAddress(file), { waitUntil: 'load' })
    })

    it('starts on slide 1 with its caption, the buttons are labelled with the slideshow name and a step announces its caption', async () => {
      assert.deepEqual(await shown(root), at(1, here.first, here.slides))
      assert.equal(await page.locator(`${root} button`).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')).join()), `Previous: ${heading},Next: ${heading}`)
      assert.equal(await page.locator(`${root} .slide-captions`).getAttribute('aria-live'), 'polite')
    })

    it('Next steps picture, caption and counter forward, and wraps from the last slide to the first', async () => {
      await page.click(`${root} .next`)
      assert.deepEqual(await shown(root), at(2, here.second, here.slides))
      for (let i = 3; i <= here.slides; i++) await page.click(`${root} .next`)
      assert.deepEqual(await shown(root), at(here.slides, here.last, here.slides))
      await page.click(`${root} .next`)
      assert.deepEqual(await shown(root), at(1, here.first, here.slides))
    })

    it('Previous wraps from the first slide to the last, and steps back from there', async () => {
      await page.click(`${root} .prev`)
      assert.deepEqual(await shown(root), at(here.slides, here.last, here.slides))
      await page.click(`${root} .prev`)
      assert.deepEqual(await shown(root), at(here.slides - 1, here.beforeLast, here.slides))
    })

    it('has a pager on each slideshow of the page', async () => {
      assert.equal(await page.locator('.slide-pager').count(), SHOWS.filter((other) => other.details === file).length)
    })
  })
}

const openPage = async (file, viewport = DEFAULT_VIEWPORT) => {
  await sitePage()
  await page.setViewportSize(viewport)
  await page.goto(siteAddress(file), { waitUntil: 'load' })
}

// Every picture frame of a details page, a slideshow's and a single picture's (#1939: at their own size some filled the window).
describe('the pictures of the details pages', { concurrency: false }, () => {
  after(() => page.setViewportSize(DEFAULT_VIEWPORT))
  const LIMIT_REM = 24
  const framesOf = async (file, viewport) => {
    await openPage(file, viewport)
    return page.evaluate(() => {
      const box = (el) => { const { left, right, width, height } = el.getBoundingClientRect(); return { left, right, width, height } }
      const main = document.querySelector('main')
      const { paddingLeft, paddingRight } = window.getComputedStyle(main)
      return {
        rem: parseFloat(window.getComputedStyle(document.documentElement).fontSize),
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        column: { left: box(main).left + parseFloat(paddingLeft), right: box(main).right - parseFloat(paddingRight) },
        frames: [...document.querySelectorAll('.slide-frame')].map((frame) => ({ ...box(frame), pictures: [...frame.querySelectorAll('img')].map((img) => ({ ...box(img), shape: img.naturalWidth / img.naturalHeight })) }))
      }
    })
  }
  for (const file of publishedScriptFiles().map(pageOf)) {
    it(`${file}: no picture is taller than ${LIMIT_REM}rem or out of shape, and each is centered in a frame as wide as the text`, async () => {
      const { rem, column, frames } = await framesOf(file, { width: 1366, height: 900 })
      assert.ok(frames.length > 0, 'the page has no picture')
      for (const { left, right, pictures } of frames) {
        assert.ok(Math.abs(left - column.left) <= 1 && Math.abs(right - column.right) <= 1, `the frame spans ${left} to ${right} px, the text column ${column.left} to ${column.right} px`)
        for (const picture of pictures) {
          assert.ok(picture.height > 0 && picture.height <= LIMIT_REM * rem + 1, `a picture is ${picture.height} px tall, the limit is ${LIMIT_REM * rem} px`)
          assert.ok(Math.abs(picture.width - picture.height * picture.shape) <= 2, `a picture is ${picture.width} x ${picture.height} px, its own shape is ${picture.shape}`)
          assert.ok(Math.abs((picture.left - left) - (right - picture.right)) <= 1, `a picture is ${picture.left - left} px from its frame's left and ${right - picture.right} px from its right`)
        }
      }
    })
    it(`${file}: does not scroll sideways in a narrow window`, async () => {
      for (const width of [500, 360]) assert.equal((await framesOf(file, { width, height: 900 })).sideways, 0, `at ${width} px`)
    })
  }
})

describe('the homepage divider', { concurrency: false }, () => {
  // Where the second picture starts and where the bar stands, in percent of the picture's width, as the browser draws them.
  const drawn = () => page.evaluate(() => {
    const compare = document.querySelector('.compare').getBoundingClientRect()
    const bar = document.querySelector('.compare .bar').getBoundingClientRect()
    const clip = window.getComputedStyle(document.querySelector('.compare .with')).clipPath
    return { picture: Math.round(parseFloat(clip.match(/([\d.]+)%\)$/)[1])), bar: Math.round(100 * (bar.x + bar.width / 2 - compare.x) / compare.width) }
  })
  before(() => openPage('index.html'))

  it('starts left of the middle, both pictures loaded', async () => {
    const start = await drawn()
    assert.equal(start.bar, start.picture)
    assert.ok(start.picture > 0 && start.picture < 50, `starts at ${start.picture}%`)
    assert.deepEqual(await page.locator('.compare img').evaluateAll((all) => all.map((/** @type {HTMLImageElement} */ img) => img.naturalWidth)), [1440, 1440])
  })

  it('follows a drag of the mouse', async () => {
    const box = await page.locator('.compare').boundingBox()
    const { picture } = await drawn()
    const y = box.y + box.height / 3
    await page.mouse.move(box.x + box.width * picture / 100, y)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.75, y, { steps: 8 })
    await page.mouse.up()
    const after = await drawn()
    assert.equal(after.bar, after.picture)
    assert.ok(Math.abs(after.picture - 75) <= 2, `at ${after.picture}% after a drag to 75%`)
  })

  it('moves by the arrow keys once Tab reaches it', async () => {
    await openPage('index.html')
    const { picture } = await drawn()
    await page.locator('.menu a').last().focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    assert.deepEqual(await drawn(), { picture: picture + 2, bar: picture + 2 })
    await page.keyboard.press('ArrowLeft')
    assert.deepEqual(await drawn(), { picture: picture + 1, bar: picture + 1 })
  })
})

describe("the homepage's old addresses", () => {
  for (const script of ['puzzle-history', 'penpa-redirect']) {
    it(`#${script} leads to that script's page`, async () => {
      await openPage('troubleshooting.html')
      await page.goto(`${siteAddress('index.html')}#${script}`)
      await page.waitForURL(siteAddress(`${script}.html`))
    })
  }
})

describe('the side menu', { concurrency: false }, () => {
  after(() => page.setViewportSize(DEFAULT_VIEWPORT))
  const menuBox = () => page.locator('.menu-stay').boundingBox()

  it('reaches every script by one click, and marks the page it is on', async () => {
    await openPage('index.html')
    const items = await page.locator('.menu .box .item').evaluateAll((all) => all.map((a) => [a.getAttribute('href'), a.textContent]))
    assert.equal(items.length, publishedScriptFiles().length)
    for (const [href, name] of items) {
      await page.click(`.menu .item[href="${href}"]`)
      await page.waitForURL(siteAddress(href))
      assert.equal(await page.locator('h1').textContent(), name)
      assert.deepEqual(await page.locator('.menu [aria-current="page"]').allTextContents(), [name])
    }
  })

  it('stays in view beside a long page that scrolls, all of it in reach in a short window', async () => {
    await openPage('pen-tool-extras.html', { width: 1280, height: 400 })
    await page.evaluate(() => window.scrollTo(0, 1000))
    const { y, height } = await menuBox()
    assert.deepEqual([y, height], [0, 400])
    const last = page.locator('.menu .item').last()
    await last.scrollIntoViewIfNeeded()
    const box = await last.boundingBox()
    assert.ok(box.y >= 0 && box.y + box.height <= 400, JSON.stringify(box))
    assert.equal(await page.evaluate(() => window.scrollY), 1000)
  })

  it('goes above the page in a narrow window', async () => {
    await openPage('pen-tool-extras.html', { width: 800, height: 900 })
    const menu = await menuBox()
    const main = await page.locator('main').boundingBox()
    assert.ok(menu.y + menu.height <= main.y + 1, `menu ends at ${menu.y + menu.height}, the page starts at ${main.y}`)
  })

  for (const width of [1600, 1280, 940, 800, 500]) {
    it(`cuts no name off and does not widen the page at ${width} px`, async () => {
      await openPage('logic-masters-puzzle-preview.html', { width, height: 900 })
      const cut = await page.locator('.menu a').evaluateAll((all) => {
        const menu = document.querySelector('.menu').getBoundingClientRect()
        return all.filter((a) => {
          const text = document.createRange()
          text.selectNodeContents(a)
          const [t, box] = [text.getBoundingClientRect(), a.getBoundingClientRect()]
          return t.right > box.right + 1 || t.bottom > box.bottom + 1 || box.right > menu.right
        }).map((a) => a.textContent)
      })
      assert.deepEqual(cut, [])
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'the page scrolls sideways')
    })
  }
})
