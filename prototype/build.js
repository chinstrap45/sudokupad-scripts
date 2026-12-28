'use strict'
// PROTOTYPE, throwaway (issue #2283). Builds src/auto-color-cells/ of this branch into prototype/auto-color-layer.user.js; the root scripts are left as dev has them.
const fs = require('node:fs')
const path = require('node:path')
const { render } = require('../build.js')

render('src/auto-color-cells').then((text) => fs.writeFileSync(path.join(__dirname, 'auto-color-layer.user.js'), text))
