'use strict'
// Penpa+ Redirect's text run on a stand-in page, as a browser runs it at document start.
const vm = require('node:vm')

/** @param {string} source @param {string} href the page it runs on @returns {string | null} the address it moves the page to, or null when it leaves it alone */
function redirectOf (source, href) {
  let target = null
  vm.runInNewContext(source, { document: {}, location: { href, replace: (/** @type {string} */ url) => { target = url } } })
  return target
}

module.exports = { redirectOf }
