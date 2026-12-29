import { PICTURE_CONTEXT } from '../page.mjs'

/** A page the tests serve in place of a real site's. @param {string} [body] */
export const blank = (body = '') => ({ contentType: 'text/html', body: `<!doctype html><title>blank</title>${body}` })

/**
 * A page that runs `script` at document start and whose every request `answer` handles. It closes with the test.
 * @param {import('node:test').TestContext} t
 * @param {import('playwright').Browser} browser
 * @param {string} script
 * @param {(route: import('playwright').Route) => unknown} answer
 */
export async function openRedirecting (t, browser, script, answer) {
  const context = await browser.newContext(PICTURE_CONTEXT)
  t.after(() => context.close())
  await context.route('**/*', answer)
  await context.addInitScript({ content: script })
  return context.newPage()
}
