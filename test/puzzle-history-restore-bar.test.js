'use strict'
// src/puzzle-history/restore-bar.js with a second page of the same puzzle: what that page saves reaches this one as `storage` events (#2224). The live
// tests in live/puzzle-history/ do the same with two real pages. The last tests load another puzzle in the same page, as a puzzle pack does (#2245).
const test = require('node:test')
const assert = require('node:assert/strict')
const { gm, site, fill, reset } = require('./fake-gm-store.js')
const { LIMIT_BYTES } = require('../src/puzzle-history/budget.js')

const KEY = 'progress_abc'
const progress = (time, replay) => JSON.stringify({ puzzleId: 'abc', time, replay })
const three = 'vl:1,vl:2,vl:3'
const nine = 'vl:1,vl:2,vl:3,vl:4,vl:5,vl:6,vl:7,vl:8,vl:9'
const one = 'vl:7'
const THREE = progress(100, three)
const NINE = progress(200, nine)
const ONE = progress(300, one)
const NOTES = 'svencodes_TextAnywhere_notes_abc'
const CHANGES = 'svencodes_TextAnywhere_changes_abc'
const replayIn = (text) => (text === undefined ? undefined : JSON.parse(text).replay)

// A page with the restore bar up over a three-digit backup.
async function pageWithBar (t, { before: earlier = (/** @type {any} */ backups) => {}, copy = THREE } = {}) {
  const page = /** @type {any} */ (globalThis)
  const kept = { document: page.document, Framework: page.Framework, Replay: page.Replay, window: { ...page.window } }
  const backups = await import('../src/puzzle-history/backups.js')
  const { offerRestore } = await import('../src/puzzle-history/restore-bar.js')
  const listeners = {}
  const fire = (type, event) => (listeners[type] ?? []).forEach((fn) => fn(event))
  const element = () => {
    const el = { style: {}, setAttribute: (name, value) => { if (name === 'data-restore-bar') bars.set(el, value) }, append () {}, insertBefore () {}, appendChild () {}, remove: () => bars.delete(el), addEventListener: (type, fn) => { if (type === 'click') el.click = fn } }
    made.push(el)
    return el
  }
  /** @type {any[]} */
  const made = []
  // The bars on screen, each with the id of its puzzle.
  const bars = new Map()
  const loadedHandlers = []
  const host = element()
  Object.assign(page, {
    document: { createElement: element, getElementById: () => host, head: host },
    Framework: { app: { puzzle: { puzzleId: 'abc', on: (type, fn) => { if (type === 'loaded') loadedHandlers.push(fn) } } } },
    Replay: {
      decode: (text) => ({ actions: text.split(',') }),
      // SudokuPad's own: what follows the last unpause goes when it is one move.
      fixReplay: (replay) => {
        const last = replay.actions.length - 2
        if (replay.actions[last]?.startsWith('up:')) replay.actions.length = last
        return replay
      }
    }
  })
  Object.assign(page.window, {
    location: { href: 'https://sudokupad.app/abc', reload: () => fire('pagehide') },
    addEventListener: (type, fn, { signal } = /** @type {any} */ ({})) => {
      (listeners[type] ??= []).push(fn)
      signal?.addEventListener('abort', () => { listeners[type] = listeners[type].filter((each) => each !== fn) })
    },
    removeEventListener: (type, fn) => { listeners[type] = (listeners[type] ?? []).filter((each) => each !== fn) }
  })
  t.after(() => {
    page.window = kept.window
    Object.assign(page, { document: kept.document, Framework: kept.Framework, Replay: kept.Replay })
    reset(backups)
  })
  gm.set(KEY, { v: 0, data: { text: copy, time: 100 } })
  earlier(backups)
  const held = new Set()
  offerRestore(/** @type {any} */ ({ features: { restore: { bind: (fn) => fn } } }), { held })
  const press = (label) => made.findLast((el) => el.textContent === label || el.title === label).click()
  let clock = 0
  // One write of another page: into the site's storage, and to this page as an event unless the value was there already.
  const writesElsewhere = (key, text) => {
    if ((site.get(key) ?? null) === text) return
    if (text === null) site.delete(key)
    else site.set(key, text)
    fire('storage', { key, newValue: text, timeStamp: clock })
  }
  return {
    backups,
    held,
    restore: () => press('Restore'),
    retry: () => press('Retry'),
    dismiss: () => press('Dismiss'),
    // The other page answers its own bar, which this page is told nothing of.
    answeredElsewhere: () => backups.answerPending('abc'),
    // The other page saves its progress and, with it, its notes and their history.
    savesElsewhere: (text, notes = null, { after = 1000 } = {}) => {
      clock += after
      writesElsewhere(KEY, text)
      writesElsewhere(NOTES, notes)
      writesElsewhere(CHANGES, notes && `changes of ${notes}`)
      // Every other value a page saves is heard too.
      fire('storage', { key: 'progress_def', newValue: ONE, timeStamp: clock })
    },
    // Another page is left with nothing on its board: the save goes, and is back a moment later.
    emptiesAndPutsBack: (text) => {
      clock += 1000
      writesElsewhere(KEY, null)
      clock += 5
      writesElsewhere(KEY, text)
    },
    // A finished note is saved a second before the progress it goes with.
    notesElsewhere: (notes) => {
      clock += 1000
      writesElsewhere(NOTES, notes)
    },
    // SudokuPad saves this page's board, and Text Anywhere its notes (none), as the page is left.
    leave: (board = null) => {
      if (board === null) site.delete(KEY)
      else site.set(KEY, board)
      site.delete(NOTES)
      site.delete(CHANGES)
      fire('pagehide')
    },
    // The page is opened again, in the same storage.
    offeredAgain: () => {
      const before = made.length
      offerRestore(/** @type {any} */ ({ features: { restore: { bind: (fn) => fn } } }), { held: new Set() })
      return made.length > before
    },
    // SudokuPad loads another puzzle, or the same one again, in place.
    loads: (puzzleId) => {
      page.Framework.app.puzzle.puzzleId = puzzleId
      loadedHandlers.forEach((fn) => fn())
    },
    idsOffered: () => [...bars.values()],
    listening: () => Object.values(listeners).flat().length,
    copiesHere: () => backups.copier(held)(),
    copiesElsewhere: () => backups.copier(new Set())(),
    said: () => made.map((el) => el.textContent).filter(Boolean),
    now: () => ({ site: replayIn(site.get(KEY)), backup: replayIn(backups.backupOf(KEY)?.text) }),
    notes: () => ({ site: site.get(NOTES), siteChanges: site.get(CHANGES), backup: backups.backupOf(NOTES)?.text, backupChanges: backups.backupOf(CHANGES)?.text })
  }
}
const bothNotes = (text) => ({ site: text, siteChanges: text && `changes of ${text}`, backup: text, backupChanges: text && `changes of ${text}` })

