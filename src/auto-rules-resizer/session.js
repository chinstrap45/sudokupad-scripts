import { currentPuzzleKey } from '../../lib/store.js'
import { writeStyle, MIN_TARGET_PX } from '../../lib/basics.js'
import { addSettingsEntry } from '../../lib/settings-dialog.js'
import { offerWelcomeBar } from '../../lib/welcome-bar.js'
import { ID } from './ids.js'
import { RULES_MIN, RULES_CORNERS, isLandscape, dragRulesBox, noRulesDrag, sameWindow, sameLimits, sameColumn } from './fit-math.js'
import { rulesContainer, cssSizeOf, holdOwnSize, fitRulesPane } from './fit-pane.js'
import { noLimits, readLimits } from './limits.js'
import { createLimitsDialog } from './limits-dialog.js'
import { ruleSets, showAllSets } from './rule-sets.js'
import { isDragged, noSizing, openSizing, adoptSizings, saveSizing, savePart, saveBase, stepSizing } from './sizing.js'
import { computedStyle, readingPlace, keepReadingPlace, paneScale, readableWidth } from './reading-place.js'
import { FONT_BAR_GAP_PX, CORNER_PX, TEXT_CLASS, STYLE, rulesPane, controlsColumn, installFontBar, grayFontButtons, installCorner, watchHover, placeControls, showControls, takeOffFit } from './controls.js'

/** @typedef {import('./fit-math.js').Base} Base */
/** @typedef {import('./fit-math.js').Drag} Drag */
/** @typedef {import('./fit-math.js').Sizing} Sizing */
/** @typedef {import('./fit-math.js').SizeLimits} SizeLimits */
/** @typedef {import('./reading-place.js').Place} Place */

const RESIZE_MS = 100
// The first press of the pen tool makes SudokuPad's number pad a fraction of a px taller, which can round to a whole one.
const ROUNDING_PX = 1

/**
 * @param {() => unknown} fn
 * @param {number} ms
 * @param {(fn: () => void, ms: number) => unknown} [schedule]
 * @param {(timer: unknown) => void} [cancel]
 */
export function makeTrailing (fn, ms, schedule = setTimeout, cancel = clearTimeout) {
  /** @type {unknown} */
  let timer = null
  return () => {
    cancel(timer)
    timer = schedule(() => {
      timer = null
      fn()
    }, ms)
  }
}

const viewportSize = () => ({ width: window.innerWidth, height: window.innerHeight })

// Where the board ends on the right at zoom 1. Test Large Puzzle UI zooms and pans by the board's transform, around the point its inline `left` puts its middle on, and keeps the scale of zoom 1 in `baseScale`.
function boardEdge () {
  const board = document.getElementById('board')
  if (!board) return 0
  const large = Framework.features?.largepuzzle
  if (!large?.featureEnabled || !Number.isFinite(large.baseScale)) return board.getBoundingClientRect().right
  return board.offsetParent.getBoundingClientRect().left + board.offsetLeft + board.offsetWidth * large.baseScale / 2
}

/**
 * Starts the script on a SudokuPad page with the entry file's `guard` and `script`.
 * @param {Guard} guard
 * @param {{ id: string, name: string, version: string }} script
 */
