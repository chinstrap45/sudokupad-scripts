// Which browser this run uses. Its own module so page.mjs, which session.mjs imports, reads the same answer. Not a check itself.

const NAMES = ['chromium', 'firefox']

// The browser `LIVE_BROWSER` names, `chromium` when it is unset or empty; any other value throws.
/** @param {NodeJS.ProcessEnv} env @returns {'chromium' | 'firefox'} */
export function browserFrom (env) {
  const raw = env.LIVE_BROWSER
  if (raw === undefined || raw === '') return 'chromium'
  if (raw !== 'chromium' && raw !== 'firefox') throw new Error(`LIVE_BROWSER is ${NAMES.join(' or ')}, got "${raw}"`)
  return raw
}

// A bad value stops the run here, at load, with exit 2.
export const BROWSER = (() => {
  try { return browserFrom(process.env) } catch (e) {
    console.error(`live/session.mjs: ${e.message}`)
    return process.exit(2)
  }
})()

export const IS_FIREFOX = BROWSER === 'firefox'
