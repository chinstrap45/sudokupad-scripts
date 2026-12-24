// `reachFor` on a fake page of boxes: where the fuzz presses a target that is covered, past the window's edge or moving, and when it gives up (#880, #944, #1054, #1060, #1002, #1067, #1068, #1187, #1188).
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createContext, runInContext } from 'node:vm'
import { reachFor, DIALOG_OPENS_MS, HOVER_SHOWS_MS, MOVE_LOOK_MS, MOVE_TRIES } from './reach.mjs'

const WINDOW = [1200, 900]
const LAYER = '.layer'
const NOTE = '.note'
const OPEN = '.open'

const timeout = (what) => Object.assign(new Error(`Timeout waiting for ${what}`), { name: 'TimeoutError' })
const holds = ({ x, y, width, height }, [px, py]) => px >= x && px < x + width && py >= y && py < y + height

// A page of `elements`, the later ones on top: `{ names, x, y, width, height }`, `names` the selectors that find it, `hidden` for one that is laid out but not shown, `gone` for one that is not laid out.
// `on(event, page)` runs after every mouse event, so a test moves, shows or covers an element when the pointer comes. `events` is every mouse event, and `waits` every wait for a target to show.
/**
 * @param {any[]} elements
 * @param {(event: string, page: any) => unknown} [on]
 */
function fakePage (elements, on = () => {}) {
  const events = []
  const waits = []
  const isShown = (el) => !el.hidden && !el.gone
  const domOf = (el) => {
    el.dom ??= {
      id: el.names[0],
      clientLeft: 0,
      clientTop: 0,
      getClientRects: () => (el.gone ? [] : [el]),
      getBoundingClientRect: () => (el.gone
        ? { x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }
        : { x: el.x, y: el.y, left: el.x, top: el.y, right: el.x + el.width, bottom: el.y + el.height, width: el.width, height: el.height }),
      checkVisibility: () => isShown(el),
      contains: (other) => other === el.dom,
      closest: (selector) => (el.names.includes(selector) ? el.dom : null)
    }
    return el.dom
  }
  const topAt = (point) => (holds({ x: 0, y: 0, width: WINDOW[0], height: WINDOW[1] }, point) ? elements.findLast((el) => isShown(el) && holds(el, point)) : undefined)
  const find = (selector) => elements.filter((el) => el.names.some((name) => selector.split(', ').includes(name)))
  // Playwright sends a function to the page as its text, so one that reads a name of its module fails there, and here. What it answers comes back as a copy.
  const context = createContext({
    window: { innerWidth: WINDOW[0], innerHeight: WINDOW[1] },
    document: {
      elementFromPoint: (x, y) => { const el = topAt([x, y]); return el ? domOf(el) : null },
      querySelectorAll: (selector) => find(selector).map(domOf)
    }
  })
  const inPage = (fn, ...args) => structuredClone(runInContext(`(${fn})`, context)(...args))
  const page = { elements, events, waits, at: [0, 0], topAt, find: (selector) => find(selector)[0] }
  const event = (name) => async (...args) => {
    if (name === 'move' || name === 'click') page.at = args.slice(0, 2)
    events.push([name, ...page.at])
    on(name, page)
  }
  page.mouse = { move: event('move'), click: event('click'), down: event('down'), up: event('up') }
  page.keyboard = { press: async (key) => { events.push(['key', key]); on('key', page) } }
  page.evaluate = async (fn, arg) => inPage(fn, arg)
  page.locator = (selector) => {
    const locator = {
      first: () => locator,
      count: async () => find(selector).length,
      evaluate: async (fn, arg) => {
        if (!find(selector).length) throw timeout(selector)
        return inPage(fn, domOf(find(selector)[0]), arg)
      },
      waitFor: async ({ state, timeout: ms }) => {
        if (state === 'visible') waits.push([selector, ms])
        if (!find(selector).some((el) => state === 'attached' || isShown(el))) throw timeout(selector)
      },
      // Playwright's own click: at `position` (the middle with none) of the element as it is now, refused when the element does not take the press there.
      click: async ({ position }) => {
        const el = find(selector)[0]
        const point = position ? [el.x + position.x, el.y + position.y] : [el.x + el.width / 2, el.y + el.height / 2]
        if (!isShown(el) || topAt(point) !== el) throw timeout(`${selector} to take the press`)
        await page.mouse.click(...point)
      }
    }
    return locator
  }
  return page
}