export function runPage (guard, script) {
  const { features } = guard
  const { fit: rulesFit, refit: rulesRefit, sets: rulesSets, sizing: savedSizing, savedMaxSize, welcomeBar, settings: settingsEntry } = features
  /** @type {{ limits: SizeLimits }} */
  const state = { limits: noLimits() }
  // The sizing store reads null and drops a write once its feature is off, so a failing store leaves the fit running on the default.
  const sizingStore = guard.storeFor(savedSizing)
  const { dialogs, openDialog } = createLimitsDialog({ guard, state, rulesFit, savedSizing, savedMaxSize, settingsEntry, name: script.name, version: script.version, fitPage: () => fitAgain(), restoreSizing: () => restoreSizing() })

  /** @type {MutationObserver | null} */
  let textWatch = null
  /** @type {Element | null} */
  let watchedPane = null
  /** @type {ResizeObserver | null} */
  let belowWatch = null
  /** @type {Element[]} */
  let below = []
  let fittedBelow = 0
  // The size the pane had when SudokuPad last laid the column out for it, which rules that change with no layout do not have.
  /** @type {import('./fit-math.js').Size | undefined} */
  let laidOut
  // Set while SudokuPad lays the page out for a new fit, which the base on the page takes no part in.
  let baseDropped = false
  /** @type {ReturnType<typeof showAllSets>} */
  let allSets = null

  // The current puzzle's sizing: `wanted` is the user's own, as saved, and `applied` what the last fit could apply of it in this window. A
  // fit changes only `applied`, so a narrower window or a roomier automatic size never rewrites what is saved.
  // `opening` holds until the player's first press or key while no dialog is open: rules that change before it come from SudokuPad (a support link, emoji pictures), and the pane is fitted to them.
  /** @type {{ puzzle: string | null, wanted: Sizing, applied: Sizing, opening: boolean }} */
  let sizing = { puzzle: null, wanted: noSizing(), applied: noSizing(), opening: true }
  let adopted = false
  function currentSizing () {
    const puzzle = currentPuzzleKey()
    if (sizing.puzzle !== puzzle) {
      if (!adopted) {
        adopted = true
        adoptSizings(sizingStore, Object.keys(window.localStorage))
      }
      const wanted = openSizing(sizingStore, puzzle)
      sizing = { puzzle, wanted, applied: wanted, opening: true }
    }
    return sizing
  }

  // The bases fitted to the window and the limits as they are now, the one to use first: the pane's on the page, once the puzzle is open, and the one saved with the puzzle's drag.
  function basesHere () {
    const { wanted, applied, opening } = currentSizing()
    const viewport = viewportSize()
    /** @param {Base | undefined} base */
    const here = (base) => (base && sameWindow(base, viewport) && sameLimits(base, state.limits) ? base : undefined)
    return { held: opening || baseDropped ? undefined : here(applied.box.base), saved: isDragged(wanted.box) ? here(wanted.box.base) : undefined }
  }

  // The A buttons, a corner drag, a double click on a corner and Reset puzzle size are the only changes to a saved sizing. `change` takes the `part` the last fit applied
  // (`fontOffsetPx` or `box`), so a step starts from what is on the page.
  /**
   * @template {keyof Sizing} P
   * @param {P} part
   * @param {(applied: Sizing[P]) => Sizing[P]} change
   * @param {boolean} [save]
   */
  function changeSizing (part, change, save = true) {
    const now = currentSizing()
    stepSizing(sizingStore, now, part, change, fitPage, save)
  }

  // `part` is the one the tab changed; none saves the whole sizing.
  /** @param {keyof Sizing} [part] */
  function saveCurrent (part) {
    const now = currentSizing()
    if (part) savePart(sizingStore, now.puzzle, part, now.wanted)
    else saveSizing(sizingStore, now.puzzle, now.wanted)
  }

  /**
   * @param {(wanted: Sizing) => Sizing} [restore]
   * @param {keyof Sizing} [part]
   */
  function restoreSizing (restore = noSizing, part) {
    const now = currentSizing()
    now.wanted = restore(now.wanted)
    fitAgain(true)
    saveCurrent(part)
  }

  /** @param {Sizing} wanted */
  const withoutBox = (wanted) => ({ ...wanted, box: noRulesDrag() })

  // Other SudokuPad features write into the pane after it is shown, some without a layout pass (a support link, emoji images).
  // The observer follows the pane if SudokuPad replaces it. Not the attributes: the fit's own writes are styles.
  /** @param {Element} rules */
  function watchText (rules) {
    if (!textWatch || rules === watchedPane) return
    textWatch.disconnect()
    textWatch.observe(rules, { childList: true, subtree: true, characterData: true })
    watchedPane = rules
  }

  // A new automatic size is the one the longest set of the puzzle's rules needs, whichever set is shown, so SudokuPad lays the page out and the pane is measured with every set in it.
  // The page is not drawn in between, and the watch for changed rules is told nothing.
  /**
   * @template T
   * @param {HTMLElement} rules
   * @param {() => T} measure
   * @returns {T}
   */
  function withAllSets (rules, measure) {
    allSets = rulesSets.run(() => showAllSets(rules, Framework.app.puzzle), () => null)
    if (!allSets) return measure()
    try {
      return measure()
    } finally {
      allSets.remove()
      allSets = null
      textWatch?.takeRecords()
    }
  }

  // The height of the column's parts under the pane, which a button added, hidden or wrapped changes with no layout pass of SudokuPad's. In css px, so a rescaled column is no change.
  const belowHeight = () => below.reduce((sum, el) => sum + /** @type {HTMLElement} */ (el).offsetHeight, 0)

  // The height is noted after each fit, so one the fit itself changed (a wider pane can unwrap a row) sets off no other fit.
  /**
   * @param {Element} rules
   * @param {Element} controls
   */
  function watchBelow (rules, controls) {
    if (!belowWatch) return
    below = [...controls.children].filter((el) => !el.contains(rules))
    fittedBelow = belowHeight()
    belowWatch.disconnect()
    for (const el of below) belowWatch.observe(el)
  }

  // Once the window stops changing, so a resize saves once.
  const saveBaseSoon = makeTrailing(() => rulesFit.run(() => saveBase(sizingStore, currentSizing())), RESIZE_MS)

  // A new fit in a layout that stands, `dropBase` also of a pane whose size still holds. SudokuPad laid that out for the set of rules shown when a drag was saved by a version that measured no other, so a puzzle with sets is laid out again.
  /** @param {boolean} [dropBase] */
  function fitAgain (dropBase = false) {
    if (rulesRefit.off || !rulesSets.run(() => ruleSets(Framework.app.puzzle).length > 0, () => false)) return fitPage({ again: dropBase })
    baseDropped = dropBase
    try {
      Framework.app.resize()
    } finally {
      baseDropped = false
    }
  }

  // `given` is the reading place kept from before the fit came off: null is nothing to keep, and undefined reads the pane's current place.
  // `again` takes the pane off the base it has on the page: it goes back to the one saved with its drag, or is fitted again.
  /**
   * @param {{ given?: Place | null, again?: boolean }} [options]
   * @returns {Sizing | null}
   */
  function fitPage ({ given, again = false } = {}) {
    /** @type {Sizing | null} */
    let fitted = null
    rulesFit.run(() => {
      const rules = rulesPane()
      const controls = controlsColumn()
      if (!rules || !controls) return
      const game = document.querySelector('.game')
      if (!game || !isLandscape(game.getBoundingClientRect())) {
        belowWatch?.disconnect() // portrait stays as SudokuPad lays it out, until a fit watches again
        takeOffFit(rules, controls)
        showControls(false)
        return
      }
      const now = currentSizing()
      const kept = given === undefined ? readingPlace(rules) : given // before the text class and the fit change the layout
      const { held, saved } = basesHere()
      let own = laidOut
      if (!own || rulesRefit.off) {
        takeOffFit(rules, controls)
        own = withAllSets(rules, () => cssSizeOf(rules, computedStyle))
      }
      rules.classList.add(TEXT_CLASS)
      const applied = fitRulesPane({
        rules,
        container: rulesContainer(rules, computedStyle),
        controls,
        getStyle: computedStyle,
        viewport: viewportSize(),
        pageTop: game.getBoundingClientRect().top,
        useSpare: !rulesRefit.off,
        boardRight: boardEdge(),
        own,
        base: (again ? undefined : held) ?? saved,
        topClear: MIN_TARGET_PX + FONT_BAR_GAP_PX,
        bottomClear: CORNER_PX,
        fontOffsetPx: now.wanted.fontOffsetPx,
        box: now.wanted.box,
        limits: state.limits,
        readable: (/** @type {number} */ fontPx) => readableWidth(rules, fontPx, allSets ? allSets.text() : rules.textContent),
        withAllSets: (fit) => withAllSets(rules, fit)
      })
      if (applied) {
        fitted = now.applied = applied
        if (!now.opening) saveBaseSoon()
        grayFontButtons(applied.fontEnds)
      }
      keepReadingPlace(rules, kept)
      rulesRefit.run(() => {
        watchText(rules)
        watchBelow(rules, controls)
      })
      showControls(Boolean(applied))
      if (applied) placeControls(rules)
    })
    return fitted
  }

  // The box at the press, which Escape and a lost pointer put back. A drag fits on each move but saves once, on release.
  /** @param {string} corner */
  function cornerHandlers (corner) {
    /** @type {{ now: ReturnType<typeof currentSizing>, box: Drag } | null} */
    let pressed = null
    return {
      onMove: (/** @type {number} */ dx, /** @type {number} */ dy) => dragRules(corner, dx, dy),
      onPress: () => rulesFit.run(() => { pressed = { now: currentSizing(), box: currentSizing().wanted.box } }),
      onEnd: (/** @type {boolean} */ committed) => rulesFit.run(() => {
        const { now, box } = pressed
        if (committed) savePart(sizingStore, now.puzzle, 'box', now.wanted)
        else if (now.wanted.box !== box) {
          now.wanted = { ...now.wanted, box }
          fitPage()
        }
      }),
      onReset: () => rulesFit.run(() => restoreSizing(withoutBox, 'box'))
    }
  }

  // The drag reads the puzzle's id, so it is the fit's.
  /**
   * @param {string} corner
   * @param {number} dx
   * @param {number} dy
   */
  function dragRules (corner, dx, dy) {
    rulesFit.run(() => {
      const rules = rulesPane()
      if (!rules) return
      const paneSize = rules.getBoundingClientRect()
      const scale = paneScale(rules)
      const minSize = { width: RULES_MIN.width * scale, height: RULES_MIN.height * scale }
      changeSizing('box', (/** @type {Drag} */ box) => dragRulesBox(box, corner, dx, dy, paneSize, minSize), false)
    })
  }

  /** @param {SudokuPadApp} app */
  const start = (app) => {
    state.limits = savedMaxSize.run(() => readLimits(Framework), noLimits)
    addSettingsEntry(dialogs, settingsEntry, { name: 'rulesresizer', content: script.name, open: openDialog })
    offerWelcomeBar({ script: script.id, name: script.name, store: guard.storeFor(welcomeBar), feature: welcomeBar, settings: settingsEntry, open: openDialog })
    writeStyle(`${ID}-style`, STYLE)
    // A hold fits on each step and saves once, when it ends, as a corner drag does.
    installFontBar(
      (/** @type {number} */ step) => rulesFit.run(() => changeSizing('fontOffsetPx', (/** @type {number} */ px) => px + step, false)),
      () => rulesFit.run(() => saveCurrent('fontOffsetPx')),
      (/** @type {number} */ step) => rulesFit.run(() => changeSizing('fontOffsetPx', (/** @type {number} */ px) => px + step))
    )
    for (const corner of RULES_CORNERS) installCorner(corner, cornerHandlers(corner))
    watchHover(document)
    // A press on a dialog (Start Puzzle) is part of opening the puzzle. On the way down, before SudokuPad acts on the event.
    for (const type of ['pointerdown', 'keydown']) {
      window.addEventListener(type, () => { if (sizing.opening && !document.querySelector('.dialog')) sizing.opening = false }, { capture: true })
    }
    // SudokuPad calls resize on every layout: a new puzzle, a resize, a turn of the device. It scales the controls column to fit the
    // page as it measures it, so it measures with the fit off, or the taller pane would shrink the whole column, and with the pane at the size it had in the base, or other rules would.
    rulesRefit.run(() => rulesRefit.wrap(app, 'resize', (stock, ...args) => {
      const rules = rulesPane()
      const controls = controlsColumn()
      const kept = rules ? readingPlace(rules) : null
      /** @type {Base | undefined} */
      let base
      const measureOwn = () => {
        takeOffFit(rules, controls)
        if (base) holdOwnSize(rules, base.own)
        const own = cssSizeOf(rules, computedStyle)
        laidOut = own.width > 0 ? own : undefined
      }
      if (rules && controls) {
        takeOffFit(rules, controls)
        rulesFit.run(() => {
          const { held, saved } = basesHere()
          base = held ?? saved
        })
      }
      // SudokuPad scales the column by the pane's height, so it lays it out with the pane measured here still in place.
      const layOut = () => {
        rulesFit.run(measureOwn)
        return stock(...args)
      }
      let again = false
      try {
        if (!rules || !controls) return stock(...args)
        const result = base || rulesFit.off ? layOut() : withAllSets(rules, layOut)
        // The buttons changed, so the pane is fitted again: SudokuPad lays the column out afresh, as for a resized window.
        again = Boolean(base && !sameColumn(base.column, controls.getBoundingClientRect()))
        if (again) {
          base = undefined
          rulesRefit.run(() => withAllSets(rules, layOut))
        }
        return result
      } finally {
        fitPage({ given: kept, again })
      }
    }))
    const refitSoon = makeTrailing(fitPage, RESIZE_MS)
    window.addEventListener('resize', refitSoon)
    rulesRefit.run(() => {
      textWatch = new window.MutationObserver(refitSoon)
      // Only SudokuPad's own layout sets the controls' scale, which another line under the pane changes; the wrap above then fits the pane.
      const layoutSoon = makeTrailing(() => app.resize(), RESIZE_MS)
      belowWatch = new window.ResizeObserver(rulesRefit.bind(() => { if (Math.abs(belowHeight() - fittedBelow) > ROUNDING_PX) layoutSoon() }))
    })
    // SudokuPad may have laid this page out for other rules than it shows now, or than a saved drag was made on.
    if (rulesRefit.off) fitPage()
    else app.resize()
  }
  guard.start(start)
}
