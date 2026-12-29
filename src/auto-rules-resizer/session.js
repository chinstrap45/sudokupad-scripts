import { currentPuzzleKey } from '../../lib/store.js'
import { writeStyle, MIN_TARGET_PX } from '../../lib/basics.js'
import { addSettingsEntry } from '../../lib/settings-dialog.js'
import { offerWelcomeBar } from '../../lib/welcome-bar.js'
import { ID } from './ids.js'
import { RULES_MIN, RULES_CORNERS, isLandscape, dragRulesBox, noRulesDrag } from './fit-math.js'
import { rulesContainer, fitRulesPane } from './fit-pane.js'
import { noLimits, readLimits } from './limits.js'
import { createLimitsDialog } from './limits-dialog.js'
import { noSizing, openSizing, adoptSizings, saveSizing, savePart, stepSizing } from './sizing.js'
import { computedStyle, readingPlace, keepReadingPlace, paneScale, readableWidth } from './reading-place.js'
import { FONT_BAR_GAP_PX, CORNER_PX, TEXT_CLASS, STYLE, rulesPane, controlsColumn, installFontBar, grayFontButtons, installCorner, watchHover, placeControls, showControls, takeOffFit } from './controls.js'

/** @typedef {import('./fit-math.js').Drag} Drag */
/** @typedef {import('./fit-math.js').Sizing} Sizing */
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

/**
 * Starts the script on a SudokuPad page with the entry file's `guard` and `script`.
 * @param {Guard} guard
 * @param {{ id: string, name: string, version: string }} script
 */
export function runPage (guard, script) {
  const { features } = guard
  const { fit: rulesFit, refit: rulesRefit, sizing: savedSizing, savedMaxSize, welcomeBar, settings: settingsEntry } = features
  const state = { limits: noLimits() }
  // The sizing store reads null and drops a write once its feature is off, so a failing store leaves the fit running on the default.
  const sizingStore = guard.storeFor(savedSizing)
  const { dialogs, openDialog } = createLimitsDialog({ guard, state, rulesFit, savedSizing, savedMaxSize, settingsEntry, name: script.name, version: script.version, fitPage: () => fitPage(), restoreSizing: () => restoreSizing() })

  /** @type {MutationObserver | null} */
  let textWatch = null
  /** @type {Element | null} */
  let watchedPane = null
  /** @type {ResizeObserver | null} */
  let belowWatch = null
  /** @type {Element[]} */
  let below = []
  let fittedBelow = 0

  // The current puzzle's sizing: `wanted` is the user's own, as saved, and `applied` what the last fit could apply of it in this window. A
  // fit changes only `applied`, so a narrower window or a roomier automatic size never rewrites what is saved.
  /** @type {{ puzzle: string | null, wanted: Sizing, applied: Sizing }} */
  let sizing = { puzzle: null, wanted: noSizing(), applied: noSizing() }
  let adopted = false
  // Set by a pointer step of the A buttons (a key's step moves no pointer): the fit then leaves the bar under the pointer until the pointer leaves it, a resize or a new puzzle.
  let barKept = false
  function currentSizing () {
    const puzzle = currentPuzzleKey()
    if (sizing.puzzle !== puzzle) {
      if (!adopted) {
        adopted = true
        adoptSizings(sizingStore, Object.keys(window.localStorage))
      }
      const wanted = openSizing(sizingStore, puzzle)
      sizing = { puzzle, wanted, applied: wanted }
    }
    return sizing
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
    fitPage()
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

  // `given` is the reading place kept from before the fit came off: null is nothing to keep, and undefined reads the pane's current place.
  /**
   * @param {Place | null} [given]
   * @returns {Sizing | null}
   */
  function fitPage (given) {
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
      const board = document.getElementById('board')
      const now = currentSizing()
      const kept = given === undefined ? readingPlace(rules) : given // before the text class and the fit change the layout
      rules.classList.add(TEXT_CLASS)
      const applied = fitRulesPane({
        rules,
        container: rulesContainer(rules, computedStyle),
        controls,
        getStyle: computedStyle,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        pageTop: game.getBoundingClientRect().top,
        useSpare: !rulesRefit.off,
        boardRight: board ? board.getBoundingClientRect().right : 0,
        topClear: MIN_TARGET_PX + FONT_BAR_GAP_PX,
        bottomClear: CORNER_PX,
        fontOffsetPx: now.wanted.fontOffsetPx,
        box: now.wanted.box,
        limits: state.limits,
        readable: (/** @type {number} */ fontPx) => readableWidth(rules, fontPx)
      })
      if (applied) {
        fitted = now.applied = applied
        grayFontButtons(applied.fontEnds)
      }
      keepReadingPlace(rules, kept)
      rulesRefit.run(() => {
        watchText(rules)
        watchBelow(rules, controls)
      })
      showControls(Boolean(applied))
      if (applied) placeControls(rules, barKept)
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
      (/** @type {number} */ step) => rulesFit.run(() => {
        barKept = true
        changeSizing('fontOffsetPx', (/** @type {number} */ px) => px + step, false)
      }),
      () => rulesFit.run(() => saveCurrent('fontOffsetPx')),
      (/** @type {number} */ step) => rulesFit.run(() => changeSizing('fontOffsetPx', (/** @type {number} */ px) => px + step))
    )
    for (const corner of RULES_CORNERS) installCorner(corner, cornerHandlers(corner))
    watchHover(document, () => {
      if (!barKept) return
      barKept = false
      const rules = rulesPane()
      if (rules) rulesFit.run(() => placeControls(rules))
    })
    // SudokuPad calls resize on every layout: a new puzzle, a resize, a turn of the device. It scales the controls column to fit the
    // page as it measures it, so it measures with the fit off, or the taller pane would shrink the whole column.
    rulesRefit.run(() => rulesRefit.wrap(app, 'resize', (stock, ...args) => {
      const rules = rulesPane()
      const controls = controlsColumn()
      const kept = rules ? readingPlace(rules) : null
      barKept = false
      if (rules && controls) takeOffFit(rules, controls)
      try {
        return stock(...args)
      } finally {
        fitPage(kept)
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
    fitPage()
  }
  guard.start(start)
}
