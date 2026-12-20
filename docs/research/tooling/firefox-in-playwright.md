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

## Tampermonkey in Playwright's Firefox: run (2026-12-19)

Tampermonkey 5.5.1, the signed xpi from addons.mozilla.org (`firefox@tampermonkey.net`), Playwright 1.64.1's Firefox 157, headless,
`launchPersistentContext`. The probe scripts were scratch and are not kept.

- **Installs, both ways.** (1) The xpi copied to `<profile>/extensions/firefox@tampermonkey.net.xpi`, launched with
  `firefoxUserPrefs` `extensions.autoDisableScopes: 0` and `extensions.enabledScopes: 15`. (2) `PLAYWRIGHT_FIREFOX_POLICIES_JSON` naming a
  `policies.json` whose `ExtensionSettings` force-installs the xpi from a `file://` URL. Either way Tampermonkey starts with no
  prompt, opens its welcome tab on tampermonkey.net (a Playwright `page` event), and gets a `moz-extension` UUID in `prefs.js`
  (`extensions.webextensions.uuids`). A second launch on the same profile still has it, so the install is kept.
- **Its pages cannot be driven.** `page.goto('moz-extension://<uuid>/options.html')` times out, even with `waitUntil: 'commit'`, and
  so do `evaluate` and `screenshot` on that page; `window.open` of it from a web page is denied ("Access ... from script denied").
- **So no userscript gets installed.** Opening a `.user.js` URL is taken by Tampermonkey (`NS_ERROR_ABORT` on the `goto`), and the
  install tab it opens never shows in `context.pages()`, so there is no Install button to click; a page the script `@match`es
  then shows it never ran.
- **Firefox's remote debugging protocol reaches it.** Launched with `args: ['-start-debugger-server', '<port>']` and the prefs
  `devtools.debugger.remote-enabled`, `devtools.chrome.enabled` (true) and `devtools.debugger.prompt-connection` (false), Firefox
  answers on that TCP port beside Juggler. After the `.user.js` `goto`, the root actor's `listTabs` lists Tampermonkey's install tab
  (`moz-extension://<uuid>/ask.html?aid=...`); its descriptor's `getTarget` gives a `consoleActor`, and `evaluateJSAsync` there reads
  the tab ("Install FF Probe v1.0 ... SOURCE http://127.0.0.1:.../probe.user.js", buttons Install and Cancel) and clicks Install.
  The script then ran on a page it `@match`es, and again after a relaunch of the profile with no install step. Opening the same URL
  again offers "Reinstall" (the update offer, as the Chromium test reads it). The click's own reply never comes back, since
  the tab closes on install: click in a `setTimeout` and return first.
- **The dashboard reads the same way** (#1793): the tab descriptor's `navigateTo` (`url` and `waitForLoad`, both required) moves an
  ordinary tab to `moz-extension://<uuid>/options.html#nav=dashboard`, and `evaluateJSAsync` there reads the `tr.scripttr` rows.
  Playwright still reports the tab's old URL, and closes it as usual.
- **Untried:** filling Tampermonkey's storage directly.

## Tampermonkey on Firefox

Read from Tampermonkey's documentation (`@sandbox`, `@grant`, FAQ Q404) and MDN's "Share objects with page scripts":
`@sandbox` defaults to `raw`, the page's own world, in both browsers; `@sandbox JavaScript` is a Firefox-only world where
`unsafeWindow` is Xray-wrapped. The scripts here declare `@grant none` (19 header lines) or `GM_getValue`/`GM_setValue`/`GM_listValues`
(two scripts), and no `@sandbox`. A page-injected test does not see injection timing (`@run-at`; two scripts use
`document-start`) or a Firefox world for the granted scripts, which only a real Tampermonkey shows.

## Verdict

The live suite's Playwright calls work in Playwright's Firefox; whether the harness and SudokuPad do is unrun. Tampermonkey in
Firefox installs and stays in a persistent profile, either route. Playwright cannot reach its pages, but Firefox's remote
debugging protocol can: a userscript installs the way a user installs it, by its URL and the Install button.
