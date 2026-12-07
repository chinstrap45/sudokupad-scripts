// Auto Rules Resizer's "is on" bar.
import { onBarSuite } from '../on-bar.mjs'
import { useBrowser } from '../session.mjs'

onBarSuite(useBrowser(), 'auto-rules-resizer.user.js')
