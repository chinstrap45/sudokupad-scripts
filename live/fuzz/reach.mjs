// How the fuzz reaches a target (a selector) as a player does: where the target can be pressed now when something covers it, it lies past the window's edge or it moves, and whether the press landed.
// Loads no Playwright, so `reach.test.mjs` runs it on a fake page in `npm test`.
import { noteDrop } from './note-drop.mjs'

/** @typedef {[x: number, y: number]} Point */

export const MOVE_TRIES = 4
// How long an act's result is looked for before the target's place is read again.
export const MOVE_LOOK_MS = 500
// How long a target that stayed put is given to show what its act shows, the look above not counted: a dialog after its button's press, a control after the hover of its pane.
export const DIALOG_OPENS_MS = 30000
export const HOVER_SHOWS_MS = 2000
const ATTACHED_MS = 2000
const CLEAR_TRIES = 4
// Fractions of the part of a target that lies in the window, at which it is tried for a point that nothing covers.
const FRACTIONS = [0.5, 0.35, 0.65, 0.2, 0.8, 0.08, 0.92]
// Fractions of a button's box: its centre, and where `buttonPoint` presses (the Auto Color Cells hold, clear of the arrow).
const PRESS_POINTS = [[0.5, 0.5], [0.3, 0.6]]

// Runs in the page. null for a target that is not laid out; else whether it is `shown`, the `middle` of its box, and `point`, the place nearest the middle of its part in the window where it is the topmost
// element (null when there is none, and `underNote` says whether that is because notes cover the part in the window; any other cover is a script's fault). `offset` is `point` from the corner Playwright counts a click's position from.
const READ_TARGET = (el, [fractions, layer]) => {
  if (el.getClientRects().length === 0) return null
  const box = el.getBoundingClientRect()
  const [left, right] = [Math.max(box.left, 0), Math.min(box.right, window.innerWidth)]
  const [top, bottom] = [Math.max(box.top, 0), Math.min(box.bottom, window.innerHeight)]
  const inWindow = right > left && bottom > top
  const tried = inWindow
    ? fractions.flatMap((fx) => fractions.map((fy) => [fx, fy]))
      .sort((a, b) => Math.hypot(a[0] - 0.5, a[1] - 0.5) - Math.hypot(b[0] - 0.5, b[1] - 0.5))
      .map(([fx, fy]) => [left + (right - left) * fx, top + (bottom - top) * fy])
    : []
  const point = tried.find(([x, y]) => el.contains(document.elementFromPoint(x, y))) ?? null
  return {
    shown: el.checkVisibility({ visibilityProperty: true }),
    middle: [box.x + box.width / 2, box.y + box.height / 2],
    point,
    underNote: inWindow && tried.every(([x, y]) => Boolean(document.elementFromPoint(x, y)?.closest(layer))),
    offset: point && { x: point[0] - box.left - el.clientLeft, y: point[1] - box.top - el.clientTop }
  }
}

