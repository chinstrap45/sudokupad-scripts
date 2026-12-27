import { noticeHost, dismissButton, BOARD_SELECTOR, NOTICE_BAR_CSS, hostWithDialog, SUDOKUPAD_PURPLE } from './sudokupad.js'
import { writeStyle } from './basics.js'
import { insideMegapack } from './boot.js'
import { SETTINGS_SECTION, CONTROL_HOVER } from './settings-dialog.js'
const WELCOME_BAR_CLASS = 'sudokupad-scripts-welcome-bar'
const WELCOME_BAR_STYLE_ID = 'sudokupad-scripts-welcome-bar-style'
/** @param {string} bar the bar's class @param {string} act the action button's `data-act` */
export const actionBarCss = (bar, act) => [
  // The host is as wide as half the window, which would wrap the text.
  `.${bar} { ${NOTICE_BAR_CSS} width: max-content; max-width: 96vw; box-sizing: border-box; }`,
  // It would cover the foot of a SudokuPad dialog, where the settings dialog has the scripts' own entries.
  `${hostWithDialog()} .${bar} { display: none; }`,
  // SudokuPad gives every button on the page the size of its own.
  `.${bar} button { height: 28px; min-width: 28px; flex: none; }`,
  `.${bar} [data-act="${act}"] { background: #fff; color: ${SUDOKUPAD_PURPLE}; border: none; border-radius: 4px; padding: 4px 10px; font: bold 14px/1.3 sans-serif; white-space: nowrap; cursor: pointer; }`,
  `.${bar} [data-act="${act}"]:hover { background: ${CONTROL_HOVER}; }`,
  `.${bar} button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }`
].join('\n')

const welcomeBarCss = () => actionBarCss(WELCOME_BAR_CLASS, 'open-options')

// A script's saved answer is `<script>` and this: outside its settings, so Restore defaults and Copy settings leave it alone.
export const WELCOME_BAR_SUFFIX = '-welcome-bar'

// Each script has its own copy of this module and may run apart from the others', so what the shared bar says is read off the page:
// one button per script still waiting, which carries the script's id and name.
const SHARED = 'data-welcome-shared'
const SCRIPT = 'data-welcome-script'
const NAME = 'data-welcome-name'
const TEXT = 'data-welcome-text'
const DISMISS = 'data-welcome-dismiss'
// On the button of a script with words of its own: its sentence, and what its button says when that opens something other than the options.
const LINE = 'data-welcome-line'
const LABEL = 'data-welcome-label'
// On the notice host once the board is pressed, so a script that starts later in the load puts up no bar.
const HIDDEN = 'data-welcome-hidden'

/** @param {string} name */
const optionsPath = (name) => `Settings › ${SETTINGS_SECTION.label} › ${name}`

/** @param {Element} bar */
function drawWelcomeBar (bar) {
  const buttons = [...bar.querySelectorAll(`[${SCRIPT}]`)]
  if (buttons.length === 0) return bar.remove()
  const names = buttons.map((button) => button.getAttribute(NAME))
  const alone = buttons.length === 1
  const lines = buttons.map((button) => button.getAttribute(LINE)).filter(Boolean)
  const state = alone ? `${names[0]} is on.` : `${names.join(' and ')} are on.`
  const options = alone && buttons[0].getAttribute(LABEL) === null ? [`Its options: ${optionsPath(names[0])}`] : []
  bar.querySelector(`[${TEXT}]`).textContent = [state, ...lines, ...options].join(' ')
  buttons.forEach((button, i) => { button.textContent = button.getAttribute(LABEL) ?? (alone ? 'Open options' : `${names[i]} options`) })
}

/** @param {string} script @returns {FeatureDeclaration} */
export const welcomeBarFeature = (script) => ({
  label: 'welcome bar',
  needs: { 'Framework.getData': 'function', 'Framework.setData': 'function' },
  onSkip: () => document.querySelectorAll(`[${SCRIPT}="${script}"]`).forEach((button) => {
    const bar = button.closest(`.${WELCOME_BAR_CLASS}`)
    button.remove()
    drawWelcomeBar(bar)
  })
})

