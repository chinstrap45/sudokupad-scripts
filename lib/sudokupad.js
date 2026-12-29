/* global Framework */ // eslint-disable-line no-redeclare
import { megapackInfo } from './boot.js'
export const NOTICE_HOST_ID = 'sudokupad-scripts-notices'
// The dialog overlay and the notice host are both children of <body>, in either order. No `:has()` on <body>: beside another script's it restyled much of the page for every mark on a big board.
/** @param {string} [holding] a selector the open dialog must hold */
export const hostWithDialog = (holding = '') => `:is(.dialog-overlay${holding && `:has(${holding})`} ~ #${NOTICE_HOST_ID}, #${NOTICE_HOST_ID}:has(~ .dialog-overlay ${holding}))`
export const BOARD_SELECTOR = '#board'
// The board SVG's layers that hold the solver's own marks, not the puzzle's drawing.
export const SOLVER_LAYER_IDS = ['cell-highlights', 'cell-errors', 'cell-pen', 'cell-pencilmarks', 'cell-candidates', 'cell-values']
export const CONTROLS_SELECTOR = '#controls'
// SudokuPad's own button purple, as its icons draw it: the one purple of every script's bar, panel and focus ring.
export const SUDOKUPAD_PURPLE = '#6a1b9a'
const REPORT_URL = 'https://github.com/chinstrap45/sudokupad-scripts/issues/new'
// A script's install address, its header's `@downloadURL`. Its id is its file's name, except where the file moved and the id kept the old name so saved settings carry over.
/** @type {Record<string, string>} */
const MOVED_FILES = { 'color-by-digit': 'auto-color-cells' }
/** @param {string} script */
export const installUrl = (script) => `https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/${MOVED_FILES[script] ?? script}.user.js`
/**
 * @param {string} name
 * @param {string[]} labels
 */
const offSentence = (name, labels) => `${name}: ${labels.join(', ')} ${labels.length === 1 ? 'is' : 'are'} off because SudokuPad changed.`
// The page's assets carry SudokuPad's version as `?v=` (docs/research/sudokupad-version-signal.md); live/cache.mjs reads it the same way.
const PAGE_VERSION = /\?v=(\d+(?:\.\d+)+)/
/** @type {Record<string, (value: unknown) => boolean>} */
const INTERNAL_KINDS = {
  function: (value) => typeof value === 'function',
  array: Array.isArray,
  integer: Number.isInteger,
  number: (value) => typeof value === 'number',
  object: (value) => Boolean(value) && typeof value === 'object'
}

// A path's first part names a root (`Framework`, `ToolPen`): SudokuPad declares them with `const`, so they are not on `window`.
/**
 * @param {Record<string, any>} roots
 * @param {string} path
 */
function readInternal (roots, path) {
  const [root, ...keys] = path.split('.')
  return keys.reduce((owner, key) => (owner === undefined || owner === null ? undefined : owner[key]), roots[root])
}

/**
 * @param {Record<string, Partial<Pick<FeatureDeclaration, 'needs'>>>} features
 * @param {Record<string, any>} roots
 * @returns {Map<string, string[]>}
 */
export function lackingInternals (features, roots) {
  const lacking = new Map()
  Object.entries(features).forEach(([name, { needs }]) => {
    const missing = Object.entries(needs).find(([path, kind]) => !INTERNAL_KINDS[kind](readInternal(roots, path)))
    if (missing) lacking.set(missing[0], [...(lacking.get(missing[0]) || []), name])
  })
  return lacking
}

/** @param {Document} doc */
export function sudokupadVersion (doc) {
  const found = PAGE_VERSION.exec(doc.documentElement.outerHTML)
  return found ? found[1] : null
}

// One key for every script, so a reader finds every feature any script turned off.
export const ERROR_LOG_KEY = 'sudokupad-scripts-error-log'
export const ERROR_LOG_LIMIT = 50
// A write the browser refuses (a full localStorage) is the browser's doing, not a SudokuPad change.
/** @param {any} error */
export const isRefusedWrite = (error) => Boolean(error) && error.name === 'QuotaExceededError'

