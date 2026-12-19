# Firefox's Tampermonkey test clicks Install over Firefox's remote debugging protocol

Status: accepted, 2026-12-19 (Chris, the Firefox testing grill). Findings: `docs/research/tooling/firefox-in-playwright.md`.

Desktop Firefox is a **supported browser** beside Chrome, so the Tampermonkey test has a Firefox twin in the nightly watch. Playwright
loads no Firefox extension and cannot drive a `moz-extension://` page: a `goto` there times out, and Tampermonkey's install tab, which
it opens for a `.user.js` URL, never shows among the context's pages. So Tampermonkey goes into a fresh profile as the signed xpi
from addons.mozilla.org with two `extensions.*` prefs, and the test starts Firefox's own debugging server beside Playwright,
finds the install tab with the protocol's `listTabs` and clicks Install by evaluating in it. A script installs the way a user installs
it, from its URL, which is what the Chromium test checks.

## Considered Options

- **A Firefox policy file that force-installs the xpi** (`PLAYWRIGHT_FIREFOX_POLICIES_JSON`): installs Tampermonkey just as well, but
  reaches its pages no better; an extra environment variable for nothing.
- **Writing the script into Tampermonkey's stored data in the profile**: an undocumented, compressed format any Tampermonkey update
  may change, and it skips the install and update offer the test is for.
- **No Firefox Tampermonkey test**, the live suite only: leaves Firefox's `@run-at document-start` timing and the world a
  `GM_*`-granted script gets untested.