// The bar that says a script is on after install, first of all for one that shows nothing on the page and would look broken: up on every load until a button answers it, and shared by the scripts waiting.
// It has no `data-script`, which marks a bar that reports a fault. `feature` owns `store`, and `settings` is the feature that opens the dialog.
// `about` is a sentence of the script's own and, for a script whose button opens something other than its options, what that button says.
/** @param {{ script: string, name: string, about?: { line: string, button?: string }, store: Store, feature: Feature, settings: Feature, open: () => void }} options */
export function offerWelcomeBar ({ script, name, about, store, feature, settings, open }) {
  // The Megapack's own bars say what is on; a part's would say it twice.
  if (feature.off || settings.off || insideMegapack()) return
  const key = `${script}${WELCOME_BAR_SUFFIX}`
  // A read that throws turns the feature off and answers null; `run` below then does nothing.
  if (store.getData(key) !== null || document.querySelector(`[${HIDDEN}]`)) return
  feature.run(() => {
    writeStyle(WELCOME_BAR_STYLE_ID, welcomeBarCss())
    let bar = document.querySelector(`.${WELCOME_BAR_CLASS}[${SHARED}]`)
    if (!bar) {
      const made = newBar(WELCOME_BAR_CLASS, [SHARED, ''])
      made.line.setAttribute(TEXT, '')
      made.dismiss.setAttribute(DISMISS, '')
      bar = made.bar
    }
    const button = actionButton('open-options')
    button.setAttribute(SCRIPT, script)
    button.setAttribute(NAME, name)
    if (about) {
      button.setAttribute(LINE, about.line)
      if (about.button) button.setAttribute(LABEL, about.button)
    }
    // Ordered by name, so the bar reads the same whichever script starts first.
    const next = [...bar.querySelectorAll(`[${SCRIPT}]`)].find((other) => other.getAttribute(NAME) > name)
    const dismiss = bar.querySelector(`[${DISMISS}]`)
    bar.insertBefore(button, next ?? dismiss)
    drawWelcomeBar(bar)

    const release = keepPressKeys(feature, bar)
    const stopWatching = onBoardPress(feature, () => {
      release()
      bar.remove()
    })
    const answer = () => {
      stopWatching()
      release()
      store.setData(key, true)
      button.remove()
      drawWelcomeBar(bar)
    }
    button.addEventListener('click', feature.bind(() => {
      answer()
      settings.run(open)
    }))
    // Every script on the bar hears the one ×, and each saves its own answer.
    dismiss.addEventListener('click', feature.bind(answer))
  })
}

/** @param {string} className @param {[string, string]} attribute */
function newBar (className, attribute) {
  const bar = document.createElement('div')
  bar.className = className
  bar.setAttribute(...attribute)
  const line = document.createElement('span')
  const dismiss = dismissButton(document)
  bar.append(line, dismiss)
  noticeHost(document).append(bar)
  return { bar, line, dismiss }
}

/** @param {string} act the button's `data-act` */
function actionButton (act) {
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('data-act', act)
  return button
}

// SudokuPad's own Enter checks the puzzle, and its Space picks the next tool and keeps the browser from pressing the button.
// Returns what stops listening.
/** @param {Feature} feature @param {Element} bar */
export function keepPressKeys (feature, bar) {
  const listener = feature.bind((event) => {
    if (['Enter', 'NumpadEnter', 'Space'].includes(event.code) && bar.contains(event.target)) event.stopPropagation()
  })
  window.addEventListener('keydown', listener, true)
  return () => window.removeEventListener('keydown', listener, true)
}

// A press on the board hides a bar for the rest of the load, so it is not over the puzzle being solved. Returns what stops listening.
/** @param {Feature} feature @param {() => void} hide */
function onBoardPress (feature, hide) {
  const onPress = feature.bind((event) => {
    if (!event.target.closest?.(BOARD_SELECTOR)) return
    noticeHost(document).setAttribute(HIDDEN, '')
    stop()
    hide()
  })
  const stop = () => window.removeEventListener('pointerdown', onPress, true)
  window.addEventListener('pointerdown', onPress, true)
  return stop
}

// Either press takes the bar away. Its CSS is `actionBarCss`'s, written by the caller. A bar with no `action` has only its ×.
// `hideOnBoardPress` takes it away on a press on the board too, which answers nothing. Returns what takes it away with no answer.
/** @param {{ feature: Feature, className: string, attribute: [string, string], text: string, hideOnBoardPress?: boolean, action?: { act: string, label: string }, onAction?: () => void, onDismiss: () => void }} options @returns {() => void} */
export function showActionBar ({ feature, className, attribute, text, hideOnBoardPress = false, action, onAction, onDismiss }) {
  const { bar, line, dismiss } = newBar(className, attribute)
  line.textContent = text
  const release = keepPressKeys(feature, bar)
  const takeAway = () => {
    bar.remove()
    release()
  }
  const stopWatching = hideOnBoardPress ? onBoardPress(feature, takeAway) : () => {}
  const close = () => {
    stopWatching()
    takeAway()
  }
  if (action) {
    const button = actionButton(action.act)
    button.textContent = action.label
    bar.insertBefore(button, dismiss)
    button.addEventListener('click', feature.bind(() => { close(); onAction() }))
  }
  dismiss.addEventListener('click', feature.bind(() => { close(); onDismiss() }))
  return close
}
