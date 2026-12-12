# The Logic Masters observation list page

Read 2026-12-01 from the page source in Chris's logged-in Chrome (view-source, English UI), for a script that
randomizes the observation list (Beobachtungsliste). The page needs a login, so nothing here was fetched by a script.

## Address

`https://logic-masters.de/Raetselportal/Einstellungen/listen.php?list=beobachtung`. The page title is
"Einstellungen/Beobachtungsliste — Rätselportal — Logic Masters Deutschland"; the heading is "Edit Observation List".
Logic Masters Puzzle Preview's `@match` (`/Raetselportal/*`) already covers it, and it draws the preview pictures there.

## Markup

The page declares `charset=utf-8` and leaves its `<tr>`, `<td>` and `<th>` tags unclosed. One form holds one table:

```html
<form action="listen.php?list=beobachtung" method="POST">
<table class="rp_raetselliste" width="100%">
<tr><th><th><th>Description<th>solved<th>Rating
<tr><td><input type="checkbox" name="list_00032T" value="x">
<td><img src="/Raetselportal/bilder/ungeloest.png" alt="unsolved" title="unsolved"><td><a href="/Raetselportal/Raetsel/zeigen.php?id=00032T">…title…</a><br><span style="font-size:80%">by <a href="/Raetselportal/Benutzer/allgemein.php?name=…">…</a> (on 1. November 2019, 08:00)</span><td align="center">81<td align="center"><img src="/Raetselportal/bilder/level2.png" alt="2" title="leichtes Rätsel"><br><span title="schönes Rätsel">88&nbsp;%</span>
…
</table>
<div class="rp_navigation">&nbsp;
Page 1&nbsp;<a href="listen.php?start=20&amp;list=beobachtung">Page 2</a>&nbsp;<a href="listen.php?start=40&amp;list=beobachtung">Page 3</a>&nbsp;<a href="listen.php?start=60&amp;list=beobachtung">Page 4</a>&nbsp;...&nbsp;</div><input type="submit" name="delete" value="Delete selected entries">
</form>
```

- One row per puzzle: a delete checkbox named `list_<puzzle id>`, the solved-state icon (`ungeloest.png`, "unsolved"),
  the title link to `zeigen.php?id=<puzzle id>` with author and date under it, the solved count, and the difficulty icon
  (`level<n>.png`) with the rating percentage.
- The rows come in the order the puzzles were added, oldest first, as far as the first page shows.

## Paging

The list shows **20 rows a page**. Further pages are `listen.php?start=<20·k>&list=beobachtung`. The navigation lists
only a few pages and ends in `...`, so the page count is not on page 1: a script finds the last page by walking `start`
until a page has fewer than 20 rows. `listen.php` ignores `anzahl=100` (still 20 rows, tried 2026-12-01); no other page-size name was tried.

Shuffling the rows of one page reorders only those 20 puzzles. A shuffle or random pick over the whole list fetches every
page, which is one request per 20 puzzles against a site that answers 503 after a few dozen requests in a minute or two
(`AGENTS.md`, Logic Masters Puzzle Preview).

## The search and its overview: the whole list in one request

Tried 2026-12-01 in Chris's logged-in Chrome, seven requests in all.

- The extended search (`/Raetselportal/Suche/erweitert.php`) filters to the observation list with
  `suchliste=beobachtung` ("only from my Observation list"). Its "permanent link to this search" is a plain `GET`:
  `erweitert.php?sort=zufall&suchliste=beobachtung`. Other filters: `suchverhalt=nichtgeloest` ("Puzzles that I have not
  solved"; also `alle`, `vonmir`, `geloest`) and `suchliste` `alle`, `ignore`, `favorit`.
- **`sort=zufall` ("any") is not random.** Two submits gave the same order (Everything Bagel, Mictēcacihuātl, Running Wild, …).
  The other `sort` values are `neu`, `alt`, `schoen`, `nichschoen`, `leicht`, `schwer`, `oft`, `selten`, `aender`, `nichaender`.
- The search result pages 20 rows too, but says the total first ("89 entries have been found.").
- Its "view as an overview" link, `/Raetselportal/Statistik/uebersicht.php?sort=zufall&suchliste=beobachtung`, lists
  **every puzzle on the list on one page** (all 89, 19 KB), grouped by author, one link each:

  ```html
  <a class="rp_uebersicht_notsolved" href="/Raetselportal/Raetsel/zeigen.php?id=000A10" title="Wrench Heads (Chaos Construction)">000A10</a>
  ```

  The class is `rp_uebersicht_notsolved` or `rp_uebersicht_solved`; the `title` is the puzzle's name.

The overview applies the search's other filters too (2026-12-01, two requests). Unrated puzzles with more than 12 solves,
`suchbewvergl=leer&suchazvergl=gr&suchaz=12`: the search said "373 entries have been found" (first rows N/A, 14 to 18
solves), and `uebersicht.php` with the same parameters held 373 puzzle links in 62 KB, 370 `rp_uebersicht_notsolved` and 3
`rp_uebersicht_solved`. The search's own "view as an overview" link carries its parameters unchanged, so any search turns
into an overview by swapping `Suche/erweitert.php` for `Statistik/uebersicht.php`. The legend names four link classes:
`rp_uebersicht_mine` (my puzzles), `rp_uebersicht_notsolved`, `rp_uebersicht_solved` and `rp_uebersicht_bewmiss` (solved
and unrated).

A search result page's "permanent link to this search" is, read 2026-12-01 from one public search page (German UI, one request; the observation-list
search needs a login), the last element of the page, after the pager:

```html
<p class="rp_permalink"><a href="/Raetselportal/Suche/erweitert.php?suchbewvergl=leer&amp;suchazvergl=gr&amp;suchaz=12">dauerhafter Link auf diese Suche</a></p>
```

Its address carries the search's filters and not the page (`start`); a `sort` the person chose is in it only when the search had one.

The page states none of the search's criteria (one public search page, English UI, read 2026-12-12, one request): it is the heading
"Advanced Search", the number of entries, the result table, the pager and this link, with no form, and the title is the same for
every search. List Tools therefore suggests no name for a search (#1636).

So a random pick over any search is one fetch of the overview, a random choice among its links, and a jump to
`zeigen.php?id=<id>`. No page walking and no cache.

## The list actions: one puzzle, or a whole search

Read 2026-12-01 from link addresses in Chris's logged-in Chrome (copied, never followed), one search request.

- A puzzle page (`Raetsel/zeigen.php?id=<id>`) has "Stop observing", "Add to favourites" and "Ignore" links, each a `GET`:
  `/Raetselportal/Einstellungen/listen.php?list=<list>&id=<id>&aktion=<add|delete>`, with `<list>` one of `beobachtung`,
  `favoriten`, `ignoriert`. "Ignore" is `list=ignoriert&id=<id>&aktion=add`; "Stop observing" is
  `list=beobachtung&id=<id>&aktion=delete`.
- A search result page's "Batch processing" list acts on every result of the search, with the search's own parameters
  appended: `/Raetselportal/Einstellungen/listen.php?list=<list>&aktion=<massadd|massdel>&<search parameters>`. "remove from
  Observation list" for the solved observed puzzles is
  `listen.php?list=beobachtung&aktion=massdel&suchverhalt=geloest&suchliste=beobachtung`.
- `suchverhalt=geloest&suchliste=beobachtung` found 4 puzzles that day. Whether `geloest` counts "solved and unrated"
  puzzles, and whether a batch link asks for confirmation before acting, were not tried: following one changes the list.