// A report is a URL, and GitHub refuses a long one.
const REPORT_STACK_LIMIT = 1200

// Oldest first. Throws when the storage is blocked or the saved text is not a list, so a caller never mistakes either for an empty log.
/**
 * @param {Storage} store
 * @returns {any[]}
 */
export function readErrorLog (store) {
  const saved = store.getItem(ERROR_LOG_KEY)
  if (saved === null) return []
  const log = JSON.parse(saved)
  if (!Array.isArray(log)) throw new Error('the saved error log is not a list')
  return log
}

// Throws when the storage is blocked, so a caller never reports a clear that did not happen.
/** @param {Storage} store */
export function clearErrorLog (store) {
  store.removeItem(ERROR_LOG_KEY)
}

// V8's stack opens with the error's own line (`TypeError: message`); Firefox's holds only frames.
/**
 * @param {string} headline
 * @param {unknown} stack
 */
const withStack = (headline, stack) => (typeof stack !== 'string' || stack === '' ? headline : stack.startsWith(headline) ? stack : `${headline}\n${stack}`)

/** @param {any[]} log */
export function formatErrorLog (log) {
  if (log.length === 0) return 'The error log is empty.'
  return [...log].reverse().map((record) => [
    `${record.time} ${record.script}@${record.version} on SudokuPad ${record.sudokupad || 'unknown'}: ${record.feature}`,
    `  ${record.url}`,
    record.missing
      ? `  SudokuPad has no ${record.missing}`
      : withStack(record.name ? `${record.name}: ${record.message}` : record.message, record.stack).split('\n').map((line) => `  ${line}`).join('\n')
  ].join('\n')).join('\n\n')
}

// The one report address. `alone` is a script that is its own owner: its report has no "Part:" lines. Inside the Megapack the report names it,
// and each part that failed with its version.
/**
 * @param {{ name: string, version: string }} owner
 * @param {{ name: string, version: string, off: OffReason[] }[]} parts
 * @param {string | null} sudokupad
 * @param {boolean} alone
 */
function reportAddress (owner, parts, sudokupad, alone) {
  const shownVersion = sudokupad || 'unknown'
  /** @param {OffReason[]} off */
  const labelsOf = (off) => off.map((feature) => feature.label).join(', ')
  const body = [
    `Script: ${owner.name} ${owner.version}`,
    `SudokuPad version: ${shownVersion}`,
    '',
    ...parts.flatMap(({ name, version, off }) => [
      ...(alone ? [] : [`Part: ${name} ${version}`]),
      ...off.map(({ label, why }) => `- ${label}: ${typeof why === 'string' ? `SudokuPad has no ${why}` : withStack(String(why), why && why.stack).slice(0, REPORT_STACK_LIMIT)}`)
    ])
  ].join('\n')
  const title = `${owner.name}: ${parts.map(({ name, off }) => (alone ? labelsOf(off) : `${name} ${labelsOf(off)}`)).join('; ')} off on SudokuPad ${shownVersion}`
  return `${REPORT_URL}?${new URLSearchParams({ title, body })}`
}

/** @param {{ name: string, version: string, sudokupad: string | null, off: OffReason[] }} report */
export function reportUrl ({ name, version, sudokupad, off }) {
  return reportAddress({ name, version }, [{ name, version, off }], sudokupad, true)
}

// The parts of the Megapack that have something to say share one bar: each guard files what it shows here, and the bar is drawn from all of them.
/** @type {Map<string, { name: string, version: string, shown: OffReason[], sudokupad: string | null, dismiss: () => void }>} */
const megapackParts = new Map()
/** @type {any} */
let megapackBar = null

/**
 * @param {Document} doc
 * @param {{ script: string, name: string, version: string }} megapack
 */
