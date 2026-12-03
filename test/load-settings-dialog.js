'use strict'
const { fakeClaimDocument } = require('./fake-press.js')
const { loadLib } = require('./load-lib.js')

// lib/settings-dialog.js with the modules it calls.
const loadSettingsDialog = (names, { Framework = {}, document = fakeClaimDocument() } = {}) =>
  loadLib(['plain', 'sudokupad', 'write-style', 'press-claim', 'press-end', 'settings-dialog'], names, { Framework, document })

module.exports = { loadSettingsDialog }
