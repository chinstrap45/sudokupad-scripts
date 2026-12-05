// More profiles than the dialog's list and a short window's menu have room for.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { dragProfileRow, dragProfileRowToEnd, EDITOR, group, MAX_PROFILES, MENU, menuTick, ODD_EVEN, openEditorOn, openMenuOn, openSession, PROFILE_LIST, PROFILE_ROWS, ROW_CORNER, savedProfiles, tools, watch } from './color-by-digit-fixtures.mjs'
import { closeDialogWith } from '../settings.mjs'
import { settle } from '../settle.mjs'
import { middleOf } from '../input.mjs'
import { scriptSource, useBrowser } from '../session.mjs'

const script = scriptSource('color-by-digit.user.js')
const browser = useBrowser()

const profiles = (count) => Array.from({ length: count }, (_, i) => ({ name: `P${i}`, groups: i % 2 ? ODD_EVEN : [group('3', ['1'])] }))
const names = (count) => profiles(count).map((profile) => profile.name)
const NEW_PROFILE = `${EDITOR} button[data-act=new-profile]`
// About four and a half rows below the list.
const FAR_BELOW_PX = 150

// Whether row `index` of the list lies whole inside it.
const rowShown = (p, index) => p.evaluate(([list, rows, at]) => {
  const outer = document.querySelector(list).getBoundingClientRect()
  const row = document.querySelectorAll(rows)[at].getBoundingClientRect()
  return row.top >= outer.top - 0.5 && row.bottom <= outer.bottom + 0.5
}, /** @type {const} */ ([PROFILE_LIST, PROFILE_ROWS, index]))
const listOn = (p) => p.locator(PROFILE_LIST).evaluate((el) => ({ top: el.scrollTop, client: el.clientHeight, full: el.scrollHeight }))
const setListTop = (p, top) => p.locator(PROFILE_LIST).evaluate((el, to) => { el.scrollTop = to }, top)
const heightsOn = (p) => p.evaluate(([editor, list]) => ({
  dialog: document.querySelector(editor).closest('.dialog').getBoundingClientRect().height,
  list: document.querySelector(list).getBoundingClientRect().height
}), /** @type {const} */ ([EDITOR, PROFILE_LIST]))