function showMegapackBar (doc, megapack) {
  if (megapackBar) megapackBar.remove()
  megapackBar = null
  const parts = [...megapackParts.values()].filter(({ shown }) => shown.length > 0)
  if (parts.length === 0 || !doc.body) return
  megapackBar = drawBar(
    doc,
    megapack.script,
    `${megapack.name}: ${parts.map(({ name, shown }) => `${name} (${shown.map((reason) => reason.label).join(', ')})`).join(', ')} ${parts.length === 1 && parts[0].shown.length === 1 ? 'is' : 'are'} off because SudokuPad changed.`,
    () => {
      parts.forEach((part) => part.dismiss())
      showMegapackBar(doc, megapack)
    },
    reportAddress(megapack, parts.map(({ name, version, shown }) => ({ name, version, off: shown })), parts[0].sudokupad, false)
  )
}

const NOTICE_HOST_CSS = 'position: fixed; left: 50%; bottom: 8px; transform: translateX(-50%); z-index: 10000; display: flex; flex-direction: column; gap: 4px; align-items: center;'
export const NOTICE_BAR_CSS = `display: flex; align-items: center; gap: 8px; padding: 6px 8px 6px 14px; border-radius: 6px; background: ${SUDOKUPAD_PURPLE}; color: #fff; font: 14px/1.3 sans-serif; box-shadow: 0 2px 6px rgba(0, 0, 0, .3);`
const NOTICE_LINK_CSS = 'color: #fff; font-weight: bold; text-decoration: underline; white-space: nowrap;'
const NOTICE_DISMISS_CSS = 'background: none; border: none; color: #fff; font-size: 18px; line-height: 1; padding: 0 4px; cursor: pointer;'

/** @param {Document} doc */
export function noticeHost (doc) {
  let host = doc.getElementById(NOTICE_HOST_ID)
  if (!host) {
    host = doc.createElement('div')
    host.id = NOTICE_HOST_ID
    host.style.cssText = NOTICE_HOST_CSS
    // SudokuPad's press listeners are on `window` and go by coordinates (its `mousedown`, the one the live test needs stopped), so a press on a bar would act on the board under it. The bars' buttons use `click`, which goes on.
    host.addEventListener('mousedown', (event) => event.stopPropagation())
    doc.body.append(host)
  }
  return host
}

/** @param {Document} doc */
export function dismissButton (doc) {
  const dismiss = doc.createElement('button')
  dismiss.type = 'button'
  dismiss.textContent = '×'
  dismiss.title = 'Dismiss'
  dismiss.setAttribute('aria-label', 'Dismiss')
  dismiss.style.cssText = NOTICE_DISMISS_CSS
  return dismiss
}

/**
 * @param {Document} doc
 * @param {string} text
 * @param {string} href
 */
function noticeLink (doc, text, href) {
  const link = doc.createElement('a')
  link.href = href
  link.target = '_blank'
  link.rel = 'noopener'
  link.textContent = text
  link.style.cssText = NOTICE_LINK_CSS
  return link
}

// The one notice bar: `text`, and with a `report` address the update and report links, then the dismiss button.
/**
 * @param {Document} doc
 * @param {string} script
 * @param {string} text
 * @param {() => void} onDismiss
 * @param {string} [report]
 */
function drawBar (doc, script, text, onDismiss, report) {
  const host = noticeHost(doc)
  const bar = doc.createElement('div')
  bar.setAttribute('data-script', script)
  bar.style.cssText = NOTICE_BAR_CSS
  const span = doc.createElement('span')
  span.textContent = text
  const dismiss = dismissButton(doc)
  dismiss.addEventListener('click', onDismiss)
  bar.append(span, ...(report === undefined ? [] : [noticeLink(doc, 'Check for an update', installUrl(script)), noticeLink(doc, 'Report', report)]), dismiss)
  host.append(bar)
  return bar
}

