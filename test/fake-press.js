'use strict'
// A document that holds only the attributes lib/press-claim.js marks, and a press at (100, 100) as SudokuPad hands it to a button's handler.
function fakeClaimDocument () {
  const attributes = new Map()
  return {
    documentElement: {
      getAttribute: (name) => (attributes.has(name) ? attributes.get(name) : null),
      setAttribute: (name, value) => attributes.set(name, String(value)),
      removeAttribute: (name) => attributes.delete(name)
    },
    attributes
  }
}

/** @type {(over?: Record<string, unknown>) => { clientX: number, clientY: number, propagationStopped: boolean, stopPropagation: () => void } & Record<string, any>} */
const fakePress = (over = {}) => ({ clientX: 100, clientY: 100, propagationStopped: false, stopPropagation () { this.propagationStopped = true }, ...over })

module.exports = { fakeClaimDocument, fakePress }
