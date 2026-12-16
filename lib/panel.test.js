import test from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { SUDOKUPAD_PURPLE } from './sudokupad.js'
import { TRAY_COLOR, panelCss, SETTINGS_ICON_SVG, SETTINGS_ICON_VIEWBOX, savedSliderValue, SLIDER_STEP_KEYS, steppedSlider, onSliderStep, HELD_REPEAT_MS, HELD_RAMP_MS, HELD_SLIDER_MAX_STEPS, heldRamp, heldSliderSteps, sliderKeyHold, HELD_TICK_MS } from './panel.js'
import { sliderCss } from './slider-row.js'

// panel.js reads rem from basics.js, SUDOKUPAD_PURPLE from sudokupad.js and sliderCss from slider-row.js.

const PEN = { panel: '.tool-pen .controls-input', colorButton: 'button[data-key]', controlButtons: '.tool-pen .controls-input button.mode', tray: 'x-tray', sliders: 'x-sliders', sliderRow: 'x-slider', picker: 'x-picker', wedgeSlider: 'x-wedge', fadeSlider: 'x-fade' }
const css = (options = PEN) => panelCss(options).join('\n')
const ruleOf = (selector, options = PEN) => (new RegExp(`^${selector.replace(/[.[\]~()]/g, '\\$&')} \\{([^}]*)\\}`, 'm').exec(css(options)) || [])[1]

test('the panel keeps SudokuPad\'s outer size, 3 columns of 4.3rem and 17.2rem tall, as a grid of three color rows, the controls and the sliders', () => {
  const panel = ruleOf('.tool-pen .controls-input')
  assert.match(panel, /grid-template-columns: repeat\(3, 4\.3rem\);/)
  assert.match(panel, /grid-template-rows: repeat\(3, 2\.8rem\) 5\.05rem 1fr;/)
  assert.match(panel, /height: 17\.2rem !important;/)
  assert.match(ruleOf('.tool-pen .controls-input button[data-key="0"], .tool-pen .controls-input button[data-control="delete"]'), /display: none !important;/)
})

test('the color buttons are 2.5rem tall at 4rem wide with 0.15rem margins and keep position: relative, which their color line is placed against', () => {
  const colors = ruleOf('.tool-pen .controls-input button[data-key]')
  assert.match(colors, /position: relative;/)
  assert.match(colors, /width: 4rem !important; height: 2\.5rem !important;/)
  assert.match(colors, /margin: 0\.15rem !important;/)
})

test('the selected color button keeps a white face with a 3px inset ring in the panel color, which takes no room', () => {
  const current = ruleOf('.tool-pen .controls-input button[data-key].current')
  assert.match(current, new RegExp(`background-color: #fff; box-shadow: inset 0 0 0 3px ${SUDOKUPAD_PURPLE};`))
  assert.doesNotMatch(current, /border|padding|margin|width|height/, 'a ring that is not inset, or a size, would take room')
})

test('a hold-to-edit picker sits 4px inside its 4rem by 2.5rem color button', () => {
  assert.match(ruleOf('.tool-pen .controls-input .x-picker input'), /width: calc\(4rem - 8px\); height: calc\(2\.5rem - 8px\);/)
})

test('the three controls are one 4rem square size in the fourth grid row, in the panel color', () => {
  const controls = ruleOf(PEN.controlButtons)
  assert.match(controls, /width: 4rem; height: 4rem;/)
  assert.match(controls, /grid-row: 4;/)
  assert.match(controls, new RegExp(`color: ${SUDOKUPAD_PURPLE};`))
})

test('the tray is #efeaf4 with 14px corners, reaches 0.25rem past the color block and starts 0.5rem under it, behind the controls and the sliders, taking no cell', () => {
  assert.equal(TRAY_COLOR, '#efeaf4')
  const tray = ruleOf('.x-tray')
  assert.match(tray, /background: #efeaf4; border-radius: 14px;/)
  assert.match(tray, /margin: 0\.5rem -0\.25rem 0;/)
  assert.match(tray, /grid-row: 4 \/ 6; grid-column: 1 \/ 4;/)
  assert.match(tray, /position: absolute; inset: 0;/)
  // The controls and the sliders sit on z-index 1, so the tray's 0 puts it behind both.
  assert.match(tray, /z-index: 0;/)
  assert.match(ruleOf(PEN.controlButtons), /z-index: 1;/)
  assert.match(ruleOf('.x-sliders'), /z-index: 1;/)
})

test('with no sliders block the tray ends under the controls, 0.25rem past their margin, not at the panel\'s edge', () => {
  const rule = ruleOf('.tool-pen .controls-input:not(:has(.x-sliders)) .x-tray')
  assert.match(rule, /grid-row: 4 \/ 5;/)
  assert.match(rule, /margin-bottom: -0\.25rem;/)
})

test('the sliders block spans the three columns of the fifth grid row, with the buttons\' margin and 0.4rem below, and draws no box of its own', () => {
  const rules = [...css().matchAll(/^\.x-sliders \{([^}]*)\}/gm)].map((m) => m[1])
  assert.equal(rules.length, 2, 'the block has its placing rule and its layout rule')
  assert.doesNotMatch(rules.join(' '), /border:|background/)
  const rule = rules[0]
  assert.match(rule, /grid-row: 5; grid-column: 1 \/ 4;/)
  assert.match(rule, /box-sizing: border-box;/)
  assert.match(rule, /margin: 0\.15rem 0\.15rem 0\.4rem;/)
  assert.doesNotMatch(rule, /border:|background/)
  assert.match(rule, /z-index: 1;/)
})

