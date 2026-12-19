# The site: hosting, pictures and slideshows

Read this before you change `site/`, retake a picture, edit a slideshow or touch how the site is hosted.

## Hosting

- **Pages**: `site/` is the static homepage and one details page per script that has one. GitHub Pages serves one site from two
  branches (#1531, at `https://chinstrap45.github.io/sudokupad-scripts/`): prod, from `main`, at the root, and dev, from `dev`,
  under `/dev/`. `.github/workflows/pages.yml` runs on a push to either branch and by hand, checks out both and deploys what the
  site builder writes. Work lands on `dev`; `main` moves only on a promotion (`docs/agents/promotion.md`).
- **The Pages environment**: the repo's `github-pages` environment lists the branches that may deploy, and must list both `main` and
  `dev`, or a push to the missing one builds and then fails to deploy. A GitHub setting, which no check reads.
- **Only host**: GitHub Pages is the site's only host (Chris, 2026-12-02).
- **The site builder** (#1530): `node build-site.js <prod checkout> <dev checkout> <out folder>` writes the two-site folder (spec
  #1529): prod's `site/` at the root, and under `/dev/` dev's `site/`, marked noindex, its pictures from `dev` and its install
  links naming a dev copy of every published script. The dev homepage has one sentence under its title (`DEV_NOTE` in
  `build-site.js`); the builder stops at a dev homepage with no title. A dev copy has " (dev)" on
  its `@name` and `SCRIPT_NAME` and updates from its own Pages address; `SCRIPT_ID`, `@namespace` and `@version` stay, so both
  copies share saved settings (Chris, 2026-12-05). The builder stops at a script lacking a line to rewrite, and refuses an out
  folder that holds files.
- **The changelog page** (#1763): the page changelog.html is not in `site/`: `build-site.js` writes it at the root and under `/dev/`, each from
  its own checkout's git history (prod from `main`, `/dev/` from `dev`; the Pages workflow checks both out with `fetch-depth: 0`), one entry
  per `Changelog:` line of a commit message (the GLOSSARY's changelog line), newest first under the commit's UTC date. The prod page
  leaves out a `DEV_SCRIPTS` script's lines. the address with `#<script file stem>` opens it filtered; the homepage and each details
  page link it (changelog.html).
- **The changelog history** (#1764): `changelog-history.json` at the root holds the changes made before the changelog line existed,
  2026-11-02 to its `cutoff`, as `{ date, script, text }` entries (the script named as a changelog line names it), oldest first,
  drafted from the commits and approved by Chris. The builder lists them with the git lines and reads git lines only from commits
  not in the cutoff's history, so a change is listed once; it stops at an entry naming no published script, and at a cutoff that is
  not a commit of the checkout. A history entry naming a `DEV_SCRIPTS` script is on `/dev/` only, as a git line is.
- **Install help** (#1537): `site/troubleshooting.html` holds the Chrome switch, the can-break warning, the install-page fix, where
  settings are and phones. The homepage intro, every card and every details page link it and repeat none of it
  (`test/site.test.js`).
- **A script not in prod yet** (#1348): its entry sits on `site/index.html` like any other, and `DEV_SCRIPTS`
  (`script-registry.js`) lists it: the builder leaves that entry off the prod site and stops if another prod page names the
  script. The README's table does not list it (`test/site.test.js`). A script leaves the list by gaining its README row.

## A change to what a script shows

The rule is `AGENTS.md`'s (Chris, 2026-11-06). The pictures it retakes are the site pictures that show the change, with their scripts
(`docs/research/<script name>/*-screenshot.mjs` or `docs/research/site/*-screenshot.mjs` that write a picture `site/` links).

- After retaking a picture, run `node tag-pictures.js`: it rewrites every picture's address in `site/` to
  `raw.githubusercontent.com/.../main/pictures/<tag>/<file>`, `<tag>` being the file's blob hash, and writes the copy at
  `pictures/<tag>/<file>` (the old copy goes). `test/site.test.js` fails until you do. README pictures, if added, follow the same
  rule. Why a path and not `?v=<tag>`: raw.githubusercontent.com ignores the query when it caches, serving the old bytes under the
  new address for up to 5 minutes after a push (#1183), and Discord kept the old link-preview card. A path nobody has asked for
  yet has no cached copy. Two costs follow. raw caches a 404 too, so open the new `dev` addresses in a real browser only after the
  merge lands, never from the PR's branch, and the `main` ones only after the promotion. And a retake deletes the old
  `pictures/<old tag>/` copy, so an address already handed out (a cached page, a posted preview card) stops serving once it is
  fetched again. Pinning to a commit sha was weighed and dropped: the tag is written before the commit exists, and the squash
  merge's own sha is not known until after it. Never edit `pictures/`: it is generated, and git stores each picture once.
- A small touch a user would not look for (a hover state, a fade, a snap feel, a cursor) gets no line in `site/`, on any script's
  page; only a feature a user would look up gets one (Chris, 2026-11-08). Pictures are still retaken when a change alters what
  they show.

## Slideshows

`site/slideshows.json` is the one source of every slideshow's pictures, `alt` text and captions. After editing it, or retaking a
slide picture, run `node sync-slides.js`: it rewrites each `<!-- slideshow:id -->` block on every page in `site/`, picture tags
included. Never edit inside a block; `test/site.test.js` fails until you run it.

A card's first picture on the homepage is the script's result at full frame (#1516): 960 x 600, the 16:10 of the slide frame. A
slideshow names it as its `lead`, which only the homepage shows, before the steps; a card with one picture has it in
`site/index.html`. The scripts that take them are `docs/research/<script name>/<script name>-lead-screenshot.mjs`,
`docs/research/dark-page/dark-page-split-screenshot.mjs`, `docs/research/ui-tweaks/ui-tweaks-screenshot.mjs`,
`docs/research/auto-rules-resizer/auto-rules-resizer-screenshot.mjs` and, for Adjustable Grid Labels, its slides' own
`docs/research/adjustable-grid-labels/adjustable-grid-labels-screenshot.mjs`, with `docs/research/site/lead-picture.mjs` shared.
