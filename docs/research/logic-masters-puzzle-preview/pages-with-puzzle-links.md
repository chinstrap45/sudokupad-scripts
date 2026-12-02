# Which portal pages hold many puzzle links

Puzzle Preview looks up every puzzle link (`Raetsel/zeigen.php?id=…`) on a page: those near the screen first, then the rest
in page order. A page that holds hundreds of puzzle links means hundreds of fetches against a site that answers 503 after a
few dozen requests in a minute or two. This note records which portal pages are like that, for the script's `@exclude` list
(#1354).

## Method

Read 2026-12-01, seven requests in all, a few seconds apart, logged out: the portal start page, then the pages its menu and
the top 100 page link to that could list puzzles. Each count is the number of `zeigen.php?id=` links in the served HTML.

| Page | Puzzle links | How it lists them |
|---|---|---|
| `Raetselportal/` (start page) | 36 | the newest puzzles and the menu |
| `Statistik/top100.php` | 0 | users, not puzzles |
| `Statistik/allgemein.php` | 0 | totals |
| `Benutzer/allgemein.php?name=…` (a user's profile) | 0 | profile |
| `Benutzer/eingestellt.php?name=…` (a user's published puzzles) | 20 | `table.rp_raetselliste`, paged by 20 |
| `Benutzer/geloest.php?name=…` (a user's solved puzzles) | 20 | `table.rp_raetselliste`, paged by 20 |
| `Statistik/uebersicht.php?<search>` (a search's overview) | every result | one page, no paging (373 links in 62 KB for one search) |

Also paged by 20, from earlier notes: the observation list (`Einstellungen/listen.php`) and a search's result pages
(`Suche/erweitert.php`), both in `docs/research/logic-masters-observation-list/observation-list-page.md`.

## Verdict

The search overview, `Statistik/uebersicht.php`, is the only page found that lists puzzles without paging, and the only one to
exclude. Every other list pages at 20 puzzles, the size Puzzle Preview is built for. The overview is linked from every
search's result page ("view as an overview") and from the Statistics menu.

Not read: `Suche/spezial.php` (the special searches the start page links), `Eigene/*` (needs a login),
`Raetsel/kommentarezeigen.php` and `Raetsel/loeserzeigen.php` (already excluded with all of `Raetsel/*`).

## The image address cannot be built from the puzzle id

Could the script skip the puzzle page and ask for the image directly? Read 2026-12-01 from two puzzle pages (two requests,
logged out): no. The preview is `/Dateien/bild.php?data=<a>-<b>-<c>`:

| Puzzle | `data` |
|---|---|
| `000MLS` | `5e5770f6-38747-3030304d4c532d31` |
| `000W3K` | `af26a3e1-54813-30303057334b2d31` |

`<c>` is the hex of the puzzle id and the image number (`000MLS-1`). `<b>` looks like the file size in bytes (40 to 50 KB is the
usual picture), not checked. `<a>` is 8 hex digits that differ per puzzle and do not follow from the id (as a Unix time,
`5e5770f6` is February 2020, too early for `000MLS`). So the puzzle page fetch stays: each uncached puzzle costs two requests.