test('Restore gives what another page has restored and played on since, though the backup is behind it', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  p.restore()
  assert.deepEqual(p.now(), { site: nine, backup: nine })
})

test('Restore gives the other page\'s progress also after a digit typed here was saved over it', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  site.set(KEY, ONE)
  p.restore()
  assert.deepEqual(p.now(), { site: nine, backup: nine })
})

test('with one page, Restore brings the backup back over a digit typed while the bar was up', async (t) => {
  const p = await pageWithBar(t)
  site.set(KEY, ONE)
  p.copiesElsewhere()
  p.restore()
  assert.deepEqual(p.now(), { site: three, backup: three })
})

test('Restore gives the other page\'s progress also after that page backed up a digit typed here', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  site.set(KEY, ONE)
  p.copiesElsewhere()
  assert.equal(p.now().backup, one)
  p.restore()
  assert.deepEqual(p.now(), { site: nine, backup: nine })
})

test('Restore gives the other page\'s progress for a copy dismissed before and offered again by a file', async (t) => {
  const p = await pageWithBar(t, {
    before: (backups) => {
      backups.rememberDismissed(KEY, 100)
      backups.markPending('abc', 100)
    }
  })
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  p.restore()
  assert.deepEqual(p.now(), { site: nine, backup: nine })
})

