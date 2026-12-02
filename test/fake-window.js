'use strict'
// One stand-in window for the lib tests that dispatch events on it or press a button that reaches for `navigator.clipboard` or `localStorage`.
// Listeners run in the order added; a stopped event reaches no later one, a listener added during a dispatch waits for the next event, and a
// removed one no longer runs. Its clipboard holds `clipboard.text` (what `readText` gives, what `writeText` replaces) and its storage is empty.
const { memoryStorage } = require('./fake-page-storage.js')

const fakeWindow = ({ clipboardText = '' } = {}) => {
  const listeners = []
  const clipboard = {
    text: clipboardText,
    writeText: async (text) => { clipboard.text = text },
    readText: async () => clipboard.text
  }
  return {
    listeners,
    clipboard,
    navigator: { clipboard },
    localStorage: memoryStorage(),
    addEventListener: (type, fn, capture) => listeners.push({ type, fn, capture }),
    removeEventListener: (type, fn, capture) => {
      const at = listeners.findIndex((l) => l.type === type && l.fn === fn && l.capture === capture)
      if (at >= 0) listeners.splice(at, 1)
    },
    fire (type) {
      const event = { type, stopped: false, defaultPrevented: false, preventDefault () { this.defaultPrevented = true }, stopImmediatePropagation () { this.stopped = true } }
      for (const l of [...listeners].filter((x) => x.type === type)) { if (!event.stopped && listeners.includes(l)) l.fn(event) }
      return event
    }
  }
}

module.exports = { fakeWindow }
