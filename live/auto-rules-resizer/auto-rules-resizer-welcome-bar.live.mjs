// Auto Rules Resizer's welcome bar.
import { welcomeBarSuite } from '../welcome-bar.mjs'
import { useBrowser } from '../session.mjs'

welcomeBarSuite(useBrowser(), 'auto-rules-resizer.user.js')