test('when the browser has no room for the other page\'s progress, Restore says so and Retry gives it', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  site.set(KEY, ONE)
  const { localStorage } = /** @type {any} */ (globalThis).window
  const { setItem } = localStorage
  t.after(() => { localStorage.setItem = setItem })
  localStorage.setItem = (key, text) => {
    if (text.length > THREE.length) throw new DOMException('full', 'QuotaExceededError')
    setItem(key, text)
  }
  p.restore()
  assert.deepEqual([p.now(), p.said().at(-1)], [{ site: one, backup: three }, 'Retry'])
  localStorage.setItem = setItem
  p.retry()
  assert.deepEqual(p.now(), { site: nine, backup: nine })
})

test('a digit another page typed under its own bar, not answered, does not replace the backup', async (t) => {
  const p = await pageWithBar(t)
  p.savesElsewhere(ONE)
  p.restore()
  assert.deepEqual(p.now(), { site: three, backup: three })
})

for (const copied of [false, true]) {
  test(`after × in another page and a new start there${copied ? ', which has become the backup' : ''}, Restore brings back the offered copy and its notes, and the bar offers the new start next`, async (t) => {
    const p = await pageWithBar(t, { before: () => gm.set(NOTES, { v: 0, data: { text: 'N', time: 100 } }) })
    p.answeredElsewhere()
    p.backups.rememberDismissed(KEY, 100)
    p.savesElsewhere(ONE, 'new')
    if (copied) p.copiesElsewhere()
    p.restore()
    assert.deepEqual([p.now(), p.notes()], [{ site: three, backup: one }, { site: 'N', siteChanges: undefined, backup: 'new', backupChanges: 'changes of new' }])
    p.copiesElsewhere()
    assert.equal(p.now().backup, one)
    assert.equal(p.offeredAgain(), true)
  })
}

test('Restore over another page\'s new start keeps a note written here since', async (t) => {
  const p = await pageWithBar(t, { before: () => gm.set(NOTES, { v: 0, data: { text: 'N', time: 100 } }) })
  p.answeredElsewhere()
  p.backups.rememberDismissed(KEY, 100)
  p.savesElsewhere(ONE, 'new')
  site.set(NOTES, 'mine')
  p.restore()
  assert.deepEqual([p.now().site, p.notes().site], [three, 'mine'])
})

test('Restore gives the other page\'s progress when the full storage takes no newer backup', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  fill(p.backups, 0, LIMIT_BYTES)
  p.restore()
  assert.deepEqual(p.now(), { site: nine, backup: three })
})

// SudokuPad removes the key for a board with nothing on it, and saves a board of clicks alone.
for (const [what, board] of /** @type {[string, string | null][]} */ ([['nothing', null], ['clicks alone', progress(300, 'sl:r1c1/0,sl:r1c2/0')]])) {
  test(`a page left with its bar up and ${what} on its board leaves the other page's progress in place, its notes with it`, async (t) => {
    const p = await pageWithBar(t)
    p.answeredElsewhere()
    p.savesElsewhere(NINE, 'N')
    p.leave(board)
    assert.equal(p.now().site, nine)
    assert.deepEqual([p.notes().site, p.notes().siteChanges], ['N', 'changes of N'])
  })
}

test('a page left with its bar up, no move and nothing saved elsewhere saves nothing', async (t) => {
  const p = await pageWithBar(t)
  p.leave()
  assert.equal(p.now().site, undefined)
})

