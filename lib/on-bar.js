/* eslint-disable no-unused-vars */
/* global noticeHost, dismissButton, writeStyle, SETTINGS_SECTION, NOTICE_BAR_CSS, SUDOKUPAD_PURPLE, CONTROL_HOVER */ // eslint-disable-line no-redeclare
const ON_BAR_CLASS = 'sudokupad-scripts-on-bar'
const ON_BAR_STYLE_ID = 'sudokupad-scripts-on-bar-style'
const onBarCss = () => [
  // The host is as wide as half the window, which would wrap the text.
  `.${ON_BAR_CLASS} { ${NOTICE_BAR_CSS} width: max-content; max-width: 96vw; box-sizing: border-box; }`,
  // It would cover the foot of a SudokuPad dialog, where the settings dialog has the scripts' own entries.
  `body:has(.dialog-overlay) .${ON_BAR_CLASS} { display: none; }`,
  // SudokuPad gives every button on the page the size of its own.
  `.${ON_BAR_CLASS} button { height: 28px; min-width: 28px; flex: none; }`,
  `.${ON_BAR_CLASS} [data-act="open-options"] { background: #fff; color: ${SUDOKUPAD_PURPLE}; border: none; border-radius: 4px; padding: 4px 10px; font: bold 14px/1.3 sans-serif; white-space: nowrap; cursor: pointer; }`,
  `.${ON_BAR_CLASS} [data-act="open-options"]:hover { background: ${CONTROL_HOVER}; }`,
  `.${ON_BAR_CLASS} button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }`
].join('\n')

// The bar of a script that shows nothing on the page, so a new install does not look broken: up until it is answered, once. The answer
// is saved under `<script>-on-bar`, outside the script's settings, so Restore defaults and Copy settings leave it alone. It has no
// `data-script`, which marks a bar that reports a fault. `feature` owns `store`, and `settings` is the feature that opens the dialog.
/** @param {{ script: string, name: string, store: Store, feature: Feature, settings: Feature, open: () => void }} bar */
function offerOptions ({ script, name, store, feature, settings, open }) {
  if (feature.off || settings.off) return
  const key = `${script}-on-bar`
  // A read that throws turns the feature off and answers null.
  if (store.getData(key) !== null || feature.off) return
  feature.run(() => {
    writeStyle(ON_BAR_STYLE_ID, onBarCss())
    const bar = document.createElement('div')
    bar.className = ON_BAR_CLASS
    bar.setAttribute('data-on-bar', script)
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
