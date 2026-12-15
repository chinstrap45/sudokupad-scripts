import { noticeHost, dismissButton, NOTICE_BAR_CSS, SUDOKUPAD_PURPLE } from './sudokupad.js'
import { writeStyle } from './write-style.js'
import { SETTINGS_SECTION, CONTROL_HOVER } from './settings-dialog.js'
// copy-global noticeHost, dismissButton, writeStyle, SETTINGS_SECTION, NOTICE_BAR_CSS, SUDOKUPAD_PURPLE, CONTROL_HOVER // eslint-disable-line no-redeclare
export const WELCOME_BAR_CLASS = 'sudokupad-scripts-welcome-bar'
export const WELCOME_BAR_STYLE_ID = 'sudokupad-scripts-welcome-bar-style'
export const welcomeBarCss = () => [
  // The host is as wide as half the window, which would wrap the text.
  `.${WELCOME_BAR_CLASS} { ${NOTICE_BAR_CSS} width: max-content; max-width: 96vw; box-sizing: border-box; }`,
  // It would cover the foot of a SudokuPad dialog, where the settings dialog has the scripts' own entries.
  `body:has(.dialog-overlay) .${WELCOME_BAR_CLASS} { display: none; }`,
  // SudokuPad gives every button on the page the size of its own.
  `.${WELCOME_BAR_CLASS} button { height: 28px; min-width: 28px; flex: none; }`,
  `.${WELCOME_BAR_CLASS} [data-act="open-options"] { background: #fff; color: ${SUDOKUPAD_PURPLE}; border: none; border-radius: 4px; padding: 4px 10px; font: bold 14px/1.3 sans-serif; white-space: nowrap; cursor: pointer; }`,
  `.${WELCOME_BAR_CLASS} [data-act="open-options"]:hover { background: ${CONTROL_HOVER}; }`,
  `.${WELCOME_BAR_CLASS} button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }`
].join('\n')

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
    const bar = document.createElement('div')
    bar.className = WELCOME_BAR_CLASS
    bar.setAttribute('data-welcome-bar', script)
    const text = document.createElement('span')
    text.textContent = `${name} is on. Its options: Settings › ${SETTINGS_SECTION.label} › ${name}`
    const openButton = document.createElement('button')
    openButton.type = 'button'
    openButton.setAttribute('data-act', 'open-options')
    openButton.textContent = 'Open options'
    const dismiss = dismissButton(document)
    const answer = () => {
      bar.remove()
      window.removeEventListener('keydown', keepPressKeys, true)
      store.setData(key, true)
    }
    // SudokuPad's own Enter checks the puzzle, and its Space picks the next tool and keeps the browser from pressing the button.
    const keepPressKeys = feature.bind((event) => {
      if (['Enter', 'NumpadEnter', 'Space'].includes(event.code) && bar.contains(event.target)) event.stopPropagation()
    })
    openButton.addEventListener('click', feature.bind(() => {
      answer()
      settings.run(open)
    }))
    dismiss.addEventListener('click', feature.bind(answer))
    window.addEventListener('keydown', keepPressKeys, true)
    bar.append(text, openButton, dismiss)
    noticeHost(document).append(bar)
  })
}
