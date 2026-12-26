import { PRIMARY_BUTTON, hasChord } from '../../lib/basics.js'
import { trackPointer } from '../../lib/pointer-session.js'
import { redrawKeepingFocus, showSettingsDialog, snapshotStore } from '../../lib/settings-dialog.js'
import { saveTable, tableKeys } from '../../lib/settings-table.js'
import { redraw } from './button.js'
import { recolorProfileChange } from './cell-coloring.js'
import { CLASS_PREFIX, DIALOG_ID, DIALOG_STYLE_ID, RING_PX, STYLE_CSS } from './editor-css.js'
import { asideOf, dropIndex, gridTarget, madeHere, openingDraft, reduceDraft, rowAfterKey } from './editor-draft.js'
import { mergeProfiles } from './merge-profiles.js'
import { renderEditor, renderProfiles, renderPulldowns, renderRestoreConfirm, swatchWithKey } from './editor-view.js'
import { SCRIPT_NAME } from './identity.js'
import { PAGE_COLUMNS, paletteKeyColor, readPalette } from './palette-layout.js'
import { PROFILES_KEY, activeGroups, cellProfile, preloadedState, stateFromStored } from './profiles.js'
import { PRELOAD_ROWS, READERS, SETTING_ROWS, copiedSettings, unreadableSlots } from './saved-settings.js'

/** @typedef {import('./types.js').App} App */
/** @typedef {import('./types.js').ProfileState} ProfileState */
/** @typedef {import('./types.js').Session} Session */

const DRAGGING_CLASS = `${CLASS_PREFIX}dragging`
const PAINT_GRIDS = `[data-role="paint"], .${CLASS_PREFIX}swatches`
const PROFILE_LIST = '[data-role="profile-list"]'
const EDGE_SCROLL_ZONE_PX = 10
const EDGE_SCROLL_PX = 6
/**
 * @param {number} y
 * @param {DOMRect} rect
 */
const edgeScroll = (y, rect) => {
  if (y < rect.top + EDGE_SCROLL_ZONE_PX) return -EDGE_SCROLL_PX
  return y > rect.bottom - EDGE_SCROLL_ZONE_PX ? EDGE_SCROLL_PX : 0
}
const FOCUSABLE_SLOT = 'button'

/**
 * @param {Session} session
 * @param {App} app
 * @param {ProfileState} oldState
 * @param {ProfileState} draft
 */
function saveDialog (session, app, oldState, draft) {
  const { saveState } = session
  saveState(draft)
  const oldGroups = activeGroups(oldState)
  const groups = activeGroups(draft)
  const profiles = { from: cellProfile(oldState, true), to: cellProfile(draft, true) }
  recolorProfileChange(session, app, oldGroups, groups, profiles)
  redraw(session)
}

// Cells a failed Save already colored or cleared stay, an undo step of their own. The mode's key is snapshotted too: a Save of the profiles writes it where none is saved (`saveState`).
/** @param {Session} session */
const snapshotSave = (session) => snapshotStore(session.savedData, [PROFILES_KEY, ...tableKeys(SETTING_ROWS)], () => () => redraw(session))

/**
 * @param {Session} session
 * @param {App} app
 */
