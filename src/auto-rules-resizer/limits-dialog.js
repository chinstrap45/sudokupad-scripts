import { showSettingsDialog, refusalSlot, refusedValues, clearRefusal, setDialogStatus, snapshotStore, errorText, setOffNote } from '../../lib/settings-dialog.js'
import { changedRows, withPasted, tableKeys, pastedNames } from '../../lib/settings-table.js'
import { CLASS_PREFIX } from './ids.js'
import { LIMITS, limitFromBox, saveChangedLimits, READERS, copiedSettings } from './limits.js'

/** @typedef {import('./limits.js').Limit} Limit */

// A restore that throws turns the fit off, as does a fit catching its own throw inside it, so the fit being off afterwards means the reset failed.
// A saved size the browser would not remove turns the sizing store off instead (#2213), and the old size is back on the next load.
/**
 * @param {Element} dialog
 * @param {{ rulesFit: Feature, savedSizing: Feature, guard: Guard, restoreSizing: () => void }} parts
 */
function resetSizeIn (dialog, { rulesFit, savedSizing, guard, restoreSizing }) {
  const reset = rulesFit.run(() => {
    restoreSizing()
    return !rulesFit.off && !savedSizing.off
  }, () => false)
  if (reset) setDialogStatus(dialog, 'This puzzle\'s size was reset.')
  else {
    setOffNote(dialog, guard.off)
    setDialogStatus(dialog, 'Could not reset this puzzle\'s size.', { error: true })
  }
}

/**
 * `state.limits` is the limits in force; `fitAgain` fits the pane to them, and may have SudokuPad lay the page out first; `restoreSizing` puts this puzzle's saved size back to the default.
 * @param {{ guard: Guard, state: { limits: Record<string, unknown> }, rulesFit: Feature, savedSizing: Feature, savedMaxSize: Feature, settingsEntry: Feature, name: string, version: string, fitAgain: () => unknown, restoreSizing: () => void }} context
 */
function createLimitsDialog ({ guard, state, rulesFit, savedSizing, savedMaxSize, settingsEntry, name: scriptName, version: scriptVersion, fitAgain, restoreSizing }) {
  const DIALOG_ID = `${CLASS_PREFIX}dialog`
  const dialogs = guard.dialogsFor(settingsEntry)
  // Through the store of the feature that reads the limits at startup; they are written only from the dialog, so a failed write reaches its status line with the feature still on.
  const limitStore = guard.storeFor(savedMaxSize)
  const snapshotSave = () => snapshotStore(limitStore, tableKeys(LIMITS), () => {
    const was = state.limits
    return () => { state.limits = was }
  })

  function openDialog () {
    /** @param {Limit} limit */
    const row = ({ name, label, hint, floor, inputId }) => `<label for="${inputId}">${label}</label>` +
      `<input type="number" id="${inputId}" min="${floor}" step="1" placeholder="no limit" value="${state.limits[name] ?? ''}" style="width:7em">` +
      `<span>px</span>${refusalSlot(inputId, 'grid-column:2/-1;margin-top:-2px')}<small style="grid-column:1/-1;margin:-4px 0 6px">${hint}</small>`
    // A number box holding text that is no number reads '', which would pass for blank.
    /** @param {Limit} limit */
    const boxText = ({ inputId }) => {
      const box = /** @type {HTMLInputElement} */ (document.getElementById(inputId))
      return box.validity.badInput ? 'not a number' : box.value
    }
    // Both boxes are read before either is refused, so one Save shows everything there is to fix.
    const typedLimits = () => {
      /** @type {{ fieldId: string, message: string }[]} */
      const refusals = []
      const typed = Object.fromEntries(LIMITS.map((limit) => {
        const text = boxText(limit)
        try {
          return [limit.name, limitFromBox(text, limit)]
        } catch (error) {
          refusals.push({ fieldId: limit.inputId, message: errorText(error) })
          return [limit.name, null]
        }
      }))
      if (refusals.length > 0) throw refusedValues(refusals)
      return typed
    }
    /**
     * @param {{ inputId: string }} limit
     * @param {unknown} px
     */
    const show = ({ inputId }, px) => {
      const box = /** @type {HTMLInputElement} */ (document.getElementById(inputId))
      box.value = String(px ?? '')
      clearRefusal(box)
    }
    // Its draft is read off typed boxes that can refuse, so it keeps its own and does not use lib/settings-draft.js.
    // The limits Restore defaults set: a Save writes them even where this tab's copy already shows the default.
    const restored = new Set()
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: scriptName,
      detailsPage: 'auto-rules-resizer.html',
      version: scriptVersion,
      off: guard.off,
      bodyId: DIALOG_ID,
      changed: () => changedRows(LIMITS, typedLimits(), state.limits).length > 0 || restored.size > 0,
      snapshot: snapshotSave,
      feature: settingsEntry,
      // Restore defaults edits the draft like the other scripts'; resetting this puzzle's size is its own button, and acts at once.
      restore: () => LIMITS.forEach((limit) => {
        restored.add(limit.name)
        show(limit, limit.fallback)
      }),
      extraButtons: [{ content: 'Reset puzzle size', role: 'reset-size', handler: () => resetPuzzleSize() }],
      save: () => {
        const typed = typedLimits()
        saveChangedLimits(limitStore, typed, state.limits, restored)
        state.limits = typed
        fitAgain()
      },
      copyPaste: {
        copied: () => savedMaxSize.runInDialog(() => copiedSettings(limitStore)),
        readers: READERS,
        apply: (values) => {
          const pasted = withPasted(LIMITS, state.limits, values)
          saveChangedLimits(limitStore, pasted, state.limits, pastedNames(LIMITS, values))
          state.limits = pasted
          LIMITS.filter((limit) => limit.key in values).forEach((limit) => show(limit, state.limits[limit.name]))
          fitAgain()
        }
      }
    })
    if (!body) return
    const dialog = body.closest('.dialog')
    const resetPuzzleSize = () => resetSizeIn(dialog, { rulesFit, savedSizing, guard, restoreSizing })
    body.innerHTML = '<div style="margin:6px 0;display:grid;grid-template-columns:auto auto 1fr;gap:6px 8px;align-items:center">' +
      LIMITS.map(row).join('') +
      '</div><small>Empty means no limit. A corner drag can go past both.</small>'
  }
  return { dialogs, openDialog }
}

export { createLimitsDialog, resetSizeIn }