test('a note taken away in the other page stays away after Restore here, though the backup holds it', async (t) => {
  const p = await pageWithBar(t, { before: () => gm.set(NOTES, { v: 0, data: { text: 'N', time: 100 } }) })
  p.answeredElsewhere()
  p.savesElsewhere(THREE, 'N')
  p.savesElsewhere(NINE)
  p.restore()
  assert.deepEqual(p.now(), { site: nine, backup: nine })
  assert.deepEqual(p.notes(), bothNotes(undefined))
})

test('Restore gives the other page\'s notes and their history with its progress, also over those of a third page that types under its bar', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE, 'N')
  // The third page finishes a note, and its progress is saved a second later.
  p.notesElsewhere('third')
  p.savesElsewhere(ONE, 'third')
  p.copiesElsewhere()
  p.restore()
  assert.deepEqual(p.now(), { site: nine, backup: nine })
  assert.deepEqual(p.notes(), bothNotes('N'))
})

test('Restore gives the other page\'s notes when it saves again over a digit typed here, which took them away', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE, 'N')
  site.set(KEY, ONE)
  site.delete(NOTES)
  site.delete(CHANGES)
  p.savesElsewhere(progress(400, `${nine},vl:8`), 'N')
  p.restore()
  assert.deepEqual(p.now(), { site: `${nine},vl:8`, backup: `${nine},vl:8` })
  assert.deepEqual(p.notes(), bothNotes('N'))
})

for (const copied of [false, true]) {
  test(`digits typed here stay the save as the page is left, and the other page's play and notes become the copy the bar offers${copied ? ', also when the backup held those digits' : ''}`, async (t) => {
    const p = await pageWithBar(t)
    p.answeredElsewhere()
    p.savesElsewhere(NINE, 'N')
    site.set(KEY, ONE)
    if (copied) p.copiesElsewhere()
    p.leave(ONE)
    p.copiesElsewhere()
    assert.deepEqual(p.now(), { site: one, backup: nine })
    assert.deepEqual([p.notes().backup, p.notes().backupChanges], ['N', 'changes of N'])
    assert.equal(p.offeredAgain(), true)
  })
}

test('digits typed here with nothing restored elsewhere leave the backup as it is, and the bar comes back', async (t) => {
  const p = await pageWithBar(t)
  p.savesElsewhere(progress(250, 'vl:8,vl:8'))
  p.leave(ONE)
  assert.deepEqual(p.now(), { site: one, backup: three })
  assert.equal(p.offeredAgain(), true)
})

test('a page left after another one typed under its bar keeps the newer play from the copy, not that page\'s digits', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  // The third page is left with its digits: it makes what it heard the backup and asks again.
  p.savesElsewhere(progress(300, 'vl:8,vl:8'))
  p.backups.backUp(KEY, { progress: NINE, notes: new Map() })
  p.backups.markPending('abc', 200)
  const played = `${nine},vl:4`
  p.savesElsewhere(progress(400, played))
  p.savesElsewhere(progress(500, 'vl:8,vl:8,vl:8'))
  p.leave(ONE)
  assert.deepEqual(p.now(), { site: one, backup: played })
  assert.equal(p.offeredAgain(), true)
})

test('a page left with nothing on its board puts back what a third page typed under its bar, and the play from the copy becomes the backup', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE, 'N')
  p.savesElsewhere(ONE)
  p.leave()
  p.copiesElsewhere()
  assert.deepEqual(p.now(), { site: one, backup: nine })
  assert.deepEqual([p.notes().site, p.notes().backup], [undefined, 'N'])
  assert.equal(p.offeredAgain(), true)
})

test('a third page that is left with nothing on its board, and puts back digits typed here, is not taken for a new start', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  site.set(KEY, ONE)
  p.emptiesAndPutsBack(ONE)
  p.leave(ONE)
  assert.deepEqual(p.now(), { site: one, backup: nine })
})

