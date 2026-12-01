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

## The site's own random order

The extended search (`/Raetselportal/Suche/erweitert.php`, a `POST` form) already does a random pick over the list, untried:

- `sort=zufall` ("any") orders the results at random; the other `sort` values are `neu`, `alt`, `schoen`, `nichschoen`,
  `leicht`, `schwer`, `oft`, `selten`, `aender`, `nichaender`.
- `suchliste=beobachtung` ("only from my Observation list") limits the results to the observation list; the other values are
  `alle`, `ignore` and `favorit`.
- `suchverhalt=nichtgeloest` ("Puzzles that I have not solved") drops solved ones; also `alle`, `vonmir`, `geloest`.

The form has no page-size field. Whether the search's random order holds across its result pages, and whether it answers a
`GET`, was not tried.