const reach = (page) => reachFor(page, { layer: LAYER, notes: NOTE, open: OPEN, nudged: '.nudged' })
const box = (name, x, y, width, height, more) => ({ names: [name], x, y, width, height, ...more })
const note = (x, y, width, height) => ({ names: [NOTE, LAYER], x, y, width, height })
const named = (page, name) => page.events.filter(([event]) => event === name).map(([, ...at]) => at)
// The element the last `name` event went to.
const hit = (page, name) => page.topAt(named(page, name).at(-1))?.names[0]

describe('press', () => {
  it('presses the middle of a target that shows whole, once', async () => {
    const page = fakePage([box('#b', 100, 200, 10, 20)])
    await reach(page).press('#b')
    assert.deepEqual(named(page, 'click'), [[105, 210]])
  })

  it('presses the middle of the part in the window for a target across its edge (seed 84191676 of #1002: y 895 to 906)', async () => {
    const page = fakePage([box('#b', 121, 895, 10, 11)])
    await reach(page).press('#b')
    assert.deepEqual(named(page, 'click'), [[126, 897.5]])
  })

  it('presses a part that shows when something covers the target\'s middle', async () => {
    const page = fakePage([box('#b', 100, 100, 100, 40), note(130, 90, 40, 60)])
    await reach(page).press('#b')
    assert.equal(hit(page, 'click'), '#b')
  })

  it('presses where the target went when it moves as the pointer comes (#1068)', async () => {
    let moved = false
    const page = fakePage([box('#b', 500, 100, 40, 40)], (event, { find }) => {
      if (event === 'move' && !moved) { moved = true; find('#b').x = 100 }
    })
    await reach(page).press('#b')
    assert.deepEqual(named(page, 'click'), [[120, 120]])
  })

  it('presses a part that shows of a target that moved under a cover, the two at once', async () => {
    let moved = false
    const page = fakePage([box('#b', 500, 100, 100, 40), note(130, 90, 40, 60)], (event, { find }) => {
      if (event === 'move' && !moved) { moved = true; find('#b').x = 100 }
    })
    await reach(page).press('#b')
    assert.equal(named(page, 'click').length, 1)
    assert.equal(hit(page, 'click'), '#b')
  })

  it('presses the middle of a target nothing shows of, as a player who presses what covers it', async () => {
    const page = fakePage([box('#b', 100, 100, 40, 40), box('#cover', 0, 0, 1200, 900)])
    await reach(page).press('#b')
    assert.deepEqual(named(page, 'click'), [[120, 120]])
  })

  it('fails on a target that is not on the page, or not laid out', async () => {
    await assert.rejects(reach(fakePage([])).press('#b'), /Timeout waiting for #b/)
    await assert.rejects(reach(fakePage([box('#b', 0, 0, 9, 9, { gone: true })])).press('#b'), /no #b on the page to press/)
  })

  describe('that waits for what it shows', () => {
    const dialog = () => box('#dialog', 400, 400, 200, 200, { gone: true })

    it('presses once when the dialog shows', async () => {
      const page = fakePage([box('#b', 100, 100, 40, 40), dialog()], (event, { find }) => { if (event === 'click') find('#dialog').gone = false })
      await reach(page).press('#b', { shows: '#dialog' })
      assert.equal(named(page, 'click').length, 1)
      assert.deepEqual(page.waits, [['#dialog', MOVE_LOOK_MS]])
    })

    it('presses again where the target is now when it moved and nothing showed (#1068)', async () => {
      const page = fakePage([box('#b', 500, 100, 40, 40), dialog()], (event, { events, find }) => {
        if (event !== 'click') return
        if (events.filter(([name]) => name === 'click').length === 1) find('#b').x = 100
        else find('#dialog').gone = false
      })
      await reach(page).press('#b', { shows: '#dialog' })
      assert.deepEqual(named(page, 'click'), [[520, 120], [120, 120]])
    })

    it('fails after the full wait, pressed once, when the target stayed put and showed nothing', async () => {
      const page = fakePage([box('#b', 100, 100, 40, 40), dialog()])
      await assert.rejects(reach(page).press('#b', { shows: '#dialog' }), /Timeout waiting for #dialog/)
      assert.equal(named(page, 'click').length, 1)
      assert.deepEqual(page.waits, [['#dialog', MOVE_LOOK_MS], ['#dialog', DIALOG_OPENS_MS]])
    })

    it('fails on a button past the window\'s edge, which no player can press (#1213)', async () => {
      const page = fakePage([box('#b', 100, 920, 40, 40), dialog()])
      await assert.rejects(reach(page).press('#b', { shows: '#dialog' }), /Timeout waiting for #dialog/)
      assert.deepEqual(page.waits.at(-1), ['#dialog', DIALOG_OPENS_MS])
    })

    it('does not press what covers the target since: a dialog\'s overlay comes before the dialog, and a press on it would close it', async () => {
      const page = fakePage([box('#b', 100, 100, 100, 40), note(130, 90, 40, 60), dialog()], (event, { elements }) => {
        if (event === 'click') elements.push(box('#overlay', 0, 0, 1200, 900))
      })
      await assert.rejects(reach(page).press('#b', { shows: '#dialog' }), /Timeout waiting for #dialog/)
      assert.equal(named(page, 'click').length, 1)
      assert.deepEqual(page.waits.at(-1), ['#dialog', DIALOG_OPENS_MS])
    })

    it('passes on an error that is no timeout, such as a closed page, and does not read it as nothing shown yet', async () => {
      const page = fakePage([box('#b', 100, 100, 40, 40), box('#dialog', 400, 400, 200, 200)])
      const { locator } = page
      let closed = false
      page.locator = (selector) => {
        const found = locator(selector)
        if (selector !== '#dialog') return found
        const { waitFor } = found
        found.waitFor = async (options) => {
          if (closed) return waitFor(options)
          closed = true
          throw new Error('the page was closed')
        }
        return found
      }
      await assert.rejects(reach(page).press('#b', { shows: '#dialog' }), /the page was closed/)
    })

    it('gives up after its tries on a target that moves at every press', async () => {
      const page = fakePage([box('#b', 100, 100, 40, 40), dialog()], (event, { find }) => { if (event === 'click') find('#b').x += 50 })
      await assert.rejects(reach(page).press('#b', { shows: '#dialog' }), /Timeout waiting for #dialog/)
      assert.equal(named(page, 'click').length, MOVE_TRIES)
    })
  })
})

describe('visiblePoint', () => {
  const pointOf = (...elements) => reach(fakePage(elements)).visiblePoint('#b')

  it('is the middle of the part in the window (#1002)', async () => {
    assert.deepEqual(await pointOf(box('#b', 1195, 50, 10, 10)), [1197.5, 55])
    assert.deepEqual(await pointOf(box('#b', -4, -6, 10, 10)), [3, 2])
  })

  it('is null for a target wholly past an edge (seed 621857433 of #1002: y 931 to 942), or one that only touches it', async () => {
    assert.equal(await pointOf(box('#b', 500, 931, 10, 11)), null)
    assert.equal(await pointOf(box('#b', 500, 900, 10, 11)), null)
    assert.equal(await pointOf(box('#b', 1200, 50, 10, 10)), null)
  })

  it('is null for a target that is covered whole, and for one that is not on the page', async () => {
    assert.equal(await pointOf(box('#b', 500, 500, 10, 10), note(490, 490, 40, 40)), null)
    assert.equal(await pointOf(), null)
  })
})

// The rules pane, whose corner and font button show only while the pointer is over the pane or one of them.
const PANE = box('#pane', 700, 100, 400, 300)
/** @type {(over?: any[], on?: (event: string, page: any) => unknown) => any} */
const rulesPage = (over = [], on = () => {}) => {
  const controls = [box('#corner', 690, 390, 20, 20, { hidden: true }), box('#bigger', 1040, 80, 30, 20, { hidden: true })]
  const page = fakePage([{ ...PANE }, ...controls, ...over], (event, p) => {
    on(event, p)
    p.hover()
  })
  page.hover = () => {
    const over = ['#pane', '#corner', '#bigger'].includes(page.topAt(page.at)?.names[0])
    for (const control of controls) control.hidden = !over
  }
  return page
}

describe('underNote', () => {
  const under = (...elements) => reach(fakePage(elements)).underNote('#b')

  it('is true for a target a note covers whole, false for one it leaves a part of (#1905)', async () => {
    assert.equal(await under(box('#b', 500, 500, 10, 10), note(490, 490, 40, 40)), true)
    assert.equal(await under(box('#b', 500, 500, 10, 10), note(490, 490, 12, 40)), false)
  })

  it('is false for a target something other than a note covers, and for one not on the page', async () => {
    assert.equal(await under(box('#b', 500, 500, 10, 10), box('#stray', 490, 490, 40, 40)), false)
    assert.equal(await under(), false)
  })
})

describe('hover', () => {
  it('goes to the middle of a target that shows, and says it did', async () => {
    const page = rulesPage()
    assert.equal(await reach(page).hover('#pane'), true)
    assert.deepEqual(page.at, [900, 250])
  })

  it('goes to a part that shows when a note covers the middle (#1187)', async () => {
    const page = rulesPage([note(800, 150, 500, 200)])
    assert.equal(await reach(page).hover('#pane'), true)
    assert.equal(hit(page, 'move'), '#pane')
  })

  it('moves nothing and says false when the target is covered whole or not on the page', async () => {
    for (const page of [rulesPage([note(600, 50, 600, 600)]), fakePage([]), fakePage([{ ...PANE, gone: true }])]) {
      assert.equal(await reach(page).hover('#pane'), false)
      assert.deepEqual(page.events, [])
    }
  })
})

describe('dragOver', () => {
  it('hovers the pane until its corner shows, then drags the corner', async () => {
    const page = rulesPage()
    assert.equal(await reach(page).dragOver('#pane', '#corner', [30, -40]), true)
    assert.deepEqual(named(page, 'down'), [[700, 400]])
    assert.deepEqual(named(page, 'up'), [[730, 360]])
  })

  it('hovers again where the pane is now when it shrank away from the pointer (#1067)', async () => {
    let shrunk = false
    const page = rulesPage([], (event, { find }) => {
      if (event !== 'move' || shrunk) return
      shrunk = true
      Object.assign(find('#pane'), { height: 31 })
      find('#corner').y = 121
    })
    assert.equal(await reach(page).dragOver('#pane', '#corner', [0, 0]), true)
    assert.deepEqual(named(page, 'down'), [[700, 131]])
  })

  it('hovers a part that shows of a pane that moved under a note, the two at once', async () => {
    let moved = false
    const page = rulesPage([note(100, 150, 300, 200)], (event, { find }) => {
      if (event !== 'move' || moved) return
      moved = true
      find('#pane').x = 50
      find('#corner').x = 40
    })
    assert.equal(await reach(page).dragOver('#pane', '#corner', [0, 0]), true)
    assert.deepEqual(named(page, 'down'), [[50, 400]])
  })

  it('drags nothing when the corner is covered whole, past the window\'s edge, or the pane cannot be reached', async () => {
    const covered = rulesPage([note(680, 380, 40, 40)])
    const outside = rulesPage()
    outside.find('#corner').y = 950
    for (const page of [covered, outside, fakePage([])]) {
      assert.equal(await reach(page).dragOver('#pane', '#corner', [10, 10]), false)
      assert.deepEqual(named(page, 'down'), [])
    }
  })

  // The corner hides again right after it showed, the first `times` times: the pane moved from under the pointer.
  const hidesAgain = (times) => {
    const page = rulesPage()
    const { locator } = page
    page.locator = (selector) => {
      const found = locator(selector)
      if (selector !== '#corner') return found
      const { waitFor } = found
      found.waitFor = async (options) => {
        await waitFor(options)
        if (times-- <= 0) return
        page.at = [0, 0]
        page.hover()
      }
      return found
    }
    return page
  }

  it('hovers the pane again when its corner hid before it was read', async () => {
    const page = hidesAgain(1)
    assert.equal(await reach(page).dragOver('#pane', '#corner', [0, 0]), true)
    assert.deepEqual(named(page, 'down'), [[700, 400]])
  })

  it('fails on a corner that hides again after every hover, which is no player\'s miss', async () => {
    await assert.rejects(reach(hidesAgain(Infinity)).dragOver('#pane', '#corner', [0, 0]), new RegExp(`#corner hid again after each of ${MOVE_TRIES} hovers of #pane`))
  })

  it('fails when the pane is hovered, stays put and shows no corner', async () => {
    const page = rulesPage()
    page.hover = () => {}
    await assert.rejects(reach(page).dragOver('#pane', '#corner', [0, 0]), /Timeout waiting for #corner/)
    assert.deepEqual(page.waits, [['#corner', MOVE_LOOK_MS], ['#corner', HOVER_SHOWS_MS]])
  })
})

describe('pressOver', () => {
  it('hovers the pane until its button shows, then presses the button', async () => {
    const page = rulesPage()
    assert.equal(await reach(page).pressOver('#pane', '#bigger'), true)
    assert.deepEqual(named(page, 'click'), [[1055, 90]])
  })

  it('presses the part that shows when a note covers the button\'s middle', async () => {
    const page = rulesPage([note(1050, 70, 10, 40)])
    assert.equal(await reach(page).pressOver('#pane', '#bigger'), true)
    assert.equal(hit(page, 'click'), '#bigger')
  })

  it('hovers the pane again when the button hid before the press (#1188)', async () => {
    const page = rulesPage()
    const { locator } = page
    let hid = false
    page.locator = (selector) => {
      const found = locator(selector)
      if (selector !== '#bigger') return found
      const { click } = found
      found.click = async (options) => {
        if (!hid) {
          hid = true
          page.elements.push(note(page.at[0] - 40, page.at[1] - 40, 80, 80))
          page.hover()
        }
        return click(options)
      }
      return found
    }
    assert.equal(await reach(page).pressOver('#pane', '#bigger'), true)
    assert.equal(named(page, 'move').length > 1, true, 'hovered again')
    assert.equal(named(page, 'click').length, 1)
  })

  it('fails on a button something other than a note covers, as a script that drew over it would', async () => {
    const page = rulesPage([box('#stray', 1030, 70, 60, 40)])
    await assert.rejects(reach(page).pressOver('#pane', '#bigger'), /Timeout waiting for #bigger to take the press/)
    assert.deepEqual(named(page, 'click'), [])
  })

  it('presses nothing when a note covers the button whole or the pane cannot be reached', async () => {
    for (const page of [rulesPage([note(1030, 70, 60, 40)]), fakePage([])]) {
      assert.equal(await reach(page).pressOver('#pane', '#bigger'), false)
      assert.deepEqual(named(page, 'click'), [])
    }
  })

  it('fails on a button that shows past the window\'s edge, where no player can press it', async () => {
    const page = rulesPage()
    page.find('#bigger').y = 950
    await assert.rejects(reach(page).pressOver('#pane', '#bigger'), /Timeout waiting for #bigger to take the press/)
  })
})

describe('clearButtons', () => {
  const MIDDLE = [427, 544]
  // A drag that starts on a note moves it, the note's middle to where the pointer lets go.
  const draggable = (elements) => {
    let dragged = null
    return fakePage(elements, (event, page) => {
      if (event === 'down') dragged = page.topAt(page.at)
      if (event === 'up' && dragged?.names.includes(NOTE)) Object.assign(dragged, { x: page.at[0] - dragged.width / 2, y: page.at[1] - dragged.height / 2 })
    })
  }
  const button = (x, y) => ({ names: ['button'], x, y, width: 40, height: 40 })
  const clear = (page) => reach(page).clearButtons(async () => MIDDLE)

  it('drags a note off the button it covers, onto the board\'s middle, and says whether it did (#880)', async () => {
    const page = draggable([button(740, 463), note(700, 440, 100, 80)])
    assert.equal(await clear(page), true)
    assert.deepEqual(named(page, 'up'), [MIDDLE])
    assert.equal(await clear(page), false)
  })

  it('drags a note off the point where the Auto Color Cells hold presses, which its centre does not show (#1015)', async () => {
    const page = draggable([button(740, 463), note(700, 440, 55, 80)])
    assert.equal(page.topAt([760, 483]).names[0], 'button', 'the centre shows')
    assert.equal(await clear(page), true)
    assert.equal(page.topAt([752, 487]).names[0], 'button')
  })

  it('drags the note whose handle covers the button (#880)', async () => {
    const page = draggable([button(740, 463), note(640, 400, 115, 78), { names: ['.handle', LAYER], x: 750, y: 473, width: 20, height: 20 }])
    page.mouse.up = ((up) => async () => { await up(); page.find('.handle').gone = true })(page.mouse.up)
    assert.equal(await clear(page), true)
    assert.deepEqual(named(page, 'down'), [[697.5, 439]])
  })

  it('drags the note whose handle a nudge still hides over the button, since the pointer on its way there brings the handle back', async () => {
    const handle = { names: ['.nudged', LAYER], x: 750, y: 473, width: 20, height: 20, hidden: true }
    const page = draggable([button(740, 463), note(640, 400, 115, 78), handle])
    page.mouse.up = ((up) => async () => { await up(); handle.gone = true })(page.mouse.up)
    assert.equal(await clear(page), true)
    assert.deepEqual(named(page, 'down'), [[697.5, 439]])
  })

  it('drags a wide note past the board\'s middle, where it would still cover the button (#944)', async () => {
    const page = draggable([button(739, 463), note(400, 400, 697, 191)])
    assert.equal(await clear(page), true)
    assert.equal(page.topAt([759, 483]).names[0], 'button')
  })

  it('drags the wide note that covers the button, not a narrow one within its width of it (#930)', async () => {
    const narrow = note(430, 470, 40, 30)
    const page = draggable([button(739, 463), narrow, note(500, 440, 600, 90)])
    assert.equal(await clear(page), true)
    assert.deepEqual([narrow.x, narrow.y], [430, 470])
  })

  it('drags a note over two buttons clear of both in one drag (#1054, #1060)', async () => {
    const buttons = [[751, 369], [746, 440], [746, 520], [746, 600]]
    const page = draggable([...buttons.map(([x, y]) => button(x - 20, y - 20)), note(500, 300, 765, 212)])
    assert.equal(await clear(page), true)
    assert.equal(named(page, 'up').length, 1)
    for (const at of buttons) assert.equal(page.topAt(at).names[0], 'button')
  })

  // The box open for typing is not one of the `notes`, and a drag inside it selects its text, so it stays put until Escape makes it a note.
  const openBox = (x, y, width, height) => ({ names: [OPEN, LAYER], x, y, width, height })
  const closesOnEscape = (page, open, gone = []) => {
    page.keyboard.press = ((press) => async (key) => {
      await press(key)
      if (key !== 'Escape') return
      open.names = [NOTE, LAYER]
      for (const el of gone) el.gone = true
    })(page.keyboard.press)
    return page
  }

  it('finishes an open note over a button before it drags it off (#1613)', async () => {
    const open = openBox(700, 440, 100, 80)
    const page = closesOnEscape(draggable([button(740, 463), open]), open)
    assert.equal(await clear(page), true)
    assert.deepEqual(named(page, 'key'), [['Escape']])
    assert.equal(page.topAt([760, 483]).names[0], 'button')
  })

  it('finishes the open note whose handle covers the button, and drags no note beside it (#1613)', async () => {
    const open = openBox(745, 440, 14, 25)
    const handle = { names: ['.handle', LAYER], x: 752, y: 465, width: 20, height: 20 }
    const beside = note(738, 450, 13, 44)
    const page = closesOnEscape(draggable([button(740, 463), beside, open, handle]), open, [open, handle])
    assert.equal(await clear(page), true)
    assert.deepEqual(named(page, 'key'), [['Escape']])
    assert.deepEqual(named(page, 'down'), [])
  })

  it('fails on a button a note still covers after its tries, and on one covered by an element of no note', async () => {
    await assert.rejects(clear(fakePage([button(740, 463), note(700, 440, 100, 80)])), /button is still covered by a note after 4 tries to move it off/)
    await assert.rejects(clear(fakePage([button(740, 463), { names: ['.stray', LAYER], x: 700, y: 440, width: 100, height: 80 }])), /button is covered by a Text Anywhere element that belongs to no note/)
  })
})
