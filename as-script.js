'use strict'
// A lib file is an ES module and a script's copy is plain statements: the copy drops the `import` lines (the script already holds what they
// name, copied in above) and the `export` keyword. The loader of the tests in test/ evaluates the same text.
const IMPORT_LINE = /^import .* from '\.\/[a-z][a-z0-9-]*\.js'.*$\n/gm
// The line a module keeps for the copies: the names the copy reads from outside it, in the order and with the comment the scripts already hold.
// A module's own `import` lines name the same ones for the linter, so this line is no `/* global */` comment there, which would be unused.
const COPY_GLOBAL = /^\/\/ copy-global ([^/\n]*?)(?= \/\/|$)/gm
const EXPORT_WORD = /^export (?=(?:async function|function|const|let|var|class)\b)/gm
/** @param {string} module a lib module's text @returns {string} the same statements as a script copies them */
const asScript = (module) => module.replace(IMPORT_LINE, '').replace(EXPORT_WORD, '').replace(COPY_GLOBAL, '/* global $1 */')

module.exports = { asScript }
