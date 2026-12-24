// The pages of site/ in a browser: the details pages' slideshows, the homepage's divider and old addresses, the side menu, and the
// sticker that fits the window with the text scrolling inside it.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { chromiumOnly, useBrowser } from './session.mjs'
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

const scrolled = () => page.evaluate(() => ({ page: Math.round(window.scrollY), text: Math.round(document.querySelector('main').scrollTop) }))
// Each resolves once the page has loaded and the text has stood still for 100 ms: past `from` px, or at `at` px.
const textRests = (above, below) => page.waitForFunction(([above, below]) => {
  const main = document.querySelector('main')
  const { scrollTop: now } = main
  const rested = document.readyState === 'complete' && now === Number(main.dataset.last ?? -1)
  main.dataset.last = String(now)
  return rested && now > above && now < below
}, [above, below], { polling: 100 })
const textPast = (from) => textRests(from, 1e9)
const rests = (at) => textRests(at - 1.01, at + 1.01)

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

  it('stays in view beside a long page that scrolls, all of it in reach in a window shorter than it is', async () => {
    await openPage('pen-tool-extras.html', { width: 1280, height: 520 })
    const before = await menuBox()
    await page.evaluate(() => { document.querySelector('main').scrollTop = 1000 })
    assert.deepEqual(await menuBox(), before)
    assert.ok(before.y >= 0 && before.y + before.height <= 520, JSON.stringify(before))
    const last = page.locator('.menu .item').last()
    await last.scrollIntoViewIfNeeded()
    const box = await last.boundingBox()
    assert.ok(box.y >= before.y && box.y + box.height <= before.y + before.height, JSON.stringify(box))
    assert.equal((await scrolled()).text, 1000)
  })

  it('stays in view in a window too short for the sticker, where the whole page scrolls', async () => {
    await openPage('pen-tool-extras.html', { width: 1280, height: 400 })
    await page.evaluate(() => window.scrollTo(0, 1000))
    const { y, height } = await menuBox()
    assert.deepEqual([y, height], [0, 400])
    assert.deepEqual(await scrolled(), { page: 1000, text: 0 })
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

describe('the sticker', { concurrency: false }, () => {
  after(() => page.setViewportSize(DEFAULT_VIEWPORT))
  const LONG = 'pen-tool-extras.html'
  const WIDE = { width: 1366, height: 900 }
  const NARROW = { width: 700, height: 900 }
  // Every page with a side menu; the others only forward.
  const files = readdirSync(new URL('site/', ROOT)).filter((file) => file.endsWith('.html') && readFileSync(new URL(`site/${file}`, ROOT), 'utf8').includes('<!-- menu -->'))

  for (const viewport of [WIDE, { width: 1920, height: 1080 }, { width: 1000, height: 700 }]) {
    it(`fits a ${viewport.width}x${viewport.height} window on every page, and all of the text is in reach inside it`, async () => {
      assert.ok(files.length > publishedScriptFiles().length, `only ${files}`)
      for (const file of files) {
        await openPage(file, viewport)
        const seen = await page.evaluate(() => {
          const main = document.querySelector('main')
          main.scrollTop = main.scrollHeight
          window.scrollTo(0, document.documentElement.scrollHeight)
          const { left, top, bottom, right } = document.querySelector('.page').getBoundingClientRect()
          const padding = parseFloat(window.getComputedStyle(document.body).paddingTop)
          return { page: window.scrollY, gaps: [top, window.innerHeight - bottom].map((gap) => gap - padding), sides: left >= padding && window.innerWidth - right >= padding, end: main.querySelector('footer').getBoundingClientRect().bottom <= main.getBoundingClientRect().bottom, sideways: main.scrollWidth - main.clientWidth }
        })
        assert.deepEqual(seen, { page: 0, gaps: [0, 0], sides: true, end: true, sideways: 0 }, file)
      }
    })
  }

  it('keeps the box of the text, its scrollbar with it, off the rounded corners', async () => {
    await openPage(LONG, WIDE)
    const out = await page.evaluate(() => {
      const sticker = document.querySelector('.page')
      const { borderTopWidth, borderTopRightRadius } = window.getComputedStyle(sticker)
      const edge = parseFloat(borderTopWidth)
      const radius = parseFloat(borderTopRightRadius) - edge
      const [s, m] = [sticker, document.querySelector('main')].map((el) => el.getBoundingClientRect())
      const right = radius - (s.right - edge - m.right)
      return [m.top - s.top - edge, s.bottom - edge - m.bottom].map((gap) => Math.hypot(right, radius - gap) - radius)
    })
    for (const past of out) assert.ok(past <= 0, `a corner of the text's box is ${past} px past the rounded edge`)
  })

  for (const key of ['Space', 'PageDown', 'End', 'ArrowDown']) {
    it(`${key} scrolls the text of a page just opened, with no ring round it`, async () => {
      await openPage(LONG, WIDE)
      await page.keyboard.press(key)
      await textPast(0)
      assert.equal((await scrolled()).page, 0)
      assert.equal(await page.locator('main').evaluate((el) => window.getComputedStyle(el).outlineStyle), 'none')
    })
  }

  it('Tab on a page just opened still starts at the menu', async () => {
    await openPage(LONG, WIDE)
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.className), 'brand')
  })

  it('a link to a heading lands on it, and the keys scroll on from there', async () => {
    await openPage('index.html', { width: 1366, height: 600 })
    await page.goto(`${siteAddress('troubleshooting.html')}#stopped`, { waitUntil: 'load' })
    const gap = await page.evaluate(() => document.querySelector('#stopped').getBoundingClientRect().top - document.querySelector('main').getBoundingClientRect().top)
    assert.ok(Math.abs(gap) <= 1, `the heading is ${gap} px below the top of the text`)
    const { text } = await scrolled()
    await page.keyboard.press('ArrowDown')
    await textPast(text)
  })

  for (const hash of ['', '#stopped']) {
    it(`Back and a reload return to where the text of a page opened ${hash ? 'at a heading' : 'at the top'} was left`, async () => {
      await openPage('index.html', { width: 1366, height: 600 })
      await page.goto(`${siteAddress('troubleshooting.html')}${hash}`, { waitUntil: 'load' })
      const { text: opened } = await scrolled()
      await page.keyboard.press('PageDown')
      await textPast(opened)
      const { text: left } = await scrolled()
      await page.click('.menu .item[href="text-anywhere.html"]')
      await page.waitForURL(siteAddress('text-anywhere.html'))
      await page.goBack({ waitUntil: 'load' })
      await rests(left)
      await page.reload({ waitUntil: 'load' })
      await rests(left)
    })
  }

  // As the changelog's filters do: build-site.js writes that page, so its listener is played here on another one.
  for (const start of ['part way down', 'at the top']) {
    it(`a filter of a page ${start} leaves the text where it is, and Back returns there`, async () => {
      await openPage(LONG, WIDE)
      await page.evaluate(() => {
        const filter = () => { /** @type {HTMLElement} */ (document.querySelector('.slideshow')).hidden = window.location.hash !== '' }
        document.head.append(Object.assign(document.createElement('style'), { textContent: '.details .slideshow[hidden] { display: none }' }))
        // Ahead of scroll.js's listener, as the changelog's is.
        window.addEventListener('hashchange', filter, true)
      })
      if (start === 'part way down') {
        await page.keyboard.press('PageDown')
        await textPast(0)
      }
      const { text: left } = await scrolled()
      await page.evaluate(() => { window.location.hash = '#filter' })
      await page.waitForFunction(() => document.querySelector('.slideshow').matches('[hidden]'))
      await rests(left)
      await page.keyboard.press(left ? 'Home' : 'PageDown')
      await (left ? rests(0) : textPast(0))
      await page.goBack()
      await page.waitForFunction(() => !document.querySelector('.slideshow').matches('[hidden]'))
      await rests(left)
    })
  }

  it('a menu link followed while the text still moves leaves its place for Back', async () => {
    await openPage(LONG, WIDE)
    await page.keyboard.press('End')
    await page.waitForFunction(() => document.querySelector('main').scrollTop > 100)
    await page.locator('.menu .item[href="text-anywhere.html"]').evaluate((/** @type {HTMLElement} */ link) => link.click())
    await page.waitForURL(siteAddress('text-anywhere.html'))
    await page.goBack({ waitUntil: 'load' })
    await textPast(99)
  })

  // Back to a page left part way down, with its pictures held so that its load waits: `during` runs before the load. Returns where it was left.
  const backBeforeLoad = async (during) => {
    await openPage(LONG, WIDE)
    await page.keyboard.press('PageDown')
    await textPast(0)
    const { text: left } = await scrolled()
    await page.click('.menu .item[href="penpa-redirect.html"]')
    await page.waitForURL(siteAddress('penpa-redirect.html'))
    let release
    const held = new Promise((resolve) => { release = resolve })
    const pictures = /\.(png|webp)$/
    await page.route(pictures, async (route) => { await held; await route.continue() })
    try {
      await page.goBack({ waitUntil: 'commit' })
      await page.waitForFunction(() => document.querySelector('main')?.tabIndex === -1)
      assert.equal(await page.evaluate(() => document.readyState), 'interactive')
      await during(left)
    } finally {
      release()
      await page.waitForLoadState('load')
      await page.unroute(pictures)
    }
    return left
  }

  const HELD = chromiumOnly('Playwright holds no picture of a page opened from disk in Firefox')
  it('Back shows the place before the pictures have loaded', HELD, async () => {
    await backBeforeLoad(async (left) => {
      const { text } = await scrolled()
      // The fonts may still move it by a line or two.
      assert.ok(Math.abs(text - left) < 60, `at ${text} px, left at ${left} px`)
    })
  })

  it('a reader who scrolls before the pictures have loaded is left alone', HELD, async () => {
    await backBeforeLoad(async () => {
      await page.keyboard.press('Home')
      await page.waitForFunction(() => document.querySelector('main').scrollTop === 0)
    })
    await rests(0)
  })

  it('the wheel over the menu and over the stripes scrolls the text', async () => {
    await openPage(LONG, WIDE)
    for (const [x, y] of [[200, 700], [700, 8]]) {
      const { text } = await scrolled()
      await page.mouse.move(x, y)
      await page.mouse.wheel(0, 200)
      await textPast(text)
    }
  })

  it('a menu longer than the window scrolls by itself, by the wheel and by the keys once it has the focus', async () => {
    await openPage(LONG, { width: 1280, height: 520 })
    const menuPast = (from) => page.waitForFunction((from) => document.querySelector('.menu-stay').scrollTop > from, from)
    await page.mouse.move(200, 200)
    await page.mouse.wheel(0, 60)
    await menuPast(0)
    await page.locator('.menu .item').nth(3).focus()
    const from = await page.locator('.menu-stay').evaluate((el) => el.scrollTop)
    await page.keyboard.press('ArrowDown')
    await menuPast(from)
    assert.equal((await scrolled()).text, 0)
  })

  it('a scroll key leaves the focus on the menu link that has it', async () => {
    await openPage(LONG, WIDE)
    const link = page.locator('.menu .item').nth(2)
    await link.focus()
    await page.keyboard.press('PageDown')
    await textPast(0)
    assert.equal(await link.evaluate((el) => el === document.activeElement), true)
  })

  it("Space on a slideshow's button steps it and leaves the text where it is", async () => {
    await openPage(LONG, WIDE)
    await page.locator('.slideshow .next').first().focus()
    await page.keyboard.press('Space')
    await page.waitForFunction(() => document.querySelector('.slide-count').textContent.startsWith('2 /'))
    assert.equal((await scrolled()).text, 0)
  })

  for (const [from, to] of [[WIDE, NARROW], [NARROW, WIDE]]) {
    it(`a window that goes from ${from.width} to ${to.width} px wide keeps the part being read in view`, async () => {
      await openPage(LONG, from)
      const heading = page.locator('main h2').nth(1)
      await heading.evaluate((el) => new Promise((resolve) => {
        window.addEventListener('scrollend', resolve, { once: true, capture: true })
        el.scrollIntoView()
      }))
      await page.setViewportSize(to)
      await page.waitForFunction((height) => {
        const { top } = document.querySelectorAll('main h2')[1].getBoundingClientRect()
        return top >= -1 && top < height
      }, to.height)
    })
  }

  it('the menu link to the page it is on opens it at the top', async () => {
    await openPage(LONG, WIDE)
    await page.keyboard.press('PageDown')
    await textPast(0)
    await page.click(`.menu .item[href="${LONG}"]`)
    await rests(0)
  })

  it('in a narrow window the whole page scrolls, by the keys too', async () => {
    await openPage(LONG, NARROW)
    await page.keyboard.press('PageDown')
    await page.waitForFunction(() => window.scrollY > 0)
    assert.equal((await scrolled()).text, 0)
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.className), 'brand')
  })

  it('prints the whole page, not one window of it', async () => {
    await openPage(LONG, WIDE)
    await page.emulateMedia({ media: 'print' })
    try {
      const { shown, whole } = await page.locator('main').evaluate((el) => ({ shown: el.clientHeight, whole: el.scrollHeight }))
      assert.ok(whole > WIDE.height, `the page is ${whole} px tall`)
      assert.equal(shown, whole)
    } finally {
      await page.emulateMedia({ media: null })
    }
  })
})
