# The site: hosting, pictures and slideshows

Read this before you change `site/`, retake a picture, edit a slideshow or touch how the site is hosted.

## Hosting

- **Pages**: `site/` is the static homepage and one details page per script. GitHub Pages serves one site from two
  branches (#1531, at `https://chinstrap45.github.io/sudokupad-scripts/`): prod, from `main`, at the root, and dev, from `dev`,
  under `/dev/`. `.github/workflows/pages.yml` runs on a push to either branch and by hand, checks out both and deploys what the
  site builder writes. Work lands on `dev`; `main` moves only on a promotion (`docs/agents/promotion.md`).
- **The Pages environment**: the repo's `github-pages` environment lists the branches that may deploy, and must list both `main` and
  `dev`, or a push to the missing one builds and then fails to deploy. A GitHub setting, which no check reads.
- **Only host**: GitHub Pages is the site's only host (Chris, 2026-12-02).
- **The site builder** (#1530): `node build-site.js <prod checkout> <dev checkout> <out folder>` writes the two-site folder (spec
  #1529): prod's `site/` at the root, and under `/dev/` dev's `site/`, marked noindex, each site with its own pictures, and dev's install
  links naming a dev copy of every published script. The dev homepage has a warning at the top of the overview (`DEV_WARNING` in
  `build-site.js`, Chris, 2026-12-19); the builder stops at a dev homepage with no `<main>`. A dev copy has " (dev)" on
  its `@name` and `SCRIPT_NAME` and updates from its own Pages address; `SCRIPT_ID` and `@namespace` stay, so both
  copies share saved settings (Chris, 2026-12-05). Its `@version` and version constant are `X.Y.(Z + the commits to that built file)` (#2123):
  `.github/workflows/pages.yml` fetches the full history of `dev`, and the builder refuses a shallow clone. Penpa+ Redirect's dev copy (`penpaDevCopy`) also sends links to the fork's dev site
  (`https://chinstrap45.github.io/penpa-edit/dev/`), catches links to the fork's public site, and stays off the dev site's own pages.
  The builder stops at a script lacking a line to rewrite, and refuses an out folder that holds files.
- **The changelog page** (#1763, #1994): the page changelog.html is not in `site/`: `build-site.js` writes it at the root and under `/dev/`, each
  from its own checkout's `changelog-history.json`, or saying that nothing is listed when that checkout has none. The file is a short list of
  big changes only (new scripts, new features, big changes to how something works or how fast it is), newest first: a heading, then the
  scripts under it in the side menu's order, "All SudokuPad scripts" first, `"new": true` on a script's first release. Chris approves
  every line, and only a promotion adds any (`docs/agents/promotion.md`). An entry naming no published script stops the build, and the prod
  page leaves out a `DEV_SCRIPTS` script's. The homepage, the troubleshooting page and each details page link it (changelog.html). It has the
  details pages' frame (side menu, `<h1>`, footer), with the menu its checkout's homepage has. Built from a `main` whose homepage has no side
  menu yet, it keeps the frame from before it, which that `main`'s `style.css` has rules for.
- **Install help** (#1537): `site/troubleshooting.html` holds the Chrome switch, the can-break warning, the install-page fix, where
  settings are and phones. The homepage and every details page link it and repeat none of it,
  except the homepage's one sentence that the scripts can break (#1776; `test/site.test.js`).
- **A script not in prod yet** (#1348): it is in the side menu and the homepage's `<link>` list like any other, and `DEV_SCRIPTS`
  (`script-registry.js`) lists it: the builder leaves its menu line on every page, its `<link>` and its own details page
  (`<script file stem>.html`) off the prod site and stops if a prod
  page names the script or links that page. A dev copy's `@homepageURL` names the dev site's page (#1938). The README's table does not list it (`test/site.test.js`). A script leaves the list by gaining its README row.

## The homepage and the side menu

- **The homepage** (#1939, Chris, 2026-12-24) is an overview: a headline, one board without and with five scripts on, compared by dragging a
  divider (`site/homepage.js`), and the install help. It has no entry per script; each script's page has its text, pictures and Install
  button. `docs/research/site/site-homepage-compare-screenshot.mjs` takes the two pictures.
  The pictures take the height the text leaves, so the page does not scroll in an ordinary window (#2019): keep new text there short.
- **The side menu** is on every page: the site's name, Overview, then every script with an icon. `sync-menu.js` is its one source (order and
  icons; the names come from the scripts). After editing it, run `node sync-menu.js`, which rewrites the `<!-- menu -->` block of every page
  in `site/`. Never edit inside a block; `test/site.test.js` fails until you run it.
- **The sticker fits the window** (#1953) (Chris, 2026-12-24), and `<main>` scrolls inside it, not the document: a check or a picture that scrolls
  a page scrolls `main`. `site/scroll.js`, which the menu block loads, gives `main` the scroll keys, the wheel over the menu and the stripes,
  and its old place on Back and a reload. Paper, a window up to 58rem wide and one under 30rem high keep a page that scrolls whole.
- **The Megapack** (#2010) is the menu box's heading and "Install all" button, written by `sync-menu.js`, and the homepage's
  `.megapack` section with the large Install button. They link `puzzle-megapack.user.js` by its `main` address, like every
  install link; the builder makes it the dev copy on the dev site, and prod is built from a `main` with no Megapack until a
  promotion. Its `<link rel="alternate">` is in the homepage head too.
- **A new script** gets a details page, a line in `sync-menu.js` and a `<link rel="alternate" href="…user.js">` in the homepage's `<head>`.
  The stream rig (`pageScripts` in the twitch-rules-scroller repo) installs what the dev homepage links that
  way, and stops following the site when it finds none.
- **Old addresses**: `#puzzle-history` and `#penpa-redirect` on the homepage lead to those scripts' pages (`site/homepage.js`); installed
  copies of Puzzle History and `penpa-edit`'s Settings link them.

## A change to what a script shows

The rule is `AGENTS.md`'s (Chris, 2026-11-06). The pictures it retakes are the site pictures that show the change, with their scripts
(`docs/research/<script name>/*-screenshot.mjs` or `docs/research/site/*-screenshot.mjs` that write a picture `site/` links).

- A page in `site/` names each picture by its path in the repo (`../docs/research/<script name>/<file>`), so it shows when the
  page is opened from the checkout; `test/site.test.js` fails on any other address. The site builder copies each picture a page
  names to `img/<blob hash>-<file name>` beside the built pages, prod's from `main` and dev's from `dev`, so a changed picture
  gets a new name and no cache serves old bytes. A retake needs no step of its own. `og:image` is written as an absolute address
  on the Pages host, since a chat site fetches it. An address handed out for an old picture stops serving at the next deploy.
  README pictures, if added, need their own rule: GitHub renders the README, not Pages.
- A bullet on a script's page stays only if it would make someone install the script, or tells them something that would surprise them
  once it runs (Chris, 2026-12-26, #2157). What the slideshow shows, what anyone would expect and how a thing works inside go in the README's
  script notes or the reference page. Four or five bullets are plenty.
- A small touch a user would not look for (a hover state, a fade, a snap feel, a cursor) gets no line in `site/`, on any script's
  page; only a feature a user would look up gets one (Chris, 2026-11-08). Pictures are still retaken when a change alters what
  they show.

## Slideshows

`site/slideshows.json` is the one source of every slideshow's pictures, `alt` text and captions. After editing it, run
`node sync-slides.js`: it rewrites each `<!-- slideshow:id -->` block on every page in `site/`. Never edit inside a block; `test/site.test.js` fails until you run it.
A slideshow's `width` and `height` are its slides' size in px; a slide whose picture has another size gives its own.