describe('the dialog with more profiles than its list shows', { concurrency: false }, () => {
  let context, p, errors, t
  const open = (saved) => openSession(browser(), script, { saved: savedProfiles(saved), contextOptions: { viewport: { width: 1200, height: 900 } } })
  before(async () => {
    ({ context, p, errors } = await open({ profiles: profiles(MAX_PROFILES - 1), active: 14 }))
    t = tools(p)
  })
  after(async () => { await context?.close() })

  it('the list is as tall as with six and scrolls, so the dialog is no taller', async () => {
    const six = await open({ profiles: profiles(6), active: 0 })
    let small
    try {
      await openEditorOn(six.p)
      small = await heightsOn(six.p)
      const list = await listOn(six.p)
      assert.equal(list.full, list.client, 'six rows need no scroll')
    } finally { await six.context.close() }
    await openEditorOn(p)
    assert.deepEqual(await heightsOn(p), small)
    const list = await listOn(p)
    assert.ok(list.full > list.client, JSON.stringify(list))
  })

  it('opening shows the selected row', async () => {
    assert.equal(await t.selectedRow(), 14)
    assert.equal(await rowShown(p, 14), true)
    assert.equal(await rowShown(p, 0), false)
  })

  it('an edit of the groups leaves the list where it was scrolled', async () => {
    await setListTop(p, 40)
    await p.click(`${EDITOR} [data-act=digit][data-digit="3"]`)
    assert.equal((await listOn(p)).top, 40)
  })

  it('the arrow keys scroll the row they select into view, wrapping to the first and back to the last', async () => {
    await p.locator(`${PROFILE_ROWS}`).nth(14).focus()
    for (let i = 15; i < MAX_PROFILES - 1; i++) await p.keyboard.press('ArrowDown')
    assert.equal(await rowShown(p, MAX_PROFILES - 2), true)
    await p.keyboard.press('ArrowDown')
    assert.equal(await t.selectedRow(), 0)
    assert.equal(await rowShown(p, 0), true)
    await p.keyboard.press('ArrowUp')
    assert.equal(await rowShown(p, MAX_PROFILES - 2), true)
  })

  it('Move up scrolls the selected row back into view', async () => {
    await setListTop(p, 0)
    await p.click(`${EDITOR} button[data-act=move][data-step="-1"]`)
    assert.equal(await t.selectedRow(), MAX_PROFILES - 3)
    assert.equal(await rowShown(p, MAX_PROFILES - 3), true)
  })

  it('+ New profile shows the new row, and the twentieth disables it and says why', async () => {
    await setListTop(p, 0)
    assert.equal(await p.locator(`${EDITOR} [data-role=full-note]`).count(), 0)
    await p.click(NEW_PROFILE)
    assert.equal(await t.selectedRow(), MAX_PROFILES - 1)
    assert.equal(await rowShown(p, MAX_PROFILES - 1), true)
    assert.equal(await p.locator(NEW_PROFILE).isDisabled(), true)
    assert.match(await p.locator(`${EDITOR} [data-role=full-note]`).innerText(), new RegExp(`${MAX_PROFILES} profiles is the most`))
    await closeDialogWith(p, 'Cancel', EDITOR)
  })

  it('a drag held below the list scrolls it, and drops the first row in the last place, in view', async () => {
    await openEditorOn(p)
    await setListTop(p, 0)
    const { full } = await listOn(p)
    await dragProfileRowToEnd(p, 0, 'bottom', { release: false })
    assert.equal((await listOn(p)).full, full, 'the held row adds nothing to scroll to')
    await p.mouse.up()
    const moved = [...names(MAX_PROFILES - 1).slice(1), 'P0']
    assert.deepEqual(await settle(t.rowNames, moved), moved)
    assert.equal(await rowShown(p, MAX_PROFILES - 2), true)
  })

  it('a drag held above the list scrolls it, and drops the last row in the first place, in view', async () => {
    await dragProfileRowToEnd(p, MAX_PROFILES - 2, 'top')
    assert.deepEqual(await settle(t.rowNames, names(MAX_PROFILES - 1)), names(MAX_PROFILES - 1))
    assert.equal(await rowShown(p, 0), true)
  })

  // Released at once, far below the list, the row lands in a place the list has not scrolled to yet.
  it('a row dropped out of view is scrolled into view', async () => {
    await setListTop(p, 0)
    const [x, y] = middleOf(await p.locator(`${PROFILE_ROWS} [data-role=handle]`).nth(0).boundingBox())
    const list = await p.locator(PROFILE_LIST).boundingBox()
    const [dragged] = await t.rowNames()
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x, list.y + list.height + FAR_BELOW_PX)
    await p.mouse.up()
    const at = (await t.rowNames()).indexOf(dragged)
    assert.ok(at > 5 && at < MAX_PROFILES - 2, `${dragged} landed at ${at}`)
    assert.equal(await rowShown(p, at), true)
  })

  it('the fixtures\' drag takes a row between places the list cannot show at once', async () => {
    for (const [from, to] of [[0, 15], [17, 2]]) {
      const want = await t.rowNames()
      want.splice(to, 0, ...want.splice(from, 1))
      await dragProfileRow(p, from, to)
      assert.deepEqual(await settle(t.rowNames, want), want, `${from} to ${to}`)
    }
  })

  it('a cancelled drag shows the row back in its place', async () => {
    await setListTop(p, 0)
    const names = await t.rowNames()
    await dragProfileRowToEnd(p, 2, 'bottom', { release: false })
    await p.dispatchEvent(`${PROFILE_ROWS}:nth-child(3) [data-role=handle]`, 'pointercancel')
    await p.mouse.up()
    assert.deepEqual(await t.rowNames(), names)
    assert.equal(await rowShown(p, 2), true)
  })

  it('the wheel scrolls the list under a held row, which drops where the pointer then is', async () => {
    await setListTop(p, 0)
    const [x, y] = middleOf(await p.locator(`${PROFILE_ROWS} [data-role=handle]`).nth(2).boundingBox())
    const dragged = (await t.rowNames())[2]
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x, y + 1)
    await p.mouse.wheel(0, 64)
    assert.equal(await settle(async () => (await listOn(p)).top, 64), 64)
    await p.mouse.up()
    // Two rows of 32px each went by under the pointer.
    assert.equal(await settle(async () => (await t.rowNames()).indexOf(dragged), 4), 4)
    await closeDialogWith(p, 'Cancel', EDITOR)
    assert.deepEqual(errors, [])
  })

  it('a dialog closed under a held row leaves no scroll loop running', async () => {
    await openEditorOn(p)
    await p.evaluate(() => {
      const page = /** @type {any} */ (window)
      const request = window.requestAnimationFrame
      page.frames_ = 0
      window.requestAnimationFrame = (callback) => { page.frames_++; return request.call(window, callback) }
    })
    const frames = () => p.evaluate(() => /** @type {any} */ (window).frames_)
    await dragProfileRowToEnd(p, 0, 'bottom', { release: false })
    await p.keyboard.press('Escape')
    await p.locator(EDITOR).waitFor({ state: 'detached' })
    await p.mouse.up()
    const seen = await watch(frames)
    assert.ok(seen[seen.length - 1] - seen[0] <= 1, JSON.stringify(seen))
  })

  it('a saved twentieth profile is kept and picked from the pulldown', async () => {
    await openEditorOn(p)
    await p.click(NEW_PROFILE)
    await p.selectOption(`${EDITOR} select[data-role=cell-profile]`, String(MAX_PROFILES - 1))
    await p.click(`${PROFILE_ROWS}:nth-child(${MAX_PROFILES})`, ROW_CORNER)
    await closeDialogWith(p, 'Save', EDITOR)
    assert.equal(await settle(async () => (await t.getState()).profiles.length, MAX_PROFILES), MAX_PROFILES)
    assert.equal((await t.getState()).active, MAX_PROFILES - 1)
  })
})

