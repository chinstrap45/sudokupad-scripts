import { noticeHost, dismissButton, NOTICE_BAR_CSS, SUDOKUPAD_PURPLE } from './sudokupad.js'
import { writeStyle } from './write-style.js'
import { SETTINGS_SECTION, CONTROL_HOVER } from './settings-dialog.js'
export const WELCOME_BAR_CLASS = 'sudokupad-scripts-welcome-bar'
export const WELCOME_BAR_STYLE_ID = 'sudokupad-scripts-welcome-bar-style'
/** @param {string} bar the bar's class @param {string} act the action button's `data-act` */
export const actionBarCss = (bar, act) => [
  // The host is as wide as half the window, which would wrap the text.
  `.${bar} { ${NOTICE_BAR_CSS} width: max-content; max-width: 96vw; box-sizing: border-box; }`,
  // It would cover the foot of a SudokuPad dialog, where the settings dialog has the scripts' own entries.
  `body:has(.dialog-overlay) .${bar} { display: none; }`,
  // SudokuPad gives every button on the page the size of its own.
  `.${bar} button { height: 28px; min-width: 28px; flex: none; }`,
  `.${bar} [data-act="${act}"] { background: #fff; color: ${SUDOKUPAD_PURPLE}; border: none; border-radius: 4px; padding: 4px 10px; font: bold 14px/1.3 sans-serif; white-space: nowrap; cursor: pointer; }`,
  `.${bar} [data-act="${act}"]:hover { background: ${CONTROL_HOVER}; }`,
  `.${bar} button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }`
].join('\n')

export const welcomeBarCss = () => actionBarCss(WELCOME_BAR_CLASS, 'open-options')

// A script's saved answer is `<script>` and this: outside its settings, so Restore defaults and Copy settings leave it alone.
export const WELCOME_BAR_SUFFIX = '-welcome-bar'

// The guard's declaration of the bar's feature, for the script `script`.
/** @param {string} script @returns {FeatureDeclaration} */
export const welcomeBarFeature = (script) => ({
  label: 'welcome bar',
  needs: { 'Framework.getData': 'function', 'Framework.setData': 'function' },
  onSkip: () => document.querySelectorAll(`.${WELCOME_BAR_CLASS}[data-welcome-bar="${script}"]`).forEach((el) => el.remove())
})

// The bar of a script that shows nothing on the page, so a new install does not look broken. It is up on every load until a button
// answers it. It has no `data-script`, which marks a bar that reports a fault. `feature` owns `store`, and `settings` is the feature
// that opens the dialog.
/** @param {{ script: string, name: string, store: Store, feature: Feature, settings: Feature, open: () => void }} options */
export function offerWelcomeBar ({ script, name, store, feature, settings, open }) {
  if (feature.off || settings.off) return
  const key = `${script}${WELCOME_BAR_SUFFIX}`
  // A read that throws turns the feature off and answers null; `run` below then does nothing.
  if (store.getData(key) !== null) return
  feature.run(() => {
    writeStyle(WELCOME_BAR_STYLE_ID, welcomeBarCss())
    const answer = () => store.setData(key, true)
    showActionBar({
      feature,
      className: WELCOME_BAR_CLASS,
      attribute: ['data-welcome-bar', script],
      text: `${name} is on. Its options: Settings › ${SETTINGS_SECTION.label} › ${name}`,
      action: { act: 'open-options', label: 'Open options' },
      onAction: () => {
        answer()
        settings.run(open)
      },
      onDismiss: answer
    })
  })
}

// A bar at the foot of the page with a line of text, one button and a ×; either press takes the bar away. Its CSS is `actionBarCss`'s, written by the caller.
/** @param {{ feature: Feature, className: string, attribute: [string, string], text: string, action: { act: string, label: string }, onAction: () => void, onDismiss: () => void }} options */
export function showActionBar ({ feature, className, attribute, text, action, onAction, onDismiss }) {
  const bar = document.createElement('div')
  bar.className = className
  bar.setAttribute(...attribute)
  const line = document.createElement('span')
  line.textContent = text
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('data-act', action.act)
  button.textContent = action.label
  const dismiss = dismissButton(document)
  const close = (then) => {
    bar.remove()
    window.removeEventListener('keydown', keepPressKeys, true)
    then()
  }
  // SudokuPad's own Enter checks the puzzle, and its Space picks the next tool and keeps the browser from pressing the button.
  const keepPressKeys = feature.bind((event) => {
    if (['Enter', 'NumpadEnter', 'Space'].includes(event.code) && bar.contains(event.target)) event.stopPropagation()
  })
  button.addEventListener('click', feature.bind(() => close(onAction)))
  dismiss.addEventListener('click', feature.bind(() => close(onDismiss)))
  window.addEventListener('keydown', keepPressKeys, true)
  bar.append(line, button, dismiss)
  noticeHost(document).append(bar)
}