// Runs in the page. The first button a note (or its handle) covers at a point an action presses, and that note's place; null when none is covered.
// `nudged` are the handles a nudge hides: the pointer's next move brings them back, so one over a button covers it for the press that is coming.
const COVERED_BUTTON_NOTE = ([layer, notes, open, pressPoints, nudged]) => {
  const hiddenAt = (x, y) => [...document.querySelectorAll(nudged)].find((handle) => {
    const b = handle.getBoundingClientRect()
    return x >= b.left && x < b.right && y >= b.top && y < b.bottom
  })
  // The points an action presses on each button: its centre, and the Auto Color Cells hold's (`buttonPoint`), which a note over it only takes (#1015).
  const buttons = [...document.querySelectorAll('button, [id^="control-"]')].flatMap((button) => {
    const box = button.getBoundingClientRect()
    return box.width === 0 || box.height === 0 ? [] : [{ button, points: pressPoints.map(([fx, fy]) => [box.x + box.width * fx, box.y + box.height * fy]) }]
  })
  // Every button's points, so a drop clears the next button a wide note would cover and not only this one (#1060).
  const avoid = buttons.flatMap(({ points }) => points)
  for (const { button, points } of buttons) {
    const [x, y, top] = points
      .map(([px, py]) => [px, py, hiddenAt(px, py) ?? document.elementFromPoint(px, py)])
      .find(([, , hit]) => hit && hit !== button && !button.contains(hit) && hit.closest(layer)) ?? []
    if (!top) continue
    // A handle sits on its note's corner, so the note is the one whose box, grown by the handle's own size, holds the point.
    const reach = top.closest(notes) ? 0 : top.getBoundingClientRect().width
    const holds = (n) => {
      const b = n.getBoundingClientRect()
      return x >= b.left - reach && x <= b.right + reach && y >= b.top - reach && y <= b.bottom + reach
    }
    // The handles are the open note's while one is open, so no note beside it is blamed for one.
    if (!top.closest(notes) && [...document.querySelectorAll(open)].some(holds)) return { button: button.id || button.className, open: true }
    // A note's own element is that note: the grown box would match any note within its width of the button, a wide one's included.
    const note = top.closest(notes) ?? [...document.querySelectorAll(notes)].find(holds)
    if (!note) return { button: button.id || button.className, point: null }
    const b = note.getBoundingClientRect()
    return { button: button.id || button.className, point: [b.x + b.width / 2, b.y + b.height / 2], size: [b.width, b.height], reach, at: [x, y], avoid }
  }
  return null
}

const samePoint = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const inTime = (waiting) => waiting.then(() => true, (error) => {
  if (error.name !== 'TimeoutError') throw error
  return false
})