test('no bar for a copy the saved progress was played on from, and that progress is backed up again', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  p.leave(ONE)
  const played = `${nine},vl:4`
  site.set(KEY, progress(400, played))
  assert.equal(p.offeredAgain(), false)
  p.copiesElsewhere()
  assert.deepEqual(p.now(), { site: played, backup: played })
})

test('× after another page has restored closes the bar and answers nothing: that page\'s play is still there when this one is left', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE, 'N')
  p.dismiss()
  assert.equal(p.backups.dismissedTime(KEY), 0)
  p.leave()
  assert.deepEqual([p.now().site, p.notes().site], [nine, 'N'])
})

test('× here before anything is restored answers the offer, and the page looks after no other page\'s play', async (t) => {
  const p = await pageWithBar(t)
  p.dismiss()
  assert.deepEqual([p.backups.dismissedTime(KEY), p.backups.pendingTime('abc'), p.held.size], [100, undefined, 0])
  p.savesElsewhere(NINE)
  p.leave()
  assert.equal(p.now().site, undefined)
})

test('a new start in another page after × there is kept as the copy when digits typed here become the save', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.backups.rememberDismissed(KEY, 100)
  p.savesElsewhere(progress(250, 'vl:8,vl:8'))
  p.leave(ONE)
  assert.deepEqual(p.now(), { site: one, backup: 'vl:8,vl:8' })
  assert.equal(p.offeredAgain(), true)
})

test('Restore gives what the other page has played since it restored and pressed Restart', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  p.savesElsewhere(null)
  p.savesElsewhere(progress(300, 'vl:8'), 'N')
  p.savesElsewhere(progress(400, 'vl:8,vl:8'), 'N')
  p.restore()
  assert.deepEqual(p.now(), { site: 'vl:8,vl:8', backup: 'vl:8,vl:8' })
  assert.deepEqual(p.notes(), bothNotes('N'))
})

test('when the browser has room for the other page\'s progress and not its notes, Restore writes neither', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE, 'N')
  site.set(KEY, ONE)
  site.delete(NOTES)
  site.delete(CHANGES)
  const { localStorage } = /** @type {any} */ (globalThis).window
  const { setItem } = localStorage
  t.after(() => { localStorage.setItem = setItem })
  localStorage.setItem = (key, text) => {
    if (key === CHANGES) throw new DOMException('full', 'QuotaExceededError')
    setItem(key, text)
  }
  p.restore()
  assert.deepEqual([p.now().site, p.notes().site, p.said().at(-1)], [one, undefined, 'Retry'])
})

test('digits typed in other cells are not play from the copy, though they are the same digits', async (t) => {
  const p = await pageWithBar(t)
  p.leave(progress(300, 'sl:r5c1,vl:1,vl:2,vl:3'))
  assert.equal(p.offeredAgain(), true)
  p.copiesElsewhere()
  assert.equal(p.now().backup, three)
})

test('Restore gives the other page\'s play though SudokuPad cut the last move of the copy as it loaded it', async (t) => {
  const p = await pageWithBar(t, { copy: progress(100, `${three},up:,vl:4`) })
  p.answeredElsewhere()
  const played = `${three},vl:5,vl:6`
  p.savesElsewhere(progress(200, played))
  p.restore()
  assert.deepEqual(p.now(), { site: played, backup: played })
})

test('Restore gives the other page\'s play when SudokuPad\'s replays cannot be read', async (t) => {
  const p = await pageWithBar(t)
  const page = /** @type {any} */ (globalThis)
  page.Replay.decode = () => { throw new Error('changed') }
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  p.restore()
  assert.deepEqual(p.now(), { site: nine, backup: nine })
})

test('a page that has restored goes on being backed up after this one is left with digits of its own', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  p.leave(ONE)
  const played = `${nine},vl:4`
  site.set(KEY, progress(400, played))
  site.set(NOTES, 'N')
  p.copiesElsewhere()
  assert.deepEqual([p.now().backup, p.notes().backup], [played, 'N'])
})

