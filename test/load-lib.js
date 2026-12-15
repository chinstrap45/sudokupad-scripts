'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { asScript } = require('../as-script.js')

// A test in test/ evaluates a lib/ module's text as the statements sync-lib.js pastes into a script (its `import` and `export` dropped), so it can hand the text names that stand for browser globals. `modules` are lib/ file names without `.js`, in an order where
// each module's load-time reads come from the ones before it (node sync-lib.js refuses a script that copies them the other way). `names` are the top-level names to hand back. `params` are names the text reads from outside
// (a fake `document`, say); they are the function's parameters.
/** @param {string[]} modules @param {string[]} names @param {Record<string, unknown>} [params] @returns {Record<string, any>} */
function loadLib (modules, names, params = {}) {
  const text = modules.map((name) => asScript(fs.readFileSync(path.join(__dirname, '..', 'lib', `${name}.js`), 'utf8'))).join('\n')
  return new Function(...Object.keys(params), `${text}\nreturn { ${names.join(', ')} }`)(...Object.values(params)) // eslint-disable-line no-new-func -- the text is evaluated as statements, not imported
}

module.exports = { loadLib }