// SudokuPad loads some features (`Framework.features.largepuzzle`) as separate files, which may arrive after `Framework.getApp` resolves.
const LATE_WAIT_MS = 5000
const LATE_POLL_MS = 50

// `features` maps a name to `{ label, needs, onSkip, late }`: `label` is what the bar and the console call it, `needs` maps each internal's
// path to its kind (a key of INTERNAL_KINDS), `onSkip` undoes what the feature left on the page, and a `late` feature's internals are
// probed by its `whenPresent` instead of by `probe`. `probe`'s `store`, SudokuPad's Framework unless given, holds a dismissal under
// `<script>-notice`.
/** @param {{ script: string, name: string, version: string, features: Record<string, FeatureDeclaration> }} guard */
export function createGuard ({ script, name, version, features }) {
  /** @type {(OffReason & { name: string })[]} */
  const reasons = []
  /** @type {{ store: Store, doc: Document, sudokupad: string | null } | null} */
  let page = null

  const dismissKey = `${script}-notice`
  // A dismissal is saved only under a SudokuPad version read from the page: one saved with none would match every later version that
  // also has none. A store with no getData or setData (a SudokuPad that changed), or one that throws (a frame with storage blocked),
  // cannot save one either. Without a save, a dismissal holds for this page load only.
  /** @type {string[]} */
  const dismissedHere = []
  let storeFailed = false
  const savesDismissals = () => !storeFailed && page.sudokupad !== null && typeof page.store.getData === 'function' && typeof page.store.setData === 'function'
  /**
   * @template T
   * @param {() => T} fn
   * @returns {T | null}
   */
  function useStore (fn) {
    try {
      return fn()
    } catch (error) {
      storeFailed = true
      console.warn(`${script}: a dismissal of the notice bar cannot be saved, so it holds for this page load only:`, error)
      return null
    }
  }
  const dismissed = () => {
    const saved = savesDismissals() ? useStore(() => page.store.getData(dismissKey)) : null
    return [...(saved && saved.version === page.sudokupad && Array.isArray(saved.features) ? saved.features : []), ...dismissedHere]
  }

  // Every feature turned off is kept, shown or not. A blocked or unreadable storage costs the record, never the page. A missing internal
  // is the same fact on every load, so one already recorded for this script version and SudokuPad version is not recorded again: it
  // would push the one-off throw out of the newest 50.
  /** @type {string | null} */
  let sudokupad = null
  let logFailed = false
  // `why` is anything a feature threw, or the name of a missing internal.
  /**
   * @param {string} label
   * @param {any} why
   */
  function recordFeatureOff (label, why) {
    if (logFailed) return
    const fields = typeof why === 'string' ? { missing: why } : { name: why && why.name, message: String(why && why.message !== undefined ? why.message : why), stack: why && why.stack }
    try {
      const log = readErrorLog(globalThis.localStorage)
      /** @param {Record<string, unknown>} record */
      const same = (record) => record.script === script && record.version === version && record.sudokupad === sudokupad && record.feature === label && record.missing === fields.missing
      if (fields.missing && log.some(same)) return
      log.push({ time: new Date().toISOString(), script, version, sudokupad, feature: label, url: globalThis.location.href, ...fields })
      globalThis.localStorage.setItem(ERROR_LOG_KEY, JSON.stringify(log.slice(-ERROR_LOG_LIMIT)))
    } catch (error) {
      logFailed = true
      console.warn(`${script}: the error log cannot be saved, so ${label} and later features turned off are not recorded:`, error)
    }
  }

  // A dismissal is kept for this page load and, where it can be saved, for this SudokuPad version.
  /** @param {OffReason[]} shown */
  const dismissShown = (shown) => {
    dismissedHere.push(...shown.map((reason) => /** @type {OffReason & { name: string }} */ (reason).name))
    if (savesDismissals()) useStore(() => page.store.setData(dismissKey, { version: page.sudokupad, features: dismissed() }))
  }

  /** @type {HTMLElement | null} */
  let bar = null
  function showNotice () {
    if (bar) bar.remove()
    bar = null
    const gone = dismissed()
    const shown = reasons.filter((reason) => !gone.includes(reason.name))
    const megapack = megapackInfo()
    if (megapack && megapack.script !== script) {
      if (shown.length === 0) megapackParts.delete(script)
      else {
        megapackParts.set(script, {
          name,
          version,
          shown,
          sudokupad: page.sudokupad,
          dismiss: () => {
            dismissShown(shown)
            megapackParts.delete(script)
          }
        })
      }
      showMegapackBar(page.doc, megapack)
      return
    }
    if (shown.length === 0 || !page.doc.body) return
    bar = drawBar(page.doc, script, offSentence(name, shown.map((reason) => reason.label)), () => {
      dismissShown(shown)
      showNotice()
    }, reportUrl({ name, version, sudokupad: page.sudokupad, off: shown }))
  }

  const told = new Set()
  /** @param {string} text */
  function tell (text) {
    if (told.has(text) || !page || !page.doc.body) return
    told.add(text)
    const message = drawBar(page.doc, script, text, () => message.remove())
  }

  /** @type {(() => void)[]} */
  const offListeners = []

  // While a dialog action (`runInDialog`) runs, a store write that throws goes on, marked here, through every `run` to the caller.
  let dialogActions = 0
  const storeFailures = new WeakSet()
  /** @param {string} label */
  const turnedOff = (label) => new Error(`${name} turned off its ${label}`)

  // The feature's own `run` hands back the fallback's result, which is `undefined` by default, so it is any here and `Feature` types it as the caller's.
  /**
   * @param {string} featureName
   * @param {Partial<FeatureDeclaration> & { label: string }} declared
   * @returns {Feature}
   */
  function createFeature (featureName, declared) {
    const { label, onSkip } = declared
    /** @type {(() => void)[]} */
    const undos = onSkip ? [onSkip] : []
    /** @type {Omit<Feature, 'run'> & { run (fn: () => any, fallback?: () => any): any }} */
    const feature = {
      label,
      off: false,
      skip (why, installed = true) {
        if (feature.off) return
        feature.off = true
        reasons.push({ name: featureName, label, why })
        recordFeatureOff(label, why)
        if (installed) {
          console.warn(`${script}: ${label} skipped because SudokuPad changed:`, why)
          for (const undo of undos) {
            try {
              undo()
            } catch (error) {
              // Best effort: the feature is off already, and what it left behind stays until the page reloads.
              console.warn(`${script}: could not undo ${label}:`, error)
            }
          }
        }
        if (page) showNotice()
        offListeners.forEach((listener) => listener())
      },
      // The page code hands over what a failure of this feature undoes, where it installs the thing to undo; they run after the declared `onSkip`.
      onSkip (undo) {
        undos.push(undo)
      },
      // For a `late` feature: runs `fn` once its internals are there, or turns the feature off after LATE_WAIT_MS. Polled, since SudokuPad announces no event when a feature file has loaded.
      async whenPresent (fn) {
        const lacking = () => lackingInternals({ [featureName]: declared }, currentRoots())
        // With no app (no `Framework.getApp`) SudokuPad is not the one this script knows, so there is nothing to wait for.
        const patience = currentRoots().app === undefined ? 0 : LATE_WAIT_MS
        for (let waited = 0; lacking().size > 0 && waited < patience; waited += LATE_POLL_MS) {
          await new Promise((resolve) => setTimeout(resolve, LATE_POLL_MS))
        }
        const [missing] = lacking().keys()
        if (missing === undefined) return feature.run(fn)
        reportMissing(missing, [featureName])
      },
      run (fn, fallback = () => {}) {
        if (feature.off) return fallback()
        /** @param {any} error */
        const failed = (error) => {
          if (storeFailures.has(error)) throw error
          feature.skip(error)
          return fallback()
        }
        try {
          const result = fn()
          // An async function's rejection is a throw too; a promise that succeeds gives its caller the same value.
          return typeof result?.then === 'function' ? result.then(undefined, failed) : result
        } catch (error) {
          return failed(error)
        }
      },
      bind (handler, fallback) {
        return (...args) => feature.run(() => handler(...args), fallback)
      },
      // An action the user asked for in a dialog: its throw goes on to the caller and leaves the feature on, so the caller can write the
      // earlier values back and say why; one with the feature off throws saying so. A store write that fails in it throws on too.
      runInDialog (fn) {
        if (feature.off) throw turnedOff(label)
        dialogActions++
        try {
          return fn()
        } finally {
          dialogActions--
        }
      },
      // SudokuPad's code runs only through `stock` or `stock.sudokupad`, so a throw from it passes through as SudokuPad's own. After the
      // body's own throw, the original runs only if nothing was sent for this event: a click half sent must not be sent again. A call
      // that sends nothing (`stock.sudokupad(fn, false)`) leaves the original to run.
      wrap (owner, method, body) {
        const original = owner[method]
        owner[method] = /** @param {any[]} args SudokuPad's own arguments, passed on whole */ function (...args) {
          if (feature.off) return original.apply(this, args)
          let reached = false
          let result
          /** @type {{ error: unknown } | null} */
          let failure = null
          /**
           * @template T
           * @param {() => T} fn
           * @param {boolean} [sends]
           * @returns {T}
           */
          const callSudokupad = (fn, sends = true) => {
            if (sends) reached = true
            try {
              return fn()
            } catch (error) {
              failure = { error }
              throw error
            }
          }
          // The arguments and result are SudokuPad's own method's, whatever it takes and gives.
          /** @type {{ (...stockArgs: any[]): any, sudokupad?: (fn: () => any, sends?: boolean) => any }} */
          const stock = (...stockArgs) => callSudokupad(() => { result = original.apply(this, stockArgs); return result })
          stock.sudokupad = callSudokupad
          try {
            return body.call(this, stock, ...args)
          } catch (error) {
            if (failure && failure.error === error) throw error
            feature.skip(error)
            return reached ? result : original.apply(this, args)
          }
        }
      }
    }
    return feature
  }

  /** @type {() => Record<string, unknown>} */
  let currentRoots = () => ({ Framework })
  const guarded = Object.fromEntries(Object.entries(features).map(([featureName, declared]) => [featureName, createFeature(featureName, declared)]))

  /**
   * @param {string} missing
   * @param {string[]} names
   */
  function reportMissing (missing, names) {
    names.forEach((featureName) => guarded[featureName].skip(missing, false))
    console.warn(`${script}: ${names.map((featureName) => features[featureName].label).join(', ')} skipped because SudokuPad has no ${missing}`)
  }

  /** @param {{ roots: Record<string, unknown>, store?: Store, doc?: Document }} options */
  function probe ({ roots, store = Framework, doc = document }) {
    sudokupad = sudokupadVersion(doc)
    const probed = Object.fromEntries(Object.entries(features).filter(([, { late }]) => !late))
    lackingInternals(probed, roots).forEach((names, missing) => reportMissing(missing, names))
    page = { store, doc, sudokupad }
    showNotice()
  }

  // A failure outside every feature turns off this one, named for the script, instead of an unhandled rejection naming nothing.
  const startup = createFeature('startup', { label: 'startup' })
  /** @param {unknown} error */
  const startupFailed = (error) => startup.skip(error)
  // The arguments are the caller's own, passed through to `fn` unread.
  /** @type {(fn: (...args: any[]) => unknown) => (...args: any[]) => Promise<unknown>} */
  const catchStartup = (fn) => (...args) => {
    try {
      return Promise.resolve(fn(...args)).catch(startupFailed)
    } catch (error) {
      startupFailed(error)
      return Promise.resolve()
    }
  }

  // Runs `begin` with SudokuPad's app once `Framework.getApp` resolves, after the probe; with no getApp, at once and with no app, so the
  // features that need one are off and the rest start. `roots` gives the probe's roots beyond Framework and the app, read at that time.
  /**
   * @param {(app?: SudokuPadApp) => unknown} begin
   * @param {{ roots?: () => Record<string, unknown> }} [options]
   */
  function start (begin, { roots = () => ({}) } = {}) {
    const run = catchStartup((app) => {
      currentRoots = () => ({ Framework, app, ...roots() })
      probe({ roots: currentRoots() })
      return begin(app)
    })
    return typeof Framework.getApp === 'function' ? Framework.getApp().then(run, startupFailed) : run(undefined)
  }

  // A feature's saved data in SudokuPad. With the feature off a read is null, as for a key with nothing saved, and a write is dropped.
  // A write or read that throws turns the feature off and its caller goes on.
  // In a dialog action (`runInDialog`) neither is quiet: what throws goes on to the caller, and with the feature off both throw saying so.
  // A write the browser refuses (a full localStorage) is told to the user and leaves the feature on, so it saves again once space frees.
  // `keep`, the copy of an unreadable value, turns the feature off on any throw, a refusal included, so nothing can save over the original.
  /**
   * @param {Feature} feature
   * @returns {Store}
   */
  function storeFor (feature) {
    // Whatever was thrown: a primitive is rethrown unmarked.
    /** @param {any} error */
    const throwMarked = (error) => {
      if (Object(error) === error) storeFailures.add(error)
      throw error
    }
    /** @param {() => void} fn */
    const write = (fn) => {
      if (feature.off) {
        if (dialogActions > 0) throwMarked(turnedOff(feature.label))
        return
      }
      try {
        fn()
      } catch (error) {
        if (dialogActions > 0) throwMarked(error)
        if (!isRefusedWrite(error)) return feature.skip(error)
        console.warn(`${script}: ${feature.label} could not save, the browser refused the write:`, error)
        tell(`${name}: the browser has no room left, so ${feature.label} could not be saved.`)
      }
    }
    // In a dialog action a read that throws goes on to the caller, as a write does, so Copy says why it could not read.
    /** @param {string} key */
    const read = (key) => {
      if (feature.off) throwMarked(turnedOff(feature.label))
      try {
        return Framework.getData(key)
      } catch (error) {
        throwMarked(error)
      }
    }
    return {
      getData: (key) => (dialogActions > 0 ? read(key) : feature.run(() => Framework.getData(key), () => null)),
      setData: (key, value) => write(() => Framework.setData(key, value)),
      removeData: (key) => write(() => Framework.removeData(key)),
      keep: (key, value) => feature.run(() => Framework.setData(key, value))
    }
  }

  /** @type {(feature: Feature) => DialogFramework} */
  const dialogsFor = (feature) => ({
    get settingGroups () { return Framework.settingGroups },
    addGroup: (group) => Framework.addGroup(group),
    addSetting: (setting) => Framework.addSetting(setting),
    showDialog: (options) => Framework.showDialog(options),
    closeDialog: () => feature.run(() => Framework.closeDialog())
  })

  // A button that runs several features still works while one of them is on, and one that runs none is not off.
  /** @param {Feature[]} runs */
  const offNote = (runs) => (runs.length > 0 && runs.every((feature) => feature.off) ? offSentence(name, runs.map((feature) => feature.label)) : null)
  // Bound here, so a listener that throws turns `owner` off instead of escaping the skip that called it.
  /**
   * @param {Feature} owner
   * @param {() => void} listener
   */
  const onOff = (owner, listener) => { offListeners.push(owner.bind(listener)) }

  return { features: guarded, get off () { return reasons.map((reason) => reason.label) }, offNote, onOff, probe, start, catchStartup, storeFor, dialogsFor }
}
