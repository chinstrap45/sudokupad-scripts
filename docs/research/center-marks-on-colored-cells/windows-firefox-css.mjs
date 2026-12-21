// #1825: prints UI Tweaks' center-mark CSS at every step above 100, as Firefox gets it, for windows-firefox-probe.mjs.
// Run: node docs/research/center-marks-on-colored-cells/windows-firefox-css.mjs > <scratch>/rules.json
globalThis.CSS = { supports: (p) => p === '-moz-appearance' }
const R = new URL('../../../src/ui-tweaks/', import.meta.url).href
const { centerMarkCss } = await import(R + 'board-css.js')
const { MARK_SIZES } = await import(R + 'options.js')
const rules = MARK_SIZES.filter((s) => s > 100).map((s) => [s, centerMarkCss(s)])
process.stdout.write(JSON.stringify(rules))
