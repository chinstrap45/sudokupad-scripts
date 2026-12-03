'use strict'
// Stand-ins for the lib tests that press a dialog button: a document that holds only the attributes lib/press-claim.js marks, and the press SudokuPad hands a button's handler.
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

const fakePress = ({ clientX = 100, clientY = 100, ...rest } = {}) => ({ clientX, clientY, propagationStopped: false, stopPropagation () { this.propagationStopped = true }, ...rest })

module.exports = { fakeClaimDocument, fakePress }
