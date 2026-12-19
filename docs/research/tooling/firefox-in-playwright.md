# Firefox in Playwright, for the live tests and the Tampermonkey test

2026-12-19. Question: can the live tests and the Tampermonkey test, which run in Playwright's Chromium, run the same way in Firefox?
Playwright 1.64.1 (`npx playwright --version`).

## What was run

`playwright install firefox` (into a scratch browsers path, under a minute) gave `firefox-1555`, Firefox 157.0
(`playwright-core/browsers.json`; the UA reads `rv:157.0 Gecko/20100101 Firefox/157.0`). Headless, on a scratch page:

- `newContext` with an 800x600 viewport, `deviceScaleFactor: 2` (read back as 2) and `colorScheme: 'dark'` (matched): works.
- `context.addInitScript`, `page.route` with `route.fulfill` on an https URL, `recordHar` then `routeFromHAR`: work.
- `firefox.launchPersistentContext(dir)`: works.
- `mouse.wheel(0, 100)`: a wheel event with `deltaMode` 0. Playwright has no `deltaMode` option in any browser; a line or page
  wheel needs a synthetic `WheelEvent` in the page, as in Chromium.
- `keyboard.press('Shift+A')`, a right-button `mouse.down`/`up` (pointerdown `button` 2), `page.screenshot()`: work.
- Not run: a real SudokuPad page, the `live/` harness, fullscreen actually engaging, the screen-size emulation.

## Playwright's Firefox

A patched Gecko build (the Juggler protocol, `browser_patches/firefox/juggler`): the patches are automation hooks, so page JS and
CSS run on the real engine. A stock Firefox over WebDriver BiDi (`moz-firefox` channels) is experimental, with known failures
(microsoft/playwright#37277, open 2026-12-03). The stable Firefox version on this date was not looked up, so the lag is unknown.

## Extensions: no supported route

Playwright does not load Firefox extensions: microsoft/playwright#7297 was closed 2024-12-03 as "outside of the scope for
Playwright"; `--load-extension` is Chromium's. Workarounds, none run here:

- An enterprise policy file: `PLAYWRIGHT_FIREFOX_POLICIES_JSON` (named in Playwright 1.64.1's `types.d.ts`) pointing at a
  `policies.json` whose `ExtensionSettings` force-installs a `file://` xpi. A user in #7297 (2025-09-25) reports it working for
  uBlock Origin; Tampermonkey is untried.
- `playwright-webextext` (npm, ueokande): installs a temporary add-on over Firefox's remote debugging protocol; #7297 comments in
  Feb-Mar 2026 say it still works. Page actions on `moz-extension://` pages are reported blocked (2023), which the dashboard
  check in the Chromium Tampermonkey test relies on.
- A profile holding the extension, or `firefoxUserPrefs`: reported to raise an "Add extension?" prompt or fail (#15299, #16544).

## Tampermonkey on Firefox

Read from Tampermonkey's documentation (`@sandbox`, `@grant`, FAQ Q404) and MDN's "Share objects with page scripts":
`@sandbox` defaults to `raw`, the page's own world, in both browsers; `@sandbox JavaScript` is a Firefox-only world where
`unsafeWindow` is Xray-wrapped. The scripts here declare `@grant none` (19 header lines) or `GM_getValue`/`GM_setValue`/`GM_listValues`
(two scripts), and no `@sandbox`. A page-injected test does not see injection timing (`@run-at`; two scripts use
`document-start`) or a Firefox world for the granted scripts, which only a real Tampermonkey shows.

## Verdict

The live suite's Playwright calls work in Playwright's Firefox; whether the harness and SudokuPad do is unrun. Tampermonkey in
Firefox has only unsupported routes, the policy file first.
