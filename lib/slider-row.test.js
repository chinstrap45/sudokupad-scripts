import test from 'node:test'
import assert from 'node:assert/strict'
import { SUDOKUPAD_PURPLE } from './sudokupad.js'
import { sliderCss, sliderRowMarkup, installSliderGuards } from './slider-row.js'

const OPTIONS = { sliderRow: 'x-slider', wedgeSlider: 'x-wedge', fadeSlider: 'x-fade' }
const css = () => sliderCss(OPTIONS).join('\n')
const ruleOf = (selector) => (new RegExp(`^${selector.replace(/[.[\]~()]/g, '\\$&')} \\{([^}]*)\\}`, 'm').exec(css()) || [])[1]

test('the wedge track is the thickness-style picture and the fade track a gradient to the panel color, each only on its own slider id', () => {
  assert.match(ruleOf('#x-wedge::-webkit-slider-runnable-track'), /background: url\("data:image\/svg\+xml,/)
  assert.match(ruleOf('#x-wedge::-moz-range-track'), /background: url\("data:image\/svg\+xml,/)
  assert.match(ruleOf('#x-fade::-webkit-slider-runnable-track'), new RegExp(`background: linear-gradient\\(to right, color-mix\\(in srgb, ${SUDOKUPAD_PURPLE} 8%, transparent\\), ${SUDOKUPAD_PURPLE}\\);`))
  assert.match(ruleOf('#x-fade::-moz-range-track'), /background: linear-gradient/)
})

test('both thumbs are 1.1rem white circles ringed in the panel color, centered on the 0.8rem track', () => {
  assert.match(ruleOf('.x-slider input::-webkit-slider-thumb'), new RegExp(`margin-top: -0\\.15rem; box-sizing: border-box; width: 1\\.1rem; height: 1\\.1rem; border-radius: 50%; background: #fff; border: 0\\.2rem solid ${SUDOKUPAD_PURPLE};`))
  assert.match(ruleOf('.x-slider input::-moz-range-thumb'), /width: 1\.1rem; height: 1\.1rem;/)
})

const fakeDocument = (sliders) => {
  const listeners = {}
  const win = {}
  const doc = { activeElement: null, addEventListener: (type, fn, capture) => { listeners[`doc:${type}`] = { fn, capture } } }
  win.addEventListener = (type, fn, capture) => { listeners[`win:${type}`] = { fn, capture } }
  installSliderGuards(sliders, doc, win)
  return { doc, listeners }
}
const target = (matches) => ({ closest: (selector) => (matches === selector ? {} : null) })

test('a mouse move over the sliders is kept from the page, a move elsewhere is not, and the guard runs first (capture)', () => {
  const { listeners } = fakeDocument('.x-sliders')
  assert.equal(listeners['doc:mousemove'].capture, true)
  const over = { target: target('.x-sliders'), stopped: false, stopPropagation () { this.stopped = true } }
  listeners['doc:mousemove'].fn(over)
  assert.equal(over.stopped, true)
  const elsewhere = { target: target('.other'), stopped: false, stopPropagation () { this.stopped = true } }
  listeners['doc:mousemove'].fn(elsewhere)
  assert.equal(elsewhere.stopped, false)
})

test('a press on the sliders is kept from the page once it has reached the slider (not in capture) and is not cancelled, so the thumb drags; a press elsewhere goes on', () => {
  const { listeners } = fakeDocument('.x-sliders')
  assert.equal(Boolean(listeners['doc:mousedown'].capture), false)
  const press = (matches) => ({ target: target(matches), stopped: false, prevented: false, stopPropagation () { this.stopped = true }, preventDefault () { this.prevented = true } })
  const [over, elsewhere] = [press('.x-sliders'), press('.other')]
  listeners['doc:mousedown'].fn(over)
  listeners['doc:mousedown'].fn(elsewhere)
  assert.deepEqual([over.stopped, over.prevented], [true, false])
  assert.equal(elsewhere.stopped, false)
})

test('releasing the pointer blurs a focused slider and no other element, in the capture phase', () => {
  const { doc, listeners } = fakeDocument('.x-sliders')
  assert.equal(listeners['win:pointerup'].capture, true)
  let blurred = 0
  doc.activeElement = { matches: (selector) => selector === '.x-sliders input', blur: () => { blurred++ } }
  listeners['win:pointerup'].fn()
  assert.equal(blurred, 1)
  doc.activeElement = { matches: () => false, blur: () => { blurred++ } }
  listeners['win:pointerup'].fn()
  doc.activeElement = null
  listeners['win:pointerup'].fn()
  assert.equal(blurred, 1)
})

const FADE = { id: 'x-fade', label: 'Opacity', range: { min: 20, max: 100, step: 5 }, value: 35 }

test('a shown slider row is the element the CSS styles, `.x-slider input`, holding one range input with the range, value and label', () => {
  const html = sliderRowMarkup('x-slider', true, FADE)
  assert.ok(ruleOf('.x-slider input'), 'the lib styles the input inside the row class')
  assert.equal(html, '<div class="x-slider" title="Opacity"><input type="range" id="x-fade" aria-label="Opacity" tabindex="-1" min="20" max="100" step="5" value="35"></div>')
})

test('a hidden slider row is an empty placeholder of the same class, so the other slider keeps its place', () => {
  const html = sliderRowMarkup('x-slider', false, FADE)
  assert.equal(html, '<div class="x-slider" data-empty></div>')
  assert.ok(ruleOf('.x-slider'), 'the placeholder takes the row\'s height from the lib\'s own rule')
})

test('sliderCss with no fade slider names no fade id', () => {
  const alone = sliderCss({ sliderRow: 'x-slider', wedgeSlider: 'x-wedge' }).join('\n')
  assert.doesNotMatch(alone, /undefined/)
  assert.match(alone, /#x-wedge::-moz-range-track/)
})
