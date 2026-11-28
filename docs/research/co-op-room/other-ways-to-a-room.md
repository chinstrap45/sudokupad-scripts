# Co-op room: every way in besides a Tampermonkey script, and what each costs

Ticket #1175, for the co-op room map (#1159). Date 2026-11-28. Question (Chris): is a Tampermonkey userscript that every member
installs the only way for two or more people to share digits, centre and corner marks, colors and pen lines on one grid of any
sudokupad.app link, with live cursors? For each other route: does it carry all four entry kinds, can someone join with nothing
installed, what must be hosted, and what does it need from SudokuPad's author, Sven Neumann. Facts only; no form is picked here.

Builds on three earlier notes, on their own branches: `transports-for-co-op.md` (#1162, branch `research/1162-transports`: no
CSP, no `X-Frame-Options`, transport costs), `sudokupad-streaming-tools.md` (#1161, `research/1161-streaming-tools`: CloneView,
a first pass over Project 9x9) and `sudokupad-actions-for-co-op.md` (#1160, `research/1160-sudokupad-actions`: how `Puzzle.act`
applies an action). Those are not repeated here.

How each claim is known:

- **read**: SudokuPad 0.616.0's source, from the recording `~/.cache/sudokupad-scripts/live/sudokupad.har` (recorded
  2026-11-09), named by file and function.
- **run**: seen with `docs/research/co-op-room/other-ways-probe.mjs` (2026-11-28), which serves SudokuPad from that recording
  in headless Chromium through the live harness, with no userscript and nothing sent off the machine. Parts A, B and C below.
- **web**: the page named, read on 2026-11-28 unless another date is given.
- **curl**: one GET to sudokupad.app on 2026-11-28. Five were made in all (listed under § Not verified).

## Verdict (facts, no pick)