test('Keypad Flipped swaps the first and third color rows by grid row, under the panel selector', () => {
  const rule = (key) => ruleOf(`.setting-flipkeypad .tool-pen .controls-input button[data-key="${key}"]`)
  ;[1, 2, 3].forEach((key) => assert.equal(rule(key), ' grid-row: 3 / span 1; '))
  ;[7, 8, 9].forEach((key) => assert.equal(rule(key), ' grid-row: 1 / span 1; '))
})

test('two scripts get the same rules under their own selectors and nothing of the other\'s', () => {
  const draw = css({ ...PEN, panel: '.tool-textanywhere .controls-input', controlButtons: '.tool-textanywhere .controls-input button.clear', tray: 'd-tray', sliders: 'd-sliders', sliderRow: 'd-slider', wedgeSlider: 'd-size', fadeSlider: 'd-opacity' })
  assert.match(draw, /^\.tool-textanywhere \.controls-input \{ display: grid !important;/m)
  assert.doesNotMatch(draw, /tool-pen|x-tray|x-wedge/)
})

test('a button named as pressButtons presses like the controls, and a panel that names none has the same rules as before', () => {
  const eye = '.tool-pen .controls-input button.eye'
  const list = `.tool-pen .controls-input button[data-key], .tool-pen .controls-input button.mode, ${eye}`
  const withEye = { ...PEN, pressButtons: eye }
  assert.match(ruleOf(list, withEye), /transition: transform 120ms ease-out;/)
  assert.match(ruleOf(`:is(${list}):active`, withEye), /transform: scale\(0\.97\);/)
  assert.equal(css(withEye).includes(`${list} { transition: none; } :is(${list}):active { transform: none; }`), true)
  assert.equal(css(PEN).includes('button.eye'), false)
  // A panel that names none presses the color buttons and the controls alone, with the same rules.
  const bare = `.tool-pen .controls-input button[data-key], ${PEN.controlButtons}`
  assert.match(ruleOf(bare), /transition: transform 120ms ease-out;/)
  assert.match(ruleOf(`:is(${bare}):active`), /transform: scale\(0\.97\);/)
})

test('a pressed color button or control shrinks to 0.97 over 120 ms, and the whole press motion is off under reduced motion', () => {
  const two = { ...PEN, controlButtons: '.tool-pen .controls-input button.mode, .tool-pen .controls-input button.page' }
  const list = '.tool-pen .controls-input button[data-key], .tool-pen .controls-input button.mode, .tool-pen .controls-input button.page'
  assert.match(ruleOf(list, two), /transition: transform 120ms ease-out;/)
  assert.match(ruleOf(`:is(${list}):active`, two), /transform: scale\(0\.97\);/)
  const reduced = '@media (prefers-reduced-motion: reduce) { ' + list + ' { transition: none; } :is(' + list + '):active { transform: none; } }'
  assert.equal(css(two).includes(reduced), true, `the reduced motion block is missing from:\n${css(two)}`)
})

test('the settings gear is one whole <svg> in the text color, framed by its own viewBox and hidden from screen readers', () => {
  assert.match(SETTINGS_ICON_SVG, /^<svg viewBox="-1\.51 -2\.63 27\.882 27\.882" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M[^"]+"\/><circle cx="12" cy="12" r="3"\/><\/svg>$/)
  assert.equal(SETTINGS_ICON_VIEWBOX, '-1.51 -2.63 27.882 27.882')
})

test('sliderCss is the slider rules alone, so a slider outside a tool panel (a menu) is styled as the panel\'s are, and panelCss ends with exactly them', () => {
  const alone = sliderCss({ sliderRow: 'x-slider', wedgeSlider: 'x-wedge', fadeSlider: 'x-fade' })
  assert.deepEqual(panelCss(PEN).slice(-alone.length), alone)
  assert.ok(alone.some((rule) => rule.startsWith('#x-wedge::-webkit-slider-runnable-track {')))
  assert.ok(alone.every((rule) => !/grid|tray/.test(rule)), 'no panel layout in it')
})

test('SLIDER_STEP_KEYS: + and = step up, - steps down, and no other key steps', () => {
  assert.deepEqual(SLIDER_STEP_KEYS, { '+': 1, '=': 1, '-': -1 })
})

test('steppedSlider moves by the range\'s step in the direction and stops at the ends', () => {
  const range = { min: 1, max: 16, step: 0.5 }
  assert.equal(steppedSlider(range, 5, 1), 5.5)
  assert.equal(steppedSlider(range, 5, -1), 4.5)
  assert.equal(steppedSlider(range, 16, 1), 16)
  assert.equal(steppedSlider(range, 1, -1), 1)
})

test('onSliderStep takes a number on the step grid counted from min, within the ends, and nothing else', () => {
  const range = { min: 20, max: 100, step: 5 }
  for (const ok of [20, 25, 80, 100]) assert.equal(onSliderStep(range, ok), true, String(ok))
  for (const bad of [15, 105, 22, 20.5, '20', null, undefined, NaN, Infinity, true, [20]]) assert.equal(onSliderStep(range, bad), false, String(bad))
})

test('onSliderStep counts a fractional step from min, and a whole-number range stays whole', () => {
  assert.equal(onSliderStep({ min: 1, max: 16, step: 0.5 }, 2.5), true)
  assert.equal(onSliderStep({ min: 1, max: 16, step: 0.5 }, 2.25), false)
  assert.equal(onSliderStep({ min: 1, max: 16, step: 1 }, 2.5), false)
})

test('heldRamp does nothing before the pause, then starts at `from` and reaches `to` after the ramp, and stays there', () => {
  assert.equal(heldRamp(0, 2, 10), 0)
  assert.equal(heldRamp(HELD_REPEAT_MS - 1, 2, 10), 0)
  assert.equal(heldRamp(HELD_REPEAT_MS, 2, 10), 2)
  assert.equal(heldRamp(HELD_REPEAT_MS + HELD_RAMP_MS / 2, 2, 10), 6)
  assert.equal(heldRamp(HELD_REPEAT_MS + HELD_RAMP_MS, 2, 10), 10)
  assert.equal(heldRamp(HELD_RAMP_MS * 10, 2, 10), 10)
})

test('a held + or - waits out the pause, then steps once a tick and ramps to the most steps a tick', () => {
  assert.equal(heldSliderSteps(HELD_REPEAT_MS - 1), 0)
  assert.equal(heldSliderSteps(HELD_REPEAT_MS), 1)
  assert.equal(heldSliderSteps(HELD_REPEAT_MS + HELD_RAMP_MS / 2) > 1, true)
  assert.equal(heldSliderSteps(HELD_RAMP_MS * 10), HELD_SLIDER_MAX_STEPS)
  assert.equal(HELD_SLIDER_MAX_STEPS > 1, true)
})

test('savedSliderValue takes a value on one of the slider\'s steps and refuses one off a step, out of range or not a number', () => {
  const range = { min: 1, max: 3, step: 0.5 }
  for (const on of [1, 1.5, 3]) assert.equal(savedSliderValue(range, on), on)
  for (const off of [1.25, 0.5, 3.5, '2', null, undefined, NaN]) assert.equal(savedSliderValue(range, off), undefined, String(off))
})

const nextTick = (ticks) => new Promise((resolve) => ticks.push(resolve))

test('sliderKeyHold: a new + or - press takes the hold over, so the ramp steps the new direction, and only the new key\'s release ends it', async () => {
  const waiting = []
  const seen = []
  const hold = sliderKeyHold((current) => {
    seen.push(current.direction)
    waiting.splice(0).forEach((resolve) => resolve())
  })
  try {
    hold.press('Equal', 1)
    hold.press('Minus', -1)
    hold.release('Equal')
    await nextTick(waiting)
    await nextTick(waiting)
    assert.deepEqual(seen.filter((d) => d !== -1), [], 'every tick steps down, and the first key\'s release does not end the new hold')
    hold.release('Minus')
    const ticks = seen.length
    await sleep(3 * HELD_TICK_MS) // nothing happened: no tick after the release
    assert.equal(seen.length, ticks)
  } finally {
    hold.stop()
  }
})

test('sliderKeyHold: stop ends a hold, and a release of another key leaves it', async () => {
  const waiting = []
  let ticks = 0
  const hold = sliderKeyHold(() => {
    ticks++
    waiting.splice(0).forEach((resolve) => resolve())
  })
  try {
    hold.press('Minus', -1)
    hold.release('Equal')
    await nextTick(waiting)
    hold.stop()
    const stopped = ticks
    await sleep(3 * HELD_TICK_MS) // nothing happened: no tick after stop
    assert.equal(ticks, stopped)
  } finally {
    hold.stop()
  }
})
