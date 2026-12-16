// Live check of every script's startup on sudokupad.app, in headless Chromium, at each injection time.
// The injection time matters only while a script starts up, so this file runs each script at all three:
//   document-idle: at DOMContentLoaded, as `@run-at document-idle` approximates it
//   before-start:  after the page loads, before Start Puzzle
//   after-start:   after Start Puzzle, when the controls already exist
// For each script and time: the page raises no error, the script's control appears, and one representative
// action works. At document-idle, SudokuPad's `Framework` and `getApp` also exist when the script runs.
// The last block runs each script before SudokuPad's deferred scripts instead, as real Tampermonkey sometimes does (#1641).
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { captureConsoleErrors, MODES, openPage, START, startPuzzle } from './page.mjs'
import { SCRIPTS } from './scripts.mjs'
import { openWith, scriptSource, useBrowser, withGmStorage } from './session.mjs'

const CONCURRENCY = 5

const RECORD_START_SHOWN = `window.__startShownAtInjection = [...document.querySelectorAll('button')].some((b) => ${START}.test(b.textContent) && b.getClientRects().length > 0);\n`

const browser = useBrowser()

describe('startup', { concurrency: CONCURRENCY }, () => {
  for (const script of SCRIPTS) {
    for (const mode of MODES) {
      describe(`${script.name}, injected ${mode}`, { concurrency: false }, () => {
        let context, p, errors

        before(async () => {
          const code = (mode === 'before-start' ? RECORD_START_SHOWN : '') + scriptSource(script.file)
          ;({ context, p, errors } = await openWith(browser(), [{ code }], { mode, seed: captureConsoleErrors }))
          await script.ready(p)
        })
        after(async () => { await context.close() })

        // Only this mode runs the script before the page's own scripts have finished;
        // the other two wait for Framework before injecting, so the check would be vacuous.
        if (mode === 'document-idle') {
          it('Framework and getApp exist when the script runs', async () => {
            assert.equal(await p.evaluate(() => window.__fwAtIdle), 'function/function')
          })
        }

        if (mode === 'before-start') {
          it('the Start Puzzle button still shows when the script runs', async () => {
            assert.equal(await p.evaluate(() => window.__startShownAtInjection), true)
          })
        }

        it('one representative action works', async () => {
          await script.act(p)
        })

        // After the action: a settings entry is found in an open dialog, which would take the action's keys.
        it('the script\'s control appears', async () => {
          await script.control(p)
        })

        it('the page raised no error', () => {
          assert.deepEqual(errors, [])
        })
      })
    }
  }
})

// Here `Framework` does not exist yet, so a script has to start later.
describe('startup, run before SudokuPad\'s own scripts', { concurrency: CONCURRENCY }, () => {
  for (const script of SCRIPTS) {
    it(`${script.name} starts and works`, async () => {
      // At 'interactive' and before the deferred scripts, where real Tampermonkey was seen to run them.
      const code = `document.addEventListener('readystatechange', () => {
window.__injectedAt = document.readyState + '/' + typeof Framework;
${withGmStorage(scriptSource(script.file))}
}, { once: true })`
      const { context, p, errors } = await openPage(browser(), { seed: (page) => page.addInitScript({ content: code }) })
      try {
        await startPuzzle(p)
        await script.ready(p)
        await script.act(p)
        await script.control(p)
        assert.equal(await p.evaluate(() => window.__injectedAt), 'interactive/undefined')
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    })
  }
})