// The menu's parts against the window, and where its rows are scrolled to.
const menuOn = (p) => p.locator(MENU).evaluate((menu) => {
  const box = (selector) => menu.querySelector(selector).getBoundingClientRect()
  const within = (r) => r.top >= 0 && r.bottom <= window.innerHeight
  const rows = menu.querySelector('[data-role="menu-rows"]')
  return {
    menu: within(menu.getBoundingClientRect()),
    menuScrolls: menu.scrollHeight > menu.clientHeight,
    ticks: within(box('[data-role="tick-row"]')),
    edit: within(box('[data-act="edit"]')),
    top: rows.scrollTop,
    rowsScroll: rows.scrollHeight > rows.clientHeight
  }
})

for (const [kind, digitActive] of [['one pick a row', undefined], ['a Cell and a Digit dot a row', 1]]) {
  describe(`the profile menu with twenty profiles in a short window, ${kind}`, { concurrency: false }, () => {
    let context, p, errors, t
    before(async () => {
      ({ context, p, errors } = await openSession(browser(), script, { saved: savedProfiles({ profiles: profiles(MAX_PROFILES), active: 0, digitActive }), contextOptions: { viewport: { width: 1024, height: 450 } } }))
      t = tools(p)
      await openMenuOn(p)
    })
    after(async () => { await context?.close() })

    it('fits the window, with the checkboxes and Edit profiles… in view and only the rows scrolling', async () => {
      assert.deepEqual(await menuOn(p), { menu: true, menuScrolls: false, ticks: true, edit: true, top: 0, rowsScroll: true })
    })

    it('the wheel scrolls the rows, and a tick leaves them there', async () => {
      const row = await p.locator(`${MENU} [data-role=menu-row]`).nth(1).boundingBox()
      await p.mouse.move(row.x + row.width / 2, row.y + row.height / 2)
      await p.mouse.wheel(0, 100)
      assert.equal(await settle(async () => (await menuOn(p)).top, 100), 100)
      await p.click(menuTick('digit'))
      assert.deepEqual(await menuOn(p), { menu: true, menuScrolls: false, ticks: true, edit: true, top: 100, rowsScroll: true })
    })

    if (digitActive !== undefined) {
      // Headless Chromium hides scrollbars, so a border stands in for one: it too takes its width off the rows.
      it('with a scrollbar that takes width, the column heads stay over their dots', async () => {
        await p.keyboard.press('Escape')
        await p.addStyleTag({ content: `${MENU} [data-role=menu-rows] { border-right: 15px solid transparent !important }` })
        await openMenuOn(p)
        const off = await p.locator(MENU).evaluate((menu) => {
          const midX = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2 }
          const rows = /** @type {HTMLElement} */ (menu.querySelector('[data-role="menu-rows"]'))
          const dots = [...rows.querySelector('[data-role="menu-row"]').querySelectorAll('[data-role="dot-column"]')]
          return { scrollbar: rows.offsetWidth - rows.clientWidth, apart: [...menu.querySelectorAll('[data-role="column-head"]')].map((head, i) => Math.abs(midX(head) - midX(dots[i]))) }
        })
        assert.equal(off.scrollbar, 15)
        assert.ok(off.apart.every((px) => px < 1), JSON.stringify(off.apart))
      })
    }

    it('the last profile is picked from the scrolled rows', async () => {
      const last = p.locator(digitActive === undefined ? `${MENU} [data-role=menu-row]` : `${MENU} [data-target=cells]`).nth(MAX_PROFILES - 1)
      await last.click()
      assert.equal(await settle(async () => (await t.getState()).active, MAX_PROFILES - 1), MAX_PROFILES - 1)
      assert.deepEqual(errors, [])
    })
  })
}
