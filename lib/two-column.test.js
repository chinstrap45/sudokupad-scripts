import test from 'node:test'
import assert from 'node:assert/strict'
import { ONE_COLUMN_BELOW_PX, twoColumnCss, twoColumnHtml } from './two-column.js'

const css = twoColumnCss({ editor: '#x-editor', prefix: 'x-', columns: '1fr 2fr' })

test('every rule is scoped to the editor\'s own dialog', () => {
  for (const rule of css.split('\n').filter((line) => line.includes('{') && !line.startsWith('@media'))) assert.ok(rule.includes('#x-editor'), rule)
})

test('the caller\'s columns, and one column in a narrow window, after the two-column rules so it wins', () => {
  const two = css.indexOf('grid-template-columns: 1fr 2fr')
  const one = css.indexOf(`@media (max-width: ${ONE_COLUMN_BELOW_PX}px)`)
  assert.ok(two > 0 && one > two, css)
  assert.ok(css.slice(one).includes('grid-template-columns: minmax(0, 1fr)'), css)
})

test('the dialog is as wide as `fit-content`, or as the caller says', () => {
  assert.ok(css.includes('width: fit-content !important'), css)
  assert.ok(twoColumnCss({ editor: '#x', prefix: 'x-', columns: '1fr 1fr', width: 'max-content' }).includes('width: max-content !important'))
})

test('twoColumnHtml writes the classes the rules style', () => {
  const { layout, sectionTitle, divider } = twoColumnHtml('x-')
  assert.equal(layout('a', 'b'), '<div class="x-layout"><div class="x-cell">a</div><div class="x-cell">b</div></div>')
  assert.equal(sectionTitle('T'), '<div class="x-section-title">T</div>')
  assert.equal(divider, '<div class="x-divider"></div>')
})
