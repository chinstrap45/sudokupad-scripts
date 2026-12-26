// A Save or a Paste that fails leaves everything as it was. With no mode saved, a Save writes it beside the profiles, so a Save that fails has to take it away again.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, chipLookOn, EDITOR, MODE_KEY, openSession, PROFILES_KEY, savedProfiles, PLANTED_PROFILES, openEditorOn } from './auto-color-cells-fixtures.mjs'
import { dialogButton, paste, savedValue } from '../settings.mjs'
import { scriptSource, useBrowser } from '../session.mjs'

const script = scriptSource('auto-color-cells.user.js')
const ROWS = `${EDITOR} [data-role=profile-row]`

const browser = useBrowser()

describe('Auto Color Cells\'s Save and Paste are all-or-nothing', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ;({ context, p } = await openSession(browser(), script, { saved: savedProfiles(PLANTED_PROFILES), contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } }))
  })
  after(async () => { await context.close() })

  const stored = (key) => savedValue(p, key)

  it('a Save that throws after the profiles were stored leaves the stored profiles as they were, and says Not saved', async () => {
    const before = await stored(PROFILES_KEY)
    const modeBefore = await stored(MODE_KEY)
    // Once the profiles are written, the next JSON.stringify throws, once: the comparison of the old and new groups, which no guard wraps.
    await p.evaluate((key) => {
      const set = Framework.setData
      const stringify = JSON.stringify
      let armed = false
      Framework.setData = (k, v) => {
        const result = set.call(Framework, k, v)
        if (k === key && !armed) {
          armed = true
          JSON.stringify = (...args) => {
            JSON.stringify = stringify
            throw new Error('groups unreadable')
          }
        }
        return result
      }
    }, PROFILES_KEY)
    await openEditorOn(p)
    await p.hover(`${ROWS}:nth-child(2)`)
    await p.click(`${ROWS}:nth-child(2) button[data-act=delete]`)
    await dialogButton(p, 'Save').click()
    await p.locator('.dialog [data-role="settings-status"]').filter({ hasText: 'Not saved: groups unreadable' }).waitFor()
    assert.deepEqual(await stored(PROFILES_KEY), before)
    assert.deepEqual(await stored(MODE_KEY), modeBefore)
    await dialogButton(p, 'Cancel').click()
  })

  it('a paste that throws after the button was drawn again leaves the button\'s colors as they were', async () => {
    const look = await chipLookOn(p)
    await openEditorOn(p)
    await p.evaluate(({ key, button }) => {
      const icon = document.querySelector(`${button} .icon`).innerHTML
      const get = Framework.getData
      Framework.getData = (k) => {
        if (k === key && document.querySelector(`${button} .icon`).innerHTML !== icon) {
          Framework.getData = get
          throw new Error('profiles unreadable')
        }
        return get.call(Framework, k)
      }
    }, { key: PROFILES_KEY, button: BUTTON })
    const other = { profiles: [{ name: 'Mine', groups: [{ key: '7', digits: ['1'] }] }], active: 0 }
    assert.equal(await paste(p, JSON.stringify({ [PROFILES_KEY]: other })), 'Could not paste: profiles unreadable')
    assert.deepEqual(await chipLookOn(p), look)
    await dialogButton(p, 'Cancel').click()
  })
})
