'use strict'
// A stand-in window for lib tests. Listeners run in the order added; a stopped event reaches no later one, and one added during a dispatch waits for the next event.
const { memoryStorage } = require('./fake-page-storage.js')

const fakeWindow = () => {
  const listeners = []
  const clipboard = {
    text: '',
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
    fire (type, init = {}) {
      const event = { ...init, type, stopped: false, defaultPrevented: false, preventDefault () { this.defaultPrevented = true }, stopImmediatePropagation () { this.stopped = true } }
      for (const l of [...listeners].filter((x) => x.type === type)) { if (!event.stopped && listeners.includes(l)) l.fn(event) }
      return event
    }
  }
}

module.exports = { fakeWindow }