test('a copy that waits for an answer is not replaced by play that does not go on from it', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  // A file has brought another copy since.
  gm.set(KEY, { v: 0, data: { text: progress(900, 'vl:5,vl:5'), time: 900 } })
  p.backups.markPending('abc', 900)
  p.leave(ONE)
  assert.deepEqual(p.now(), { site: one, backup: 'vl:5,vl:5' })
})

test('digits typed under a third page\'s bar are not the new start of a page whose × came first', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.backups.rememberDismissed(KEY, 100)
  p.savesElsewhere(progress(250, 'vl:8,vl:8'))
  p.savesElsewhere(progress(300, 'vl:9'))
  p.leave(ONE)
  assert.deepEqual(p.now(), { site: one, backup: 'vl:8,vl:8' })
})

test('a page left with nothing on its board does not put back a board of clicks alone', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  p.savesElsewhere(progress(300, 'sl:r1c1/0,sl:r1c2/0'))
  p.leave()
  assert.equal(p.now().site, undefined)
})

test('notes taken away by a Restart just after a save in the other page do not change the play from before it', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE, 'N')
  // The save goes a moment after it was made, and its notes with it.
  p.savesElsewhere(null, null, { after: 20 })
  p.restore()
  assert.deepEqual(p.now(), { site: nine, backup: nine })
  assert.deepEqual(p.notes(), bothNotes('N'))
})

test('a full storage keeps the backup it has, says so, and the bar comes back for it', async (t) => {
  const { mock } = t.mock.method(console, 'warn', () => {})
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  p.backups.markPending('abc', 100)
  fill(p.backups, 0, LIMIT_BYTES)
  p.leave(ONE)
  assert.match(String(mock.calls.at(-1)?.arguments[0]), /storage is full/)
  assert.equal(p.backups.latestCopyOf(KEY)?.text, THREE)
  assert.equal(p.offeredAgain(), true)
})

test('a puzzle removed from the list while its bar is up is not backed up again as the page is left', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  p.backups.removePuzzles([{ id: 'abc', href: '', time: 100 }])
  p.leave(ONE)
  assert.deepEqual([p.now().backup, p.backups.pendingTime('abc')], [undefined, undefined])
})

test('while the bar is up the page copies neither the puzzle\'s progress nor its notes, though the backup has none', async (t) => {
  const p = await pageWithBar(t)
  assert.deepEqual([...p.held], [KEY, NOTES, CHANGES])
})

test('a refused Restore puts every value back, also where they only fit once the new ones are gone', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE, 'N'.repeat(400))
  const own = progress(300, 'vl:7,'.repeat(100) + 'vl:7')
  site.set(KEY, own)
  site.delete(NOTES)
  site.delete(CHANGES)
  const { localStorage } = /** @type {any} */ (globalThis).window
  const { setItem } = localStorage
  t.after(() => { localStorage.setItem = setItem })
  localStorage.setItem = (key, text) => {
    const others = [...site].reduce((sum, [each, value]) => sum + (each === key ? 0 : value.length), 0)
    if (others + text.length > 700) throw new DOMException('full', 'QuotaExceededError')
    setItem(key, text)
  }
  p.restore()
  assert.deepEqual([site.get(KEY), site.get(NOTES), p.said().at(-1)], [own, undefined, 'Retry'])
})

const SECOND_KEY = 'progress_def'
const EIGHT = progress(150, 'vl:1,vl:2,vl:3,vl:4,vl:5,vl:6,vl:7,vl:8')
const ANEW = progress(250, 'vl:8,vl:8')
const secondBackup = () => gm.set(SECOND_KEY, { v: 0, data: { text: EIGHT, time: 150 } })

test('the bar belongs to the puzzle on screen: the next puzzle has its own, and the first one\'s is up again back on it', async (t) => {
  const p = await pageWithBar(t, { before: secondBackup })
  assert.deepEqual(p.idsOffered(), ['abc'])
  p.loads('def')
  assert.deepEqual(p.idsOffered(), ['def'])
  p.loads('abc')
  assert.deepEqual(p.idsOffered(), ['abc'])
  p.restore()
  assert.deepEqual([p.now(), site.has(SECOND_KEY)], [{ site: three, backup: three }, false])
})