| Route | All four entry kinds in and out? | Join with no install? | Must be hosted | Needs from Sven |
| --- | --- | --- | --- | --- |
| 1. Tampermonkey userscript (baseline) | yes (`app.act` with act strings, #1160/#1161) | no: Tampermonkey + script | a relay | nothing |
| 2. SudokuPad user plugin, added once by a pasted line or a bookmarklet click | yes: runs in the page like a userscript (run) | no extension, but a one-time console paste or bookmarklet click per browser | a relay; optionally the plugin's code | nothing today; the plugin API is undocumented ("TODO") and could change |
| 3. Bookmarklet on every page load | yes (page context, no CSP) | no extension, but one click on every page load | a relay; optionally the script | nothing |
| 4. Hosted page framing sudokupad.app (Project 9x9 `postMessage` API) | **out** yes (every act string); **in** digits only, and marks or colors only when the receiver's own tool already matches; pen lines and cursors never (run) | yes | the page and a relay | an API that applies any act string and reports the pointer, or a tool-change message |
| 5. Hosted page loading SudokuPad's scripts by `<script src>` | yes (the page owns the window) | yes | the page (SudokuPad's HTML), `/assets/sudokupad.config.json`, `/assets/twemoji/twemoji.min.js`, a puzzle proxy for short ids, a relay | permission: the code is his and not licensed for reuse |
| 6. Reverse proxy serving sudokupad.app with a co-op script injected | yes | yes | the proxy (all of SudokuPad's traffic) and a relay | the same permission as 5 |
| 7. A hosted page with its own grid renderer | only what the renderer draws; every SudokuPad constraint and tool rebuilt | yes | the page, a puzzle proxy, a relay | nothing to run; puzzles belong to their setters |
| 8. Sven builds it into SudokuPad (CloneView grown two-way) | yes | yes | his server | the feature itself |
| 9. A browser extension of its own (not Tampermonkey) | yes | no: one extension instead of two installs | a relay; a store listing | nothing |

- **Nothing in SudokuPad loads a plugin or code from a link, a settings file or a puzzle.** The only way a plugin gets in is
  code already running on sudokupad.app calling `Framework.features.userplugins.addPlugin` or writing the
  `svencodes_userplugins` localStorage key (**read**, below).
- **Once added, a plugin runs on every later page load of sudokupad.app in that browser**, on every puzzle path, and sees every
  action (**run**). So route 2 turns a one-time paste into a lasting install with no extension.
- **The frame API can watch everything but write only digits.** `setdigit` presses a digit in the frame's current tool; no
  message changes the tool, applies an act string or draws a pen line (**read**, **run**).
- **SudokuPad boots on another origin from its own script files** (**run**), but its static files and puzzle API answer with a
  fixed `access-control-allow-origin` (`http://localhost:9012`, `https://localhost`), so a page elsewhere cannot `fetch` them
  (**curl**); and Sven said publicly that running his code elsewhere is "technically violating copyright" (**web**).

## 1. SudokuPad user plugins

### What a plugin is (read, `feature-userplugins.js`)

- `FeatureUserPlugins.create()` runs on every page: the HTML loads `feature-userplugins.js` with `defer` like every other feature.
  `handleInit` calls `loadPlugins`. No setting gates it; `featureEnabled` is set to `false` and never read.
- `loadPlugins` reads `Framework.getData('userplugins')`, which is localStorage key `svencodes_userplugins` (`framework.js`:
  `F.LocalDataPrefix = 'svencodes'`, `F.makeDataKey`), and calls `addPlugin(name, src)` for each `{name, src}` in `plugins`.
- `UserPlugin(name, src)` runs `new Function('createUserProps', \`return (${src})\`)()`: `src` is a JavaScript object literal,
  evaluated in the page. Its properties become the plugin's; every function named `handleInit…` is awaited, and a `styles` string
  is attached as a stylesheet.
- `addPlugin(name, src, {skipInit, overwrite})` adds, inits and saves (`savePlugins` writes `{plugins}` back with `setData`).
  `removePlugin(name)` removes and saves. There is no UI for either: no settings item, no menu entry, no dialog.
- Two sample plugins ship as strings, `C.DemoPlugin` (adds an Experimental button) and `C.SaveSettingsPlugin` (settings export
  and import), loaded only by `testPlugins`, whose call in `handleInit` is commented out.

### Every way a plugin could be added, checked

| Way in | Adds a plugin? | How known |
| --- | --- | --- |
| Settings dialog | no: no item names plugins; the probe page's text had no "plugin" (**run**, B) | read `app-settings.js`; run |
| URL `?setting-<name>=…` | no: `Framework.getQuerySettings` turns each into a boolean (`['true','t','1','']`), temporary (`tempSettings`) | read `framework.js` |
| URL `?opensetting=<name>` | no: runs an existing settings button's handler (`Timer.runOpensetting`, `script.js`) | read |
| Settings file import (`feature-settingssave.js`, Import/Export group) | no: each key goes through `Framework.setSetting` into the settings object (key `svencodes_settings`); `initSettings` drops unknown keys (`trimUnknownSettings`) on the next load, and plugins live under another key | read |
| Puzzle data (rules, metadata) | no: rules pass `sanitizeHTML` (`script.js` metadata parsing, `utilities.js`); no code path evaluates puzzle text. The HTML-in-rules report (`SudokuPad/sudokupad-web-issues#10`, closed) is a vulnerability report, not a feature | read; web (https://github.com/SudokuPad/sudokupad-web-issues/issues/10, opened 2022-04-12) |
| Replay file, `replay/…` short id, puzzle pack | no: they load act strings or puzzles (`feature-replaysave.js` `loadPayload`, `feature-puzzlepack.js`) | read |
| Any `loadScript` call | no: only fixed URLs (stats.js in `feature-debug.js`, gtag, showdown, emoji and markup dependencies) | read |
| `execOnStartUp` data key | no: calls an existing `window[target][function]` from localStorage, written only by `App.runUndoTest` | read `script.js` |
| A line pasted into DevTools, or a bookmarklet click, calling `Framework.features.userplugins.addPlugin(name, src)` | **yes** | run, B |
| Any code on sudokupad.app writing `svencodes_userplugins` | **yes** (the same key) | read |

### What the probe saw (run, part B)

- One `addPlugin('coopprobe', src)` call stored `{"plugins":[{"name":"coopprobe","src":"{\nhandleInit: …` under
  `svencodes_userplugins`.
- After a reload of the puzzle, and again on a different path (`/sudoku/<same id>`), the plugin's `handleInit` ran once per load
  and its `puzzle.on('act')` listener saw every act, e.g. `["sl:r1c1","co:4","ds"]`.
- At `handleInit` time `puzzle.cells.length` was 0: the plugin starts before the puzzle loads, so co-op code would wait for
  `loaded`.
- With `?layout=project9x9-8` the plugin did not run: `FeatureProject9x9.handleEarlyInit` sets `Framework.LocalDataPrefix` to the
  layout name, so the data key becomes `project9x9-8_userplugins` (**read** and **run**).

### What else bounds it

- Storage is per origin: a plugin added on sudokupad.app is not on `app.crackingthecryptic.com` or `beta.sudokupad.app`, and
  clearing site data removes it (localStorage semantics; not probed).
- Sven's own page "SudokuPad Plugins" (https://hackmd.io/@svencodes/SudokuPad-Plugins, no date shown) has "Plugin API … (TODO:
  specs for plugin API)" and lists two third-party plugins, both written as Tampermonkey userscripts. So the API is undocumented.
- Getting the paste in: Chrome DevTools blocks a first paste in a fresh profile until the person types `allow pasting`
  ("What are self-XSS attacks?", https://developer.chrome.com/blog/self-xss; Edge documents the same,
  https://learn.microsoft.com/en-us/microsoft-edge/devtools/console/console-javascript).
- A plugin's `src` may itself `loadScript` a script from a host the room runs, so later versions need no new paste; the
  plugin then runs whatever that host serves.

## 2. Project 9x9, read in full

`feature-project9x9.js`, `handleInit` → `loadLayout(?layout)` then `initMessaging` on every page. `handleMessage` ignores only
messages from the page's own origin. The full message list (**read**):

| `action` | Does | Writes to the grid? |
| --- | --- | --- |
| `init` | posts `{type:'result', data}` back; takes no options | no |
| `loadpuzzle` (`shortid`) | `resolvePuzzleData` then `app.loadCTCPuzzle`: a puzzle only, no replay or progress | no |
| `restartpuzzle` | `app.restartPuzzle()` | clears |
| `createthumbnail` (`options`) | merges `options` into `Framework.features.screenshot.options`, returns an image blob | no |
| `setdigit` (`rcv`) | `Puzzle.parseRCVal` (regex `^r([0-9]+)c([0-9]+)(?:\s*[:=]\s*(.+?))?$`, 0-based row and column), selects that cell, `app.doPressDigit(v)`, restores the selection | yes, below |
| `puzzlestatus` | returns `completed`, `errorsVisible`, `paused`, `replay` | no |
| `pause`, `unpause`, `showpausedialog`, `closedialog` | timer and dialogs | no |
| `listen`, `unlisten` (`target: 'app' \| 'puzzle'`, `name`) | forwards each event as `{type:'event', name, args}`, `args` = first argument only | no |

- `App.doPressDigit(digit)` (`script.js`): if the current tool's `handleToolButton` takes the press, stop; else
  `act({type: Puzzle.ToolToAction[this.tool], arg: digit})`, where `ToolToAction` maps normal, corner, centre, colour, pen to
  `value`, `pencilmarks`, `candidates`, `colour`, `pen`. The pen tool's `handleToolButton` sets the pen color and returns true
  (`tool-pen.js`), so in pen mode no pen line is drawn.
- **run** (part A; parent page on `http://coop.test` framing the recorded puzzle; the tool switched inside the frame, standing in
  for the person there): `setdigit` `r0c2:3` gave

  | Frame's tool | Cell after | Acts relayed to the parent by `listen puzzle act` |
  | --- | --- | --- |
  | normal | `3` | `ds`, `sl:r1c3`, `vl:3`, `ds` |
  | corner | `//3` | `ds`, `sl:r1c3`, `pm:3`, `ds` |
  | centre | `/3` | `ds`, `sl:r1c3`, `cd:3`, `ds` |
  | colour | `///3` | `ds`, `sl:r1c3`, `co:3`, `ds` |
  | pen (after `toolpen` on) | unchanged | `ds`, `sl:r1c3`, `ds` |

  So `setdigit` follows the frame's tool; the parent cannot choose it. It also toggles (`vl:3` on a 3 clears it, #1160), and its
  select and deselect land on the frame's replay and undo stack.
- What `listen` can carry: `puzzle` `act` gives every act string, which is enough to mirror all four entry kinds outward. No event
  carries the pointer: `app` triggers `dragmove` and `dragend` with no arguments, and no event fires on hover (`script.js`
  `trigger` calls: `act`, `start`, `stop`, `unpause`, `restarted`, `resize`, `reset`, `replaystep`, `replaydone`,
  `progresssaved`, `progressloaded`, `loaded`, `dragmove`, `dragend`, `dialogsolved`, `dialognoerrors`). A parent page also gets no
  mouse events while the pointer is over the iframe (browser behavior, not probed).
- Sven's own demo of this API: "SudokuPap: Project 9x9 UI Demo" (https://sudokupad.app/demo/project9x9.html, linked from
  https://sudokupad.app/demo/, **curl**) frames `https://beta.sudokupad.app/e7v77vleuz?custompad=1` beside a puzzle list. No public
  documentation of the API was found.
- So a framing page can show the grid, mirror out every entry, and push in digits; it cannot push in marks, colors or pen lines
  unless SudokuPad adds a message for it.

## 3. URL parameters and link features that run code or load state (read)

Every `URLSearchParams` and `location.search` read in 0.616.0: `setting-*` (booleans, temporary), `opensetting`, `layout`
(Project 9x9), `puzzleid`, `forcead`, `testcam`, `debugrendering`, `puzzlefont`, `digitfont`, `setting-puzzleevents`, the
Streaming Tools keys (`guestkey`, `hostkey`, `hostname`, `hostcolor`, only on `sudokucon/` ids, #1161) and the replay file's
`setPuzzleLocation`. None evaluates code or loads a plugin. State arrives only as a whole puzzle (`scl`, `fpuz`, `scf`, short id,
`pack…`) or a replay (file drop, `replay/…` short id, CloneView `sync`). `feature-sudokupadpro.js` only adds a "More from Clover"
Patreon link. CloneView's hash messages (`runInitMsgs`) need Streaming Tools on and a `sudokucon/` id.

## 4. A hosted page that runs SudokuPad itself

### Script tags from sudokupad.app (run, part C)

- The probe served the recorded puzzle page's HTML on `http://coop.test/<puzzle path>` with every `src="/` and `href="/`
  pointed at `https://sudokupad.app/`. SudokuPad booted, Start Puzzle worked, and a centre mark entered (`/2`). Classic
  `<script src>` needs no CORS, so the fixed `access-control-allow-origin` does not stop it.
- It then asked the other origin for `/assets/twemoji/twemoji.min.js` and `/assets/sudokupad.config.json` (twice), because those
  are fetched by relative URL (`framework.js` `getSudokuPadConfig`, `feature-emoji.js`). Both 404s threw (`SyntaxError … json`,
  an uncaught `Event` in `FeatureEmoji.attachElem`). A host would serve copies of them.
- Puzzle short ids load from `/api/puzzle/<id>` on the page's own origin (`puzzleloader.js` `apiPuzzleUrlLocal`), then
  `https://sudokupad.svencodes.com/ctclegacy/<id>`, then Firebase Storage. A cross-origin `fetch` of sudokupad.app cannot read
  the answer: **curl** `GET /api/puzzle/z3tci1hjon` with `Origin: https://example.org` answered 200 with
  `access-control-allow-origin: https://localhost`, and `/assets/sudokupad.config.json` with `http://localhost:9012`. The recording
  shows the same fixed `http://localhost:9012` on every sudokupad.app file. So short ids need a server-side proxy; inline `scl`
  and `fpuz` links need none. The legacy proxy's and Firebase's CORS were not checked.
- Progress and settings would sit in the host's localStorage, not the person's sudokupad.app storage.
- The page also carries Sven's HTML (the app's DOM is in the page, not built by script), his analytics tags and his support links.

### A reverse proxy (for example a Cloudflare Worker)

Not probed. Every sudokupad.app request (the recording holds 74 for one puzzle page: the page, scripts, styles, images; then puzzles, `/admin/createlink`, the solve counter
at `https://api.sudokupad.com/counter/…`) would pass through it, and it would serve Sven's page under another domain with a script
added. Same-origin fetches then work, so the CORS point above falls away. Cost is the proxy's traffic (#1162's tables cover the
relay, not this).

### What Sven has said about reuse (web)

- ShopTalk Show episode 619, "Svencodes" (https://shoptalkshow.com/619/, 2024-06-10), Sven: "it's a commercial product, so I
  don't officially open-source it … people can literally save it and have the local version running if they want to. I would say,
  'Hey, it's still my code and you're technically violating copyright.' It's more like I don't want somebody else to just take it
  and make an app out of it". Also: "if they come to me and they want to white label my app to use it on their site, I think they
  should do that."
- Steam, "Sven's SudokuPad EULA" (https://store.steampowered.com/eula/1706870_eula_0): "The game, all code and related assets
  belong to Sven Neumann. This license grants you the right to play the game. That's it." (the Steam app).
- The puzzle page's `<meta name="copyright" content="Sven Neumann, sven@svencodes.com">` (**read**). No terms page for the web
  app was found (#1162 looked too); "Privacy Policy of Sven's SudokuPad by Cracking the Cryptic"
  (https://svencodes.com/sudokupad/sudokupad-privacy-policy.html) is a privacy policy only.
- Puzzles belong to their setters: Sven in the same episode, "If I want to show 1,000 puzzles, they're not my puzzles … I don't
  have any rights to them." That bears on route 7 and on any proxy that caches puzzles.

## 5. A bookmarklet or a pasted console line instead of an installed script

- sudokupad.app sends no CSP (#1162), so a `javascript:` bookmarklet or a console line runs in the page, and may add a
  `<script src>` from any host. Nothing extra is needed from Sven.
- Cost each join: a bookmarklet acts on the current page only, so every page load (opening a new link, reload) needs another
  click. SudokuPad changes puzzles inside the page in some cases (`history.pushState` in `feature-replaysave.js`
  `setPuzzleLocation`), which keeps the script, but a fresh link is a fresh page.
- Getting it in: browsers strip `javascript:` from a URL pasted into the address bar, so bookmarklets are handed out as links to
  drag to the bookmarks bar ("A Complete Guide to Bookmarklets", Declan Chidlow, CSS-Tricks, 2026-02-25,
  https://css-tricks.com/a-complete-guide-to-bookmarklets/; Mozilla bug 1725626 for Firefox for Android,
  https://bugzilla.mozilla.org/show_bug.cgi?id=1725626). The console route meets the `allow pasting` gate above.
- One bookmarklet click that calls `addPlugin` (route 2) turns the per-load cost into a one-time cost.

## 6. Anything that already exists

Searches made, and what they covered:

- Web (Exa), "multiplayer co-op solve SudokuPad puzzle together real time shared grid": ten results, all standalone co-op sudoku
  sites with their own generated puzzles (for example "Coop Sudoku", https://sudoku.logge.top/; "Sudoku Together",
  https://sudoku2gether.com/en; Foony, https://foony.com/games/sudoku-online; Pipo "Sudoku Squad", https://pipo.game/sudoku-squad).
  None takes a SudokuPad link. Read from the search highlights only.
- Web, "github sudokupad multiplayer collaborative solving userscript or browser extension": SudokuPad userscript collections
  (thatcomputerguy0101/SudokuPad_Extensions, yusitnikov/sudokupad-sven-magic, mj6robinson/SudokuPad-Extra-Tools), a SudokuPad LLM
  helper extension (ElodinLaarz/sudoku-agent-chrome-extension) and standalone co-op games (k-artik-k/sudoku-together on
  Cloudflare Durable Objects; mkbabb/csp-solver). None shares a SudokuPad grid. Highlights and READMEs as returned.
- Web, "SudokuPad user plugins": Sven's hackmd page above; nothing else on adding plugins.
- GitHub, `gh search issues` for multiplayer, co-op, coop, collaborative and together in `SudokuPad/sudokupad-web-issues` and
  multiplayer in `SudokuPad/sudokupad2-planning`: no hits. The titles of all 55 web-issues issues (`gh issue list --state all`)
  were scanned by eye: none on multiplayer, embedding or plugins. `sudokupad2-planning`'s README only links a wiki (not read).
- Sven's own live multiplayer: CloneView (#1161) and his ShopTalk description of it. Nothing public says it will open to
  ordinary links.
- Not searched: the Cracking the Cryptic Discord and Patreon (not public), Reddit, YouTube comments, the Chrome Web Store.

## Not verified

- Whether a pasted plugin survives SudokuPad updates; the API is undocumented and nothing promises it.
- Pointer events over a cross-origin iframe, third-party storage partitioning of a framed sudokupad.app, and Project 9x9 in
  Firefox or Safari: only Chromium was run.
- The reverse proxy (route 6) was not built or run; the CORS of `sudokupad.svencodes.com/ctclegacy` and Firebase Storage were not
  checked; `sudokupad.config.json`'s contents were not read for anything origin-bound.
- Whether `sanitizeHTML` stops every script in rules: not tested, and a gap there would be a vulnerability to report, not a route.
- Requests to sudokupad.app (limit 5, all single GETs on 2026-11-28): `/api/puzzle/probe-nonexistent-id` (404, no CORS headers),
  `/assets/sudokupad.config.json`, `/api/puzzle/z3tci1hjon`, `/demo/`, `/demo/project9x9.html`. The Exa fetch of `/demo/` went
  through Exa's servers.