// `layer` is the selector of the element Text Anywhere draws in, `notes` of its notes, `open` of the one open for typing, which `notes` leaves out, and `nudged` of the handles it hides while arrow keys nudge.
/** @param {import('playwright').Page} p @param {{ layer: string, notes: string, open: string, nudged: string }} selectors */
export function reachFor (p, { layer, notes, open, nudged }) {
  const found = (target) => p.locator(target).first()
  const read = async (target) => await p.locator(target).count() === 0 ? null : found(target).evaluate(READ_TARGET, [FRACTIONS, layer])
  const visiblePoint = async (target) => (await read(target))?.point ?? null

  // Moves the pointer onto the target, and again when the target is elsewhere by then; resolves to where the pointer is, or null with nothing to point at.
  // With `orMiddle` a target no part of which can be pressed is pointed at in the middle of its box.
  async function pointAt (target, { orMiddle = false } = {}) {
    const place = async () => {
      const now = await read(target)
      return /** @type {Point | null} */ (now && (now.point ?? (orMiddle ? now.middle : null)))
    }
    let at = await place()
    for (let tries = 1; at; tries++) {
      await p.mouse.move(...at)
      const now = await place()
      if (samePoint(now, at) || tries === MOVE_TRIES) return at
      at = now
    }
    return null
  }

  // Acts on the target until `shows` shows, again only when the target is elsewhere since (#1067, #1068). One that stayed put and showed nothing is the script's failure and gets the full wait, `finalMs`.
  // false when there is nothing to act on; a press already made is waited out instead, since what covers its target now may be the overlay of the dialog it opens.
  async function actUntil (target, act, { shows, finalMs, press }) {
    const shown = (timeout) => found(shows).waitFor({ state: 'visible', timeout })
    for (let tries = 0; tries < MOVE_TRIES; tries++) {
      const at = await pointAt(target, { orMiddle: press && tries === 0 })
      if (!at && press && tries > 0) break
      if (!at) return false
      await act(at)
      if (await inTime(shown(MOVE_LOOK_MS))) return true
      if (samePoint(await visiblePoint(target), at)) break
    }
    await shown(finalMs)
    return true
  }

  // Moves the pointer onto the target, until `shows` shows when it is given; false when the target is not on the page or nothing of it can be pointed at, a note over it most likely (#1187).
  const hover = async (target, /** @type {{ shows?: string }} */ { shows } = {}) => shows
    ? actUntil(target, async () => {}, { shows, finalMs: HOVER_SHOWS_MS, press: false })
    : await pointAt(target) !== null

  // Where `target`, which shows only while the pointer is over `pane`, is once it shows; null when the pane cannot be hovered.
  async function shownOver (pane, target) {
    for (let tries = 0; tries < MOVE_TRIES; tries++) {
      if (!await hover(pane, { shows: target })) return null
      const now = await read(target)
      if (now?.shown) return now
    }
    throw new Error(`${target} hid again after each of ${MOVE_TRIES} hovers of ${pane}`)
  }

  return {
    visiblePoint,
    hover,

    // Whether notes cover every part of `target` that lies in the window, so a player cannot press it (#1905); false for any other cover, which is a script's fault, and for a target not on the page.
    async underNote (target) {
      return (await read(target))?.underNote ?? false
    },

    // A real press, which waits for nothing about the target's state: a button that cannot be pressed now (Undo with nothing to undo) is pressed like a user presses it, and nothing happens.
    // A target that is not there is a crash: a script lost its control. With `shows`, the press is made until that shows.
    async press (target, /** @type {{ shows?: string }} */ { shows } = {}) {
      await found(target).waitFor({ state: 'attached', timeout: ATTACHED_MS })
      const click = (/** @type {Point} */ at) => p.mouse.click(...at)
      let pressed
      if (shows) {
        pressed = await actUntil(target, click, { shows, finalMs: DIALOG_OPENS_MS, press: true })
      } else {
        const at = await pointAt(target, { orMiddle: true })
        if (at) await click(at)
        pressed = at !== null
      }
      if (!pressed) throw new Error(`no ${target} on the page to press`)
    },

    // Presses `target`, a button that shows only while the pointer is over `pane`; false when a player could not, since the pane cannot be hovered or notes cover the button.
    // A button covered by anything else is pressed until its wait runs out, and fails: a script drew over it.
    // The pane can move under the pointer before the press and hide the button (after a restart, #1188), so a press that waits is made again after a new hover.
    async pressOver (pane, target) {
      for (let tries = 1; ; tries++) {
        const now = await shownOver(pane, target)
        if (!now || now.underNote) return false
        const click = (timeout) => found(target).click({ position: now.offset ?? undefined, timeout })
        if (tries === MOVE_TRIES) {
          await click(HOVER_SHOWS_MS)
          return true
        }
        if (await inTime(click(MOVE_LOOK_MS))) return true
      }
    },

    // Drags `target`, which shows only while the pointer is over `pane`, by `[dx, dy]`; false when the pane cannot be hovered, or `target` is covered whole or lies past the window's edge.
    async dragOver (pane, target, [dx, dy]) {
      const at = await shownOver(pane, target) && await pointAt(target)
      if (!at) return false
      await p.mouse.down()
      await p.mouse.move(at[0] + dx, at[1] + dy, { steps: 6 })
      await p.mouse.up()
      return true
    },

    // What a player does when a Text Anywhere note (or its handle) covers a button: finishes it when it is the open one, and drags it off, to the place `noteDrop` finds from the board's middle (`boardMiddle()`). Says whether it did either.
    async clearButtons (boardMiddle) {
      for (let i = 0; i <= CLEAR_TRIES; i++) {
        const covered = await p.evaluate(COVERED_BUTTON_NOTE, [layer, notes, open, PRESS_POINTS, nudged])
        if (!covered) return i > 0
        if (i === CLEAR_TRIES) throw new Error(`${covered.button} is still covered by a note after ${CLEAR_TRIES} tries to move it off`)
        // A drag inside the open note selects its text, so a player finishes the note first (#1613).
        if (covered.open) {
          await p.keyboard.press('Escape')
          continue
        }
        if (!covered.point) throw new Error(`${covered.button} is covered by a Text Anywhere element that belongs to no note`)
        const coveredPoint = /** @type {Point} */ (covered.point)
        const to = /** @type {Point} */ (noteDrop(await boardMiddle(), /** @type {Parameters<typeof noteDrop>[1]} */ (covered), await p.evaluate(() => [window.innerWidth, window.innerHeight])))
        await p.mouse.move(...coveredPoint)
        await p.mouse.down()
        await p.mouse.move(...to, { steps: 6 })
        await p.mouse.up()
      }
    }
  }
}
