/* eslint-env browser */
import './hold.js'
import '../adjustable-grid-labels/adjustable-grid-labels.js'
import '../auto-color-cells/auto-color-cells.js'
import '../auto-rules-resizer/auto-rules-resizer.js'
import '../dark-page/dark-page.js'
import '../logic-masters-list-tools/logic-masters-list-tools.js'
import '../logic-masters-puzzle-preview/logic-masters-puzzle-preview.js'
import '../pen-tool-extras/pen-tool-extras.js'
import '../penpa-redirect/penpa-redirect.js'
import '../puzzle-history/puzzle-history.js'
import '../text-anywhere/text-anywhere.js'
import '../ui-tweaks/ui-tweaks.js'
import { inBrowser, releaseStarts } from '../../lib/boot.js'
import { partsFor } from './sites.js'

const MEGAPACK_VERSION = '0.1.3'
const MEGAPACK_NAME = "ChinStrap's Puzzle Megapack"
export { PARTS, partsFor, siteOf } from './sites.js'

// Every part is on: no switches yet. A part that throws while it starts leaves the others running.
inBrowser(() => {
  const starts = releaseStarts()
  for (const id of partsFor(location)) {
    try {
      starts.get(id)?.()
    } catch (error) {
      console.error(`${MEGAPACK_NAME} ${MEGAPACK_VERSION}: ${id} did not start`, error)
    }
  }
})
