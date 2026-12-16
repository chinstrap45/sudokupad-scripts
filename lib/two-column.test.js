import test from 'node:test'
import assert from 'node:assert/strict'
import { twoColumnCss } from './two-column.js'

const css = twoColumnCss({ editor: '#x-editor', prefix: 'x-', columns: '1fr 2fr' })

test('every rule is scoped to the editor\'s own dialog', () => {
  for (const rule of css.split('\n').filter((line) => line.includes('{') && !line.startsWith('@media'))) assert.ok(rule.includes('#x-editor'), rule)
})

test('the caller\'s columns, and one column below 600 px, after the two-column rules so it wins', () => {
  const two = css.indexOf('grid-template-columns: 1fr 2fr')
  const one = css.indexOf('@media (max-width: 600px)')
  assert.ok(two > 0 && one > two, css)
  assert.ok(css.slice(one).includes('grid-template-columns: minmax(0, 1fr)'), css)
})