export function openDialog (session, app) {
  const { guard, editor, storage, savedData, dialogs, scriptVersion, paletteStep, loadState } = session
  let savedState = loadState()
  // The saved pick when the dialog opened: another tab's pick since is told from this dialog's own by it (`mergeProfiles`).
  let openedPick = stateFromStored(savedData).active
  const keptSlots = unreadableSlots(savedData, PROFILES_KEY)
  const palette = paletteStep.run(() => readPalette(paletteKeyColor), () => ({ pages: [], note: '' }))
  let draft = openingDraft(savedState, palette.pages)
  const box = showSettingsDialog(dialogs, {
    prefix: CLASS_PREFIX,
    name: SCRIPT_NAME,
    version: scriptVersion,
    detailsPage: 'auto-color-cells.html',
    off: guard.off,
    bodyId: DIALOG_ID,
    styleId: DIALOG_STYLE_ID,
    css: STYLE_CSS,
    changed: () => JSON.stringify(draft.state) !== JSON.stringify(savedState),
    snapshot: () => snapshotSave(session),
    feature: editor,
    // A Save puts only this dialog's changes on the profiles saved now, so a profile another tab saved since the dialog opened stays (#2101).
    save: () => saveDialog(session, app, savedState, mergeProfiles(savedState, draft.state, draft.origins, stateFromStored(savedData), openedPick)),
    copyPaste: {
      // A copy with the saved settings off says so, not the defaults as if saved.
      copied: () => storage.runInDialog(() => copiedSettings(savedData)),
      readers: READERS,
      apply: (values) => {
        saveTable(savedData, PRELOAD_ROWS.filter((row) => row.key in values), values)
        // Pasted marks alone leave the profiles, and this dialog's view of them, as they are: writing the dialog's copy back would undo another tab's Save.
        if (PROFILES_KEY in values) {
          saveDialog(session, app, savedState, mergeProfiles(savedState, values[PROFILES_KEY], madeHere(values[PROFILES_KEY]), stateFromStored(savedData), openedPick))
          savedState = loadState()
          openedPick = stateFromStored(savedData).active
          edit({ type: 'paste', state: savedState })
        } else edit({ type: 'paste' })
        drawAtSelected()
      }
    },
    restore: () => restoreDefaults()
  })
  if (!box) return
  // Restore defaults puts the preloads in the draft; the user's own profiles are lost on Save, so a draft that holds any asks first.
  let confirming = false
  const restoreDefaults = () => {
    if (JSON.stringify(draft.state.profiles) !== JSON.stringify(preloadedState().profiles)) {
      confirming = true
      draw()
      ;/** @type {HTMLElement} */ (box.querySelector('[data-act="restore-keep"]')).focus()
      return
    }
    edit({ type: 'restore' })
    drawAtSelected()
  }
  /**
   * @param {Element} grid
   * @param {Element | null} stop
   */
  const setStop = (grid, stop) => grid.querySelectorAll('button').forEach((/** @type {HTMLButtonElement} */ button) => { button.tabIndex = button === stop ? 0 : -1 })
  const draw = () => {
    const { state, selected, pages, page, brush } = draft
    const scrolled = box.querySelector(PROFILE_LIST)?.scrollTop ?? 0
    redrawKeepingFocus(box, () => { box.innerHTML = renderEditor({ groups: state.profiles[selected].groups, pages, page, brush, paletteNote: palette.note, pulldownsHtml: renderPulldowns(state), profilesHtml: renderProfiles(state, paletteKeyColor, selected), unreadableSlots: keptSlots, confirmHtml: confirming ? renderRestoreConfirm() : '' }) })
    box.querySelector(PROFILE_LIST).scrollTop = scrolled
    box.querySelectorAll(PAINT_GRIDS).forEach((grid) => setStop(grid, grid.querySelector('[aria-pressed="true"]') || grid.querySelector('button')))
  }
  // Scrolls the profile list alone: `scrollIntoView` would move the dialog and the page with it.
  /** @param {number} index */
  const revealRow = (index) => {
    const list = box.querySelector(PROFILE_LIST)
    const outer = list.getBoundingClientRect()
    const row = box.querySelectorAll('[data-role="profile-row"]')[index].getBoundingClientRect()
    list.scrollTop += Math.min(0, row.top - outer.top - RING_PX) + Math.max(0, row.bottom - outer.bottom + RING_PX)
  }
  const drawAtSelected = () => {
    draw()
    revealRow(draft.selected)
  }
  box.addEventListener('focusin', editor.bind((event) => {
    const grid = event.target.closest(PAINT_GRIDS)
    if (grid && event.target.matches('button')) setStop(grid, event.target)
  }))
  /** @param {{ type: string, [field: string]: any }} event */
  const edit = (event) => {
    const before = draft
    draft = reduceDraft(draft, event)
    return draft !== before
  }
  /** @param {string} digit */
  const paint = (digit) => {
    const groups = draft.state.profiles[draft.selected].groups
    edit({ type: 'paint', digit })
    if (draft.state.profiles[draft.selected].groups !== groups) draw()
  }
  drawAtSelected()
  // Typing renames in place, with no redraw, so the name field keeps the focus.
  box.addEventListener('input', editor.bind((event) => {
    if (!event.target.matches('[data-role="profile-name"]')) return
    edit({ type: 'rename', name: event.target.value })
    const { state, selected } = draft
    const name = state.profiles[selected].name
    box.querySelector(`[data-role="profile-row"][data-index="${selected}"]`).setAttribute('aria-label', name)
    box.querySelectorAll(`.${CLASS_PREFIX}pulldown option[data-index="${selected}"]`).forEach((option) => { option.textContent = name })
  }))
  /** @param {HTMLInputElement} nameBox */
  const settleName = (nameBox) => { nameBox.value = draft.state.profiles[draft.selected].name }
  box.addEventListener('keydown', editor.bind((event) => {
    if (event.key !== 'Enter' || !event.target.matches('[data-role="profile-name"]')) return
    event.preventDefault()
    event.stopPropagation()
    settleName(event.target)
  }))
  box.addEventListener('change', editor.bind((event) => {
    if (event.target.matches('[data-role="profile-name"]')) { settleName(event.target); return }
    const pulldown = event.target.closest('select[data-role]')
    if (!pulldown) return
    const role = pulldown.dataset.role
    edit(role === 'color-choice' ? { type: 'page', page: Number(pulldown.value) } : { type: 'choose', role, value: pulldown.value })
    draw()
    ;/** @type {HTMLElement} */ (box.querySelector(`select[data-role="${role}"]`)).focus()
  }))
  // A drag paints each digit the pointer passes; the first digit decides paint or clear. A press in a gap paints from the first digit reached, so a slightly early press selects no text and drags no page.
  box.addEventListener('pointerdown', editor.bind((event) => {
    const target = event.target
    if (target.closest('select, input, [data-role="handle"]') || (event.pointerType === 'mouse' && event.button !== PRIMARY_BUTTON)) return
    event.preventDefault()
    if (target.hasPointerCapture && target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId)
    const pressed = target.closest('[data-act="digit"]')
    if (!pressed && target.closest('[data-act], [data-role="swatch"]')) return
    edit({ type: 'press' })
    if (pressed) paint(pressed.dataset.digit)
    const stop = trackPointer(document, {
      move: editor.bind((e) => {
        if (e.buttons === 0) { stop(); return }
        const under = document.elementFromPoint(e.clientX, e.clientY)
        const digit = under && box.contains(under) && under.closest('[data-act="digit"]')
        if (digit) paint(/** @type {HTMLElement} */ (digit).dataset.digit)
      })
    })
  }))
  box.addEventListener('pointerdown', editor.bind((event) => {
    const handle = event.target.closest('[data-role="handle"]')
    if (!handle || (event.pointerType === 'mouse' && event.button !== PRIMARY_BUTTON)) return
    event.preventDefault()
    const from = Number(handle.dataset.index)
    const list = /** @type {HTMLElement} */ (box.querySelector(PROFILE_LIST))
    const rows = /** @type {HTMLElement[]} */ ([...box.querySelectorAll('[data-role="profile-row"]')])
    // The rows' middles as they stood at the press, with the list scrolled as it was then.
    const mids = rows.map((row) => { const r = row.getBoundingClientRect(); return r.top + r.height / 2 })
    const startScroll = list.scrollTop
    let to = from
    let pointerY = event.clientY
    /** @type {number | null} */
    let frame = null
    const step = rows.length > 1 ? mids[1] - mids[0] : 0
    Object.assign(rows[from].style, { opacity: '0.5', transition: 'none', position: 'relative', zIndex: '1' })
    box.classList.add(DRAGGING_CLASS)
    handle.setPointerCapture(event.pointerId)
    const follow = editor.bind(() => {
      const moved = pointerY - event.clientY + list.scrollTop - startScroll
      to = dropIndex(mids, from, event.clientY + moved)
      // Clamped between the first place and the last: past them the row would stretch the list's scroll area, which would then scroll without end.
      const held = Math.min(Math.max(moved, mids[0] - mids[from]), mids[mids.length - 1] - mids[from])
      rows.forEach((row, i) => {
        const shift = i === from ? held : asideOf(from, to, step, i)
        row.style.transform = shift ? `translateY(${shift}px)` : ''
      })
    })
    // The list scrolls under a pointer held at its top or bottom, so a row can be dragged to a place out of view.
    const scrollAtEdge = editor.bind(() => {
      if (!list.isConnected) return
      list.scrollTop += edgeScroll(pointerY, list.getBoundingClientRect())
      frame = window.requestAnimationFrame(scrollAtEdge)
    })
    // The edge scroll and the wheel both move the rows under a still pointer.
    list.addEventListener('scroll', follow)
    trackPointer(handle, {
      move: editor.bind((e) => {
        pointerY = e.clientY
        follow()
        frame ??= window.requestAnimationFrame(scrollAtEdge)
      }),
      end: editor.bind((e) => {
        window.cancelAnimationFrame(frame)
        box.classList.remove(DRAGGING_CLASS)
        const dropped = e.type === 'pointerup'
        if (dropped) edit({ type: 'move', from, to })
        draw()
        revealRow(dropped ? to : from)
      })
    })
  }))
  /**
   * @param {number} index
   * @param {boolean} refocus
   */
  const selectRow = (index, refocus) => {
    edit({ type: 'select', index })
    drawAtSelected()
    if (refocus) /** @type {HTMLElement} */ (box.querySelector(`[data-act="select"][data-index="${index}"]`)).focus()
  }
  /** @param {string} digit */
  const focusDigitKey = (digit) => /** @type {HTMLElement | null} */ (box.querySelector(`[data-act="digit"][data-digit="${digit}"]`))?.focus()
  box.addEventListener('keydown', editor.bind((event) => {
    const grid = event.target.closest(PAINT_GRIDS)
    if (!grid || hasChord(event)) return
    const slots = [...grid.children]
    const index = slots.indexOf(event.target)
    const to = index < 0 ? null : gridTarget(event.key, index, slots.map((slot) => slot.matches(FOCUSABLE_SLOT)), PAGE_COLUMNS)
    if (to !== null) {
      event.preventDefault()
      event.stopPropagation()
      slots[to].focus()
    } else if (/^[0-9]$/.test(event.key)) {
      event.preventDefault()
      event.stopPropagation()
      // A held key repeats, and each repeat would toggle the paint again.
      if (event.repeat) return
      edit({ type: 'key-paint', digit: event.key })
      draw()
      focusDigitKey(event.key)
    }
  }))
  box.addEventListener('keydown', editor.bind((event) => {
    if (!event.target.matches('[data-act="select"]')) return
    const target = rowAfterKey(event.key, Number(event.target.dataset.index), draft.state.profiles.length)
    if (target === null) return
    event.preventDefault()
    event.stopPropagation()
    selectRow(target, true)
  }))
  box.addEventListener('click', editor.bind((event) => {
    const row = event.target.closest('[data-act="select"]')
    if (row && !event.target.closest('[data-role="handle"], [data-role="profile-name"], button')) {
      event.preventDefault()
      event.stopPropagation()
      selectRow(Number(row.dataset.index), false)
      return
    }
    const swatch = event.target.closest('button[data-role="swatch"]')
    if (swatch) {
      event.preventDefault()
      event.stopPropagation()
      edit({ type: 'brush', key: swatch.dataset.key })
      draw()
      // The redraw replaced the swatch; a keyboard user keeps the focus on its successor.
      if (event.detail === 0) swatchWithKey(box, draft.brush)?.focus()
      return
    }
    const el = event.target.closest('button[data-act]')
    if (!el) return
    event.preventDefault()
    event.stopPropagation()
    const act = el.dataset.act
    if (act === 'restore-keep' || act === 'restore-go') {
      confirming = false
      if (act === 'restore-go') {
        edit({ type: 'restore' })
        drawAtSelected()
      } else draw()
      ;/** @type {HTMLElement} */ (box.closest('.dialog').querySelector('[data-role="restore"]')).focus()
      return
    }
    if (act === 'new-profile') {
      if (!edit({ type: 'new-profile' })) return
      drawAtSelected()
      const nameBox = /** @type {HTMLInputElement} */ (box.querySelector('[data-role="profile-name"]'))
      nameBox.focus()
      nameBox.select()
      return
    }
    if (act === 'delete') {
      if (!edit({ type: 'delete', index: Number(el.dataset.index) })) return
    } else if (act === 'move') {
      edit({ type: 'move', from: draft.selected, to: draft.selected + Number(el.dataset.step) })
    } else if (act === 'clear') {
      edit({ type: 'clear' })
    } else if (act === 'digit' && event.detail === 0) {
      // A mouse or touch press has already painted on pointerdown; only a keyboard click, which has no pointer, lands here.
      edit({ type: 'key-paint', digit: el.dataset.digit })
    }
    if (act === 'move') drawAtSelected()
    else draw()
    if (event.detail !== 0) return
    if (act === 'digit') focusDigitKey(el.dataset.digit)
    // A deleted profile's neighbor slides under the pressed button, so the selected row takes the focus: a second Enter must not delete it too.
    if (act === 'delete') /** @type {HTMLElement} */ (box.querySelector('[data-role="profile-row"][aria-checked="true"]')).focus()
    // A profile moved to the end of the list disables its button, so the other one takes the focus.
    if (act === 'move') /** @type {HTMLElement} */ (box.querySelector(`[data-act="move"][data-step="${el.dataset.step}"]:enabled`) ?? box.querySelector('[data-act="move"]:enabled')).focus()
  }))
}
