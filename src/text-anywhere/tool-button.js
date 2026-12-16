import { nameToolButton } from '../../lib/off-button.js'
import { writeStyle } from '../../lib/write-style.js'
import { BUTTON_ICON, SCRIPT_NAME, TOOL_BUTTON_STYLE_ID, TOOL_NAME } from './constants.js'
import { TOOL_BUTTON_CSS } from './styles.js'

export const TOOL_BUTTON_CONTENT = `<div class="icon">${BUTTON_ICON}</div>Text`

// The tool's button, and how it stays, grayed, when the tool fails.
/** @param {import('./types.js').Deps} deps */
export function createToolButton ({ guard, textTool }) {
  // What SudokuPad's tool buttons act on (docs/research/sudokupad-custom-tool.md § The right button).
  const PRESS_TYPES = ['mousedown', 'touchstart']
  // A tool that could not start has no button yet (`Framework.addTool` sits inside the feature), so one is made here, with what SudokuPad's own tool buttons hold.
  function toolButtonOrNew () {
    const existing = document.getElementById(`control-${TOOL_NAME}`)
    if (existing) return existing
    const bar = document.querySelector('.controls-tool')
    if (!bar) return null
    const made = document.createElement('button')
    made.id = `control-${TOOL_NAME}`
    made.dataset.control = TOOL_NAME
    made.innerHTML = TOOL_BUTTON_CONTENT
    bar.append(made)
    return made
  }
  let toolButtonGrayed = false
  // The button of a tool that failed stays, grayed. SudokuPad still has the tool and its handlers on the button, so a press is stopped before them.
  function grayToolButton () {
    if (toolButtonGrayed) return
    const button = toolButtonOrNew()
    if (!button) return
    toolButtonGrayed = true
    writeStyle(TOOL_BUTTON_STYLE_ID, TOOL_BUTTON_CSS)
    nameToolButton(button, SCRIPT_NAME, guard.offNote([textTool]))
    for (const type of PRESS_TYPES) {
      window.addEventListener(type, (event) => {
        if (!button.contains(/** @type {Node} */ (event.target))) return
        event.preventDefault()
        event.stopImmediatePropagation()
      }, { capture: true, passive: false })
    }
  }

  return { grayToolButton }
}