test('a digit typed under the next puzzle\'s bar leaves its copy whole, also once another puzzle is open', async (t) => {
  const p = await pageWithBar(t, { before: secondBackup })
  p.loads('def')
  site.set(SECOND_KEY, ONE)
  p.copiesHere()
  assert.equal(p.backups.backupOf(SECOND_KEY).text, EIGHT)
  p.loads('abc')
  p.copiesHere()
  assert.equal(p.backups.backupOf(SECOND_KEY).text, EIGHT)
  p.loads('def')
  assert.deepEqual(p.idsOffered(), ['def'])
})

test('× answers for the puzzle on screen only', async (t) => {
  const p = await pageWithBar(t, { before: secondBackup })
  p.loads('def')
  p.dismiss()
  assert.deepEqual([p.backups.dismissedTime(SECOND_KEY), p.backups.dismissedTime(KEY)], [150, 0])
  p.loads('abc')
  assert.deepEqual(p.idsOffered(), ['abc'])
  p.loads('def')
  assert.deepEqual(p.idsOffered(), [])
})

test('a puzzle without a copy, or without an id, gets no bar and leaves no listener or held key of the one before', async (t) => {
  for (const next of ['xyz', undefined]) {
    // Every puzzle without an id is saved under this one key.
    const p = await pageWithBar(t, { before: () => gm.set('progress_undefined', { v: 0, data: { text: EIGHT, time: 150 } }) })
    p.loads(next)
    assert.deepEqual([p.idsOffered(), p.listening(), p.held.size], [[], 0, 0])
  }
})

test('a bar answered with × says nothing more when another puzzle is opened, though another page started anew before', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.backups.rememberDismissed(KEY, 100)
  p.savesElsewhere(ANEW)
  p.dismiss()
  site.set(KEY, ONE)
  p.loads('def')
  assert.deepEqual([p.now(), p.backups.pendingTime('abc')], [{ site: one, backup: three }, undefined])
})

test('the same puzzle loaded again keeps its one bar, and one whose id comes with the load gets it then', async (t) => {
  const p = await pageWithBar(t)
  p.loads('abc')
  assert.deepEqual(p.idsOffered(), ['abc'])
  p.loads(undefined)
  p.loads('abc')
  assert.deepEqual(p.idsOffered(), ['abc'])
})

test('digits typed here stay the save as another puzzle is opened, and what the other page has played is the copy offered back on the first', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE, 'N')
  site.set(KEY, ONE)
  p.loads('def')
  assert.deepEqual([p.now(), p.notes().backup], [{ site: one, backup: nine }, 'N'])
  // Left on the next puzzle, the page puts back nothing of the first.
  p.leave()
  assert.equal(p.now().site, undefined)
  p.loads('abc')
  assert.deepEqual(p.idsOffered(), ['abc'])
  p.restore()
  assert.deepEqual(p.now(), { site: nine, backup: nine })
})

test('a note written under the bar stays after Restore when the puzzle was loaded again in between there', async (t) => {
  const p = await pageWithBar(t, { before: () => gm.set(NOTES, { v: 0, data: { text: 'N', time: 100 } }) })
  site.set(KEY, ONE)
  site.set(NOTES, 'mine')
  p.loads('def')
  p.loads('abc')
  p.restore()
  assert.deepEqual([p.now().site, p.notes().site], [three, 'mine'])
})

test('with the storage full, the copy of a puzzle left under its bar is still not replaced by a digit typed there', async (t) => {
  const p = await pageWithBar(t, { before: (backups) => fill(backups, 0, LIMIT_BYTES) })
  site.set(KEY, ONE)
  p.loads('def')
  p.copiesHere()
  assert.equal(p.now().backup, three)
})
