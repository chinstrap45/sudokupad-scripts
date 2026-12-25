import { showSettingsDialog, refusalSlot, refusedValues, clearRefusal, setDialogStatus, snapshotStore, errorText, setOffNote } from '../../lib/settings-dialog.js'
import { changedRows, withPasted, tableKeys } from '../../lib/settings-table.js'
import { CLASS_PREFIX } from './ids.js'
import { LIMITS, limitFromBox, saveChangedLimits, READERS, copiedSettings } from './limits.js'

/** @typedef {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} Guard */
/** @typedef {import('./limits.js').Limit} Limit */

// A restore that throws turns the fit off, as does `fitPage` catching its own throw inside it, so the fit being off afterwards means the reset failed.
/**
 * @param {Element} dialog
 * @param {{ rulesFit: Feature, guard: Guard, restoreSizing: () => void }} parts
 */
function resetSizeIn (dialog, { rulesFit, guard, restoreSizing }) {
  const reset = rulesFit.run(() => {
    restoreSizing()
    return !rulesFit.off
  }, () => false)
  if (reset) setDialogStatus(dialog, 'This puzzle\'s size was reset.')
  else {
    setOffNote(dialog, guard.off)
    setDialogStatus(dialog, 'Could not reset this puzzle\'s size.', { error: true })
  }
}

/**
 * `state.limits` is the limits in force; `restoreSizing` puts this puzzle's saved size back to the default.
 * @param {{ guard: Guard, state: { limits: Record<string, unknown> }, rulesFit: Feature, savedMaxSize: Feature, settingsEntry: Feature, name: string, version: string, fitPage: () => unknown, restoreSizing: () => void }} context
 */
function createLimitsDialog ({ guard, state, rulesFit, savedMaxSize, settingsEntry, name: scriptName, version: scriptVersion, fitPage, restoreSizing }) {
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
        fitPage()
      },
      copyPaste: {
        copied: () => savedMaxSize.runInDialog(() => copiedSettings(limitStore)),
        readers: READERS,
        apply: (values) => {
          const pasted = withPasted(LIMITS, state.limits, values)
          saveChangedLimits(limitStore, pasted, state.limits, new Set(LIMITS.filter((limit) => limit.key in values).map((limit) => limit.name)))
          state.limits = pasted
          LIMITS.filter((limit) => limit.key in values).forEach((limit) => show(limit, state.limits[limit.name]))
          fitPage()
        }
      }
    })
    if (!body) return
    const dialog = body.closest('.dialog')
    const resetPuzzleSize = () => resetSizeIn(dialog, { rulesFit, guard, restoreSizing })
    body.innerHTML = '<div style="margin:6px 0;display:grid;grid-template-columns:auto auto 1fr;gap:6px 8px;align-items:center">' +
      LIMITS.map(row).join('') +
      '</div><small>Empty means no limit. A corner drag can go past both.</small>'
  }
  return { dialogs, openDialog }
}

export { createLimitsDialog, resetSizeIn }
