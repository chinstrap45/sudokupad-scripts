# Test review: Logic Masters List Tools and Logic Masters Puzzle Preview

Part of the review in #2014, done on 2026-12-29 at `cf9c2489`. A second reader checked the deletion list and kept one row (§ The second reader). The deletions are approved (Chris, 2026-12-29; #2320). The text and line numbers below are of `cf9c2489`.

## Result

- 163 bugs were planted, each alone: 67 in Puzzle Preview and 96 in List Tools. 135 are caught: 48 are red first in a unit test and 87 in a live test. 26 were caught by nothing, two of which turned a test red only by chance. 2 have no effect a player can see.
- 20 more were planted as proof for the deletions. One of them, Q6, was caught by nothing either.
- Each of those 27 now has a test (§ The misses).
- Of 17 tests and rows proposed for deletion, 16 are deleted: 9 live tests, 5 rows of parameterized live tests and 2 unit tests (§ What was deleted).
- They took 95.2 of the 276.6 seconds of the two live files in one clean run in headless Chromium, 93.9 of them in Puzzle Preview.
- One real bug was found (§ A bug in the script), filed as #2317.
- List Tools' time limit was too low for a slow machine (§ The time limits, #2309).

## A bug in the script

**Puzzle Preview shows no picture in a Firefox that blocks all cookies.** Every row says "Failed – retry", and a press says it again. `indexedDB.open` throws there at once, where Chromium fires the error event that the script answers. No test here covers it: the fix and its test are #2317's.

## How it was done

The list of bugs was written before any test was opened. Each bug was planted in `src/`, the script was built, and the edit was confirmed in the built file. Every page and answer was made up and served by the tests' own routes, so nothing asked logic-masters.de.

Ids: P is a bug in Puzzle Preview, L in List Tools, and R and Q are breaks made as proof for a deletion, in List Tools and Puzzle Preview.

With the new tests in and the 16 deletions made, every bug and break with a test in the last column of the tables below was planted once more, in Chromium, and that test alone was run: 180 of 181 are red. L12 is red with its whole unit file run: the list it keeps in memory shows only in the tests after the first.

## The misses

"live" is the script's own file in `live/`, "unit" its file in `test/`.

| Id | The test that now catches it |
|---|---|
| P35, P36, P37 | live: a link added on its own gets its picture, a row with two links has one box, and two rows of one puzzle ask once |
| P42 | live: a picture that never answers shows Failed – retry, not No preview, and a click then shows the picture |
| P54 | live: a saved picture shown again counts as used now, so the trim keeps it |
| P55 | live: with a store that cannot be opened the pictures still show |
| P58 | live: with a store that takes no write the pictures still show |
| P59 | live: with a store that gives no read the pictures still show |
| P61 | live: rows with a square picture are as tall at first paint as once it loads, downloaded or cached |
| P69, Q6 | live: a 500 shows Failed – retry, not No preview, and a click then shows the picture |
| L4 | live: after a pick exactly one entry has aria-current="true" |
| L13, L27, L48 | live: "Random from this search" beside the permanent link opens a random from the search and saves nothing |
| L14 | live: a list that cannot be saved says so and is not in the menu |
| L26 | live: Next on a puzzle the script opened passes over what this tab was offered, until every one has been offered |
| L49 | live: a request that never answers ends as a failure on its button |
| L63 | live: a text selection dragged out of the Manage dialog leaves it open |
| L67 | live: the Random button follows a list renamed in another tab |
| L71 | live: a menu opened again shows the lists as they are now |
| L72 | live: a menu closed and opened during a pick from it keeps the entry at work, so no second pick starts |
| L73 | live: opening the menu puts the list name back on a Random button that shows a status |
| L76 | unit: moving swaps a list with its neighbour, the observation list included, and stops at the ends |
| L82 | live: the Add row refuses a link that is not an extended search, and adds one that is |
| L93 | unit: the default is the observation list until one is picked, and again once the picked one is removed, even if it is added back |
| L95 | live: a puzzle offered from one list is still offered from another |

## What was deleted

A number is the line at `cf9c2489`. Seconds are the test's own in one clean run in Chromium.

In `live/logic-masters-list-tools/logic-masters-list-tools.live.mjs`:

| Line | Name | Seconds | What covers it | Proof |
|---|---|---|---|---|
| 132, row | Unobserve all solveds is its own button, on `erweitert.php?suchliste=beobachtung` | 0.2 | the row with more parameters, and the tests that open that address to press the button | R7, R10, M3 |
| 135, row | Unobserve all solveds is its own button, on `listen.php?list=beobachtung` | 0.2 | the row with `start=20` | L44, R7 |
| 170, row | Escape closes the menu | 0.1 | the row on a page that stops the key | L51, L85 |
| 171, row | a click elsewhere closes the menu | 0.2 | the row on a page that stops the click | L52, R11 |
| 172, row | a click on the empty strip beside the button closes the menu | 0.1 | "a click on Unobserve all solveds closes the open menu" | R8 |
| 200 | with nothing unsolved the entry says so and the page stays | 0.2 | "after a pick exactly one entry has aria-current", whose search now holds an own puzzle too | R14, L88, M7c |
| 217 | one click on the main button opens a random from the default list | 0.1 | three of the new tests, which press it before any list was picked | R1, M8c |
| 265 | a menu first opened while a pick is loading has its lists | 0.2 | "a pick from the main button does not freeze the menu" | R2, M9 |
| 302 | there is no "Random from this search" off a search page | 0.1 | "a corner button on a portal page", which now counts it | R3, M10 |

In `live/logic-masters-puzzle-preview/logic-masters-puzzle-preview.live.mjs`:

| Line | Name | Seconds | What covers it | Proof |
|---|---|---|---|---|
| 246 | the portal menu's zeigen.php links get no box and are not fetched | 16.3 | "rows with a ... picture" for the box, and "a puzzle link that holds only a picture", which now counts the requests | P32, P33, N2 |
| 269 | each preview picture's alt text names its link's puzzle | 16.5 | "rows with a ... picture", made longer | P29 |
| 286 | a puzzle page that never answers ends as Failed – retry, and the queue goes on | 17.8 | "a timeout shows Failed – retry", made longer: the label's color and the empty alt text; "links on or near the screen go first" for the queue | P28, P62, Q2, N4 |
| 296 | a second load in the same profile fetches no puzzle page and no image | 18.8 | the two "a preview shows only once its ... is saved" tests, and "rows with a ... picture", which now looks for a request to another host; the 503 test for a long list | P1, P2, N5, N6, N9 |
| 330 | every link has a box at once, and every puzzle is fetched with no scroll | 24.5 | "links on or near the screen go first", which now counts the boxes at once | Q1, Q4, N10b |

In `test/logic-masters-list-tools.test.js`, under 5 ms each:

| Line | Name | What covers it | Proof |
|---|---|---|---|
| 22 | the random picks among the notsolved links only | live: "a random opens the unsolved puzzle of the search" | L1, L96, R5, M11 |
| 26 | Unobserve all solveds takes the solved and the solved-and-unrated links | live: "Unobserve all solveds asks first" | L38, L39, R4 |

The two tests that a preview shows only once it is saved use 3 links in place of 40. P60, Q3, P1 and P2 are red with 3. The tests of a long queue keep 40, since N4, N5 and N6 need it.

## The second reader

They planted bugs of their own (M and N) against every entry. 11 entries went as proposed, 5 once a check was moved to another test, and one stayed.

- **Kept:** the ordinary search in "there is no Unobserve all solveds button" (List Tools). With M1 planted, the button on every ordinary search, that row alone is red.
- **Moved first**, each red now with its bug planted:

| Bug | What the player sees | Red now |
|---|---|---|
| M7c | With nothing unsolved, a pick opens an own puzzle | after a pick exactly one entry has aria-current="true" |
| M10 | "Random from this search" is on every page | a corner button on a portal page opens a menu with the observation list from the start |
| N2 | The four menu links are asked for, with no box | a puzzle link that holds only a picture gets no box, no request and no style on its parent |
| N9 | A request goes to another host | rows with a ... picture are as tall at first paint as once it loads |
| N10b | Rows far down the page get their box late | links on or near the screen go first, then the rest in page order |

- **Covered only by the new tests:** 217 (M8c), 269 (P29) and 286 (P28, P62, Q2). The deletions alone would have let these through.
- **Left uncovered, contrived:** M2, the Unobserve button needs `start=` in the list page's address; M6, a click on the corner element itself does not close the menu; N7, pictures from row 20 on show before they are saved.

## The time limits, #2309

List Tools hit its 120 s limit in Firefox on GitHub (run 52463160362). The machine was slow, not stuck: every finished test had passed, none took over 7 s, and the same tests took 47 s in the second run. The limit covers the whole `describe`, and reaching it cancels every test left.

The suite's limit is 360 s now, and each test has 60 s of its own. That is over Playwright's 30 s, so a wait that runs out still names what it waited for. With a promise that never settles in "off a search page \"+ Add this search\" is disabled", that test alone fails, "test timed out after 60000ms", and the other 79 pass.

## The bugs planted

"Red now" is a test that fails with the new tests in and the deletions made.

| Id | What the player sees | Caught | First red test, before | Red now |
|---|---|---|---|---|
| P1 | Pictures are not saved: a second visit downloads them all again | caught | live: a preview shows only once its picture is saved, so closing the tab at that moment loses no entry | live: rows with a square picture are as tall at first paint as once it loads, downloaded or cached |
| P2 | Picture addresses are not saved: a second visit asks for every puzzle page again | caught | live: a preview shows only once its picture is saved, so closing the tab at that moment loses no entry | live: a preview shows only once its picture is saved, so closing the tab at that moment loses no entry |
| P4 | A press on a retry label does nothing | caught | live: a dropped connection shows Failed – retry, not No preview, and a click then shows the picture | live: a picture that never answers shows Failed – retry, not No preview, and a click then shows the picture |
| P5 | A retry gives the old failure back without asking | caught | live: a dropped connection shows Failed – retry, not No preview, and a click then shows the picture | live: a picture that never answers shows Failed – retry, not No preview, and a click then shows the picture |
| P6 | A pressed retry waits behind every row still loading | caught | live: a click during the pause is asked next, ahead of the links still waiting | live: a click during the pause is asked next, ahead of the links still waiting |
| P7 | After three busy answers a retry press is refused without asking | caught | live: after the run stopped, a click fetches that row alone, and a Busy answer leaves it to be clicked again | live: after the run stopped, a click fetches that row alone, and a Busy answer leaves it to be clicked again |
| P8 | Pictures on the search overview (hundreds of requests) | caught | unit: the preview does not run on the statistics overview, with or without a query string | unit: the preview does not run on the statistics overview, with or without a query string |
| P9 | Pictures on the comments on your own puzzles page | caught | unit: the preview does not run on the comments-on-my-puzzles page, with or without a query string | unit: the preview does not run on the comments-on-my-puzzles page, with or without a query string |
| P10 | Pictures on a puzzle page itself | caught | unit: the preview does not run on a puzzle page | unit: the preview does not run on a puzzle page |
| P11 | In the Megapack the preview runs on the search overview | caught | unit: a part runs on its own sites: the SudokuPad ones on SudokuPad, the Logic Masters ones and Puzzle H... | unit: a part runs on its own sites: the SudokuPad ones on SudokuPad, the Logic Masters ones and Puzzle H... |
| P12 | Rows on screen wait for every row above them | caught | live: links scrolled to while the first ones wait go before the ones above them, at the same pace | live: links scrolled to while the first ones wait go before the ones above them, at the same pace |
| P13 | Rows you scroll to wait: nearness is read once, when the page opens (#2045) | caught | live: links scrolled to while the first ones wait go before the ones above them, at the same pace | live: links scrolled to while the first ones wait go before the ones above them, at the same pace |
| P14 | Many requests at once: the site answers busy | caught | live: a Loading, a Waiting and a Busy label each sit centred in a dashed placeholder the size of the box... | live: a Loading, a Waiting and a Busy label each sit centred in a dashed placeholder the size of the box... |
| P15 | No gap between requests: the site answers busy | caught | unit: the queue asks one at a time, lowest rank first, with a 200 ms gap before each and after the last | unit: the queue asks one at a time, lowest rank first, with a 200 ms gap before each and after the last |
| P16 | After a busy answer the script asks again at once | caught | unit: a 429 fails its own lookup and pauses 30 s, and the next lookup is still made | unit: a 429 fails its own lookup and pauses 30 s, and the next lookup is still made |
| P17 | A busy site is asked for every row, never stopping after three | caught | unit: three busy answers in a row stop the queue, and what is still waiting is never asked | unit: three busy answers in a row stop the queue, and what is still waiting is never asked |
| P18 | One busy answer stops every other row (#1097) | caught | unit: a 429 fails its own lookup and pauses 30 s, and the next lookup is still made | unit: a 429 fails its own lookup and pauses 30 s, and the next lookup is still made |
| P19 | Three busy answers far apart stop the page | caught | unit: an answer that is not busy starts the busy count again | unit: an answer that is not busy starts the busy count again |
| P20 | A 429 answer is not treated as busy: no pause, "Failed" | caught | unit: a 429 fails its own lookup and pauses 30 s, and the next lookup is still made | unit: a 429 fails its own lookup and pauses 30 s, and the next lookup is still made |
| P21 | A busy site reads "Failed" | caught | live: a box with no picture to show stays at its reserved size: no picture on the page, No preview, Busy... | live: a box with no picture to show stays at its reserved size: no picture on the page, No preview, Busy... |
| P22 | A dropped connection, timeout or server error reads "No preview" with no retry (#2045) | caught | live: a box with no picture to show stays at its reserved size: no picture on the page, No preview, Busy... | live: a box with no picture to show stays at its reserved size: no picture on the page, No preview, Busy... |
| P23 | During the busy pause the waiting rows still say Loading... (#1543) | caught | unit: the queue says it is paused for the length of a busy pause, and not for the gap | unit: the queue says it is paused for the length of a busy pause, and not for the gap |
| P24 | After the busy pause the rows go on saying Waiting | caught | unit: the queue says it is paused for the length of a busy pause, and not for the gap | unit: the queue says it is paused for the length of a busy pause, and not for the gap |
| P25 | Rows grow and the list jumps as pictures load (#1417, #1543) | caught | live: a box with no picture to show stays at its reserved size: no picture on the page, No preview, Busy... | live: rows with a wide picture are as tall at first paint as once it loads, downloaded or cached |
| P26 | A row whose puzzle has no picture shrinks and the list moves up (#1417) | caught | live: a box with no picture to show stays at its reserved size: no picture on the page, No preview, Busy... | live: a box with no picture to show stays at its reserved size: no picture on the page, No preview, Busy... |
| P27 | A tall picture spills over the rows below | caught | live: rows with a tall picture are as tall at first paint as once it loads, downloaded or cached | live: rows with a tall picture are as tall at first paint as once it loads, downloaded or cached |
| P28 | "Loading..." stays beside the picture | caught | live: a puzzle page that never answers ends as Failed – retry, and the queue goes on | live: rows with a square picture are as tall at first paint as once it loads, downloaded or cached |
| P29 | The picture has no alt text (#1387) | caught | live: each preview picture's alt text names its link's puzzle | live: rows with a square picture are as tall at first paint as once it loads, downloaded or cached |
| P31 | The front page archway, a link with only a picture, gets a preview (#2270) | caught | live: a puzzle link that holds only a picture gets no box, no request and no style on its parent, and on... | live: a puzzle link that holds only a picture gets no box, no request and no style on its parent, and on... |
| P32 | The menu entry "Rätsel anzeigen" gets a box | caught | live: a box with no picture to show stays at its reserved size: no picture on the page, No preview, Busy... | live: rows with a square picture are as tall at first paint as once it loads, downloaded or cached |
| P33 | Links to a puzzle's comments and solvers get boxes | caught | live: a box with no picture to show stays at its reserved size: no picture on the page, No preview, Busy... | live: rows with a square picture are as tall at first paint as once it loads, downloaded or cached |
| P34 | Rows another script adds later get no picture | caught | live: a link added after the run stopped asks for nothing and says "Busy – retry" | live: a link added on its own gets its picture, a row with two links has one box, and two rows of one pu... |
| P35 | A bare link added later gets no picture | **nothing** |  | live: a link added on its own gets its picture, a row with two links has one box, and two rows of one pu... |
| P36 | A row with two links to a puzzle gets two boxes | **nothing** |  | live: a link added on its own gets its picture, a row with two links has one box, and two rows of one pu... |
| P37 | Two rows of one puzzle ask the site twice | **nothing** |  | live: a link added on its own gets its picture, a row with two links has one box, and two rows of one pu... |
| P38 | A picture that will not open stays at Loading... | caught | live: a cached picture that no longer opens leaves its box at the reserved size, saying No preview | live: a cached picture that no longer opens leaves its box at the reserved size, saying No preview |
| P39 | An address with &amp; in it is asked wrongly, so no picture | nothing: no effect |  |  |
| P40 | A puzzle with no picture says Failed – retry | caught | live: a box with no picture to show stays at its reserved size: no picture on the page, No preview, Busy... | live: a box with no picture to show stays at its reserved size: no picture on the page, No preview, Busy... |
| P41 | A puzzle page that never answers holds up every row after it | caught | live: a box with no picture to show stays at its reserved size: no picture on the page, No preview, Busy... | live: a box with no picture to show stays at its reserved size: no picture on the page, No preview, Busy... |
| P42 | A picture that never answers holds up every row after it | **nothing** |  | live: a picture that never answers shows Failed – retry, not No preview, and a click then shows the picture |
| P43 | A puzzle known to have no picture is asked for on every visit | caught | unit: a page with no image is not looked at again within a day, and is after one | unit: a page with no image is not looked at again within a day, and is after one |
| P44 | A puzzle that gets its picture later never shows it | caught | unit: a page with no image is not looked at again within a day, and is after one | unit: a page with no image is not looked at again within a day, and is after one |
| P45 | A changed picture is never seen: the old address is kept for good | caught | unit: a saved image address over a week old is looked up again and saved with the time of the lookup | unit: a saved image address over a week old is looked up again and saved with the time of the lookup |
| P46 | Saved pictures are asked for again each day, not each week | caught | unit: a saved image address under a week old is used with no lookup | unit: a saved image address under a week old is used with no lookup |
| P47 | A saved picture turns into Busy when its recheck fails | caught | unit: a lookup that throws falls back to the saved address, and saves nothing | unit: a lookup that throws falls back to the saved address, and saves nothing |
| P48 | A saved "no picture" whose recheck is busy says No preview, no retry (#1948) | caught | unit: a lookup that throws over a saved miss passes the error on, so a Busy answer can offer its retry | unit: a lookup that throws over a saved miss passes the error on, so a Busy answer can offer its retry |
| P49 | A server error is saved as "no picture" for a day | caught | live: a 500 shows Failed – retry, not No preview, and a click then shows the picture | live: a 500 shows Failed – retry, not No preview, and a click then shows the picture |
| P50 | An error page is saved as the picture: No preview for good | caught | live: a 500 on the picture shows Failed – retry, not No preview, and a click then shows the picture | live: a 500 on the picture shows Failed – retry, not No preview, and a click then shows the picture |
| P51 | With the store full, the pictures seen last are dropped | caught | unit: over the limit, the least recently used images are to drop | unit: over the limit, the least recently used images are to drop |
| P52 | The trim five seconds after opening drops every saved picture | caught | unit: under the limit, or at it, no image is to drop | unit: under the limit, or at it, no image is to drop |
| P53 | Saved pictures are never trimmed: the browser storage fills up | caught | live: stored pictures over 600 are trimmed after a page load, the least recently used first | live: stored pictures over 600 are trimmed after a page load, the least recently used first |
| P54 | A picture you see often is dropped as if it were old | **nothing** |  | live: a saved picture shown again counts as used now, so the trim keeps it |
| P55 | In a private window (storage blocked) every row stays at Loading... | **nothing** |  | live: with a store that cannot be opened the pictures still show |
| P56 | After the browser clears the site's storage rows fail until a reload: close event ignored (#1858) | nothing: no effect |  |  |
| P57 | After the connection is closed with no event, rows fail (#1858) | caught | unit: a connection closed with no event is dropped, and the read that finds it opens a new one and succeeds | unit: a connection closed with no event is dropped, and the read that finds it opens a new one and succeeds |
| P58 | With storage full a row stays at Loading...: a failed write never ends | **nothing** |  | live: with a store that takes no write the pictures still show |
| P59 | A failed read of the store leaves a row at Loading... | **nothing** |  | live: with a store that gives no read the pictures still show |
| P60 | A tab closed right after a picture shows loses the saved picture | caught | live: a second load in the same profile fetches no puzzle page and no image | live: a preview shows only once its picture is saved, so closing the tab at that moment loses no entry |
| P61 | The picture floats out of its row over the next one | **nothing** |  | live: rows with a square picture are as tall at first paint as once it loads, downloaded or cached |
| P62 | The label is too faint to read (#1387) | caught | live: a puzzle page that never answers ends as Failed – retry, and the queue goes on | live: a 500 shows Failed – retry, not No preview, and a click then shows the picture |
| P63 | A waiting row shows an empty box | caught | live: during the pause after a Busy answer the rows not yet loaded say they are waiting, one added then too | live: during the pause after a Busy answer the rows not yet loaded say they are waiting, one added then too |
| P64 | After three busy answers the other rows stay at Loading... for good | caught | unit: three busy answers in a row stop the queue, and what is still waiting is never asked | unit: three busy answers in a row stop the queue, and what is still waiting is never asked |
| P65 | A retry pressed during the pause is dropped at the third busy answer | caught | unit: a clicked lookup still waiting when the queue stops is asked all the same | unit: a clicked lookup still waiting when the queue stops is asked all the same |
| P66 | Rows load from the bottom of the page up | caught | live: a Loading, a Waiting and a Busy label each sit centred in a dashed placeholder the size of the box... | live: a Loading, a Waiting and a Busy label each sit centred in a dashed placeholder the size of the box... |
| P67 | The script does not run on the portal front page | caught | unit: the preview still runs on the rest of the portal, the rest of Statistik included | unit: the preview still runs on the rest of the portal, the rest of Statistik included |
| P68 | After one timeout or dropped connection the queue stands still | caught | live: a dropped connection shows Failed – retry, not No preview, and a click then shows the picture | live: a picture that never answers shows Failed – retry, not No preview, and a click then shows the picture |
| P69 | A row pressed for a retry goes on showing the old button while it loads | **nothing**, red by chance | live: after the run stopped, a click fetches that row alone, and a Busy answer leaves it to be clicked again | live: a 500 shows Failed – retry, not No preview, and a click then shows the picture |
| L1 | Random opens solved puzzles too | caught | live: a random opens the unsolved puzzle of the search, and never a solved, unrated or own one (random 0) | live: a random opens the unsolved puzzle of the search, and never a solved, unrated or own one (random 0) |
| L2 | The Random button always uses the observation list, not your default | caught | live: picking a list in the menu opens a random from it and makes it the default, which survives a reload | live: picking a list in the menu opens a random from it and makes it the default, which survives a reload |
| L3 | A list you pick does not become the default | caught | live: picking a list in the menu opens a random from it and makes it the default, which survives a reload | live: after a pick exactly one entry has aria-current="true" |
| L4 | After a pick the Random button still names the old list | **nothing** |  | live: after a pick exactly one entry has aria-current="true" |
| L5 | A search added in the menu is not in the menu until a reload | caught | live: after a pick exactly one entry has aria-current="true" | live: after a pick exactly one entry has aria-current="true" |
| L6 | Adding a search wipes the lists saved before | caught | unit: the lists are the observation list alone at first, then each added one, its name trimmed | unit: the lists are the observation list alone at first, then each added one, its name trimmed |
| L7 | Renaming one list wipes the others | caught | unit: renaming changes the name only, the observation list's too, and refuses a blank or used one | unit: renaming changes the name only, the observation list's too, and refuses a blank or used one |
| L8 | Renaming a list changes a different one | caught | unit: renaming changes the name only, the observation list's too, and refuses a blank or used one | unit: renaming changes the name only, the observation list's too, and refuses a blank or used one |
| L9 | Move up moves a list down | caught | unit: moving swaps a list with its neighbour, the observation list included, and stops at the ends | unit: moving swaps a list with its neighbour, the observation list included, and stops at the ends |
| L10 | Remove takes a different list | caught | unit: removing takes a list off, and never the observation list | unit: removing takes a list off, and never the observation list |
| L11 | A removed list that was the default comes back as the default when the search is added again | caught | unit: the default is the observation list until one is picked, and again once the picked one is removed,... | unit: the default is the observation list until one is picked, and again once the picked one is removed,... |
| L12 | A change in this tab wipes a list another tab added | caught | unit: randoms saved by the version before keep working, after the observation list | unit: randoms saved by the version before keep working, after the observation list |
| L13 | Random from this search also makes that search the default | **nothing** |  | live: "Random from this search" beside the permanent link opens a random from the search and saves nothing |
| L14 | A list that could not be saved (storage full) reads as saved | **nothing** |  | live: a list that cannot be saved says so and is not in the menu |
| L15 | A default that could not be saved says nothing | caught | live: a list that cannot be made the default says so, opens nothing and is not marked | live: a list that cannot be made the default says so, opens nothing and is not marked |
| L16 | Unreadable saved lists read as none, and the next Add wipes them | caught | unit: a saved list that cannot be read throws and is not taken for an empty one | unit: a saved list that cannot be read throws and is not taken for an empty one |
| L17 | With unreadable lists Manage lists opens anyway | caught | live: saved lists that cannot be read are reported and not written over | live: saved lists that cannot be read are reported and not written over |
| L18 | With unreadable lists the menu does not say so | caught | live: saved lists that cannot be read are reported and not written over | live: saved lists that cannot be read are reported and not written over |
| L19 | With unreadable lists + Add this search breaks the menu | caught | live: saved lists that cannot be read are reported and not written over | live: saved lists that cannot be read are reported and not written over |
| L20 | The same search is saved twice when its sort differs | caught | unit: a search is the same search whatever its sort order, page, language or parameter order | unit: a search is the same search whatever its sort order, page, language or parameter order |
| L21 | Every search reads as saved already | caught | unit: the lists are the observation list alone at first, then each added one, its name trimmed | unit: the lists are the observation list alone at first, then each added one, its name trimmed |
| L22 | A link that is not a search is accepted, and Random fails later | caught | unit: adding refuses a blank name, a name in use, a search already saved and a link that is not an exten... | unit: adding refuses a blank name, a name in use, a search already saved and a link that is not an exten... |
| L23 | A list with no name is accepted | caught | unit: adding refuses a blank name, a name in use, a search already saved and a link that is not an exten... | unit: adding refuses a blank name, a name in use, a search already saved and a link that is not an exten... |
| L24 | Two lists can have the same name | caught | unit: adding refuses a blank name, a name in use, a search already saved and a link that is not an exten... | unit: adding refuses a blank name, a name in use, a search already saved and a link that is not an exten... |
| L25 | Next can open the puzzle you are on | caught | live: Next on a puzzle the script opened passes over what this tab was offered, until every one has been... | live: "Random from this search" beside the permanent link opens a random from the search and saves nothing |
| L26 | Random and Next repeat puzzles before the round is over | **nothing**, red by chance | live: Next and Ignore are still on a puzzle the script opened, when the page is loaded again after Back | live: Next on a puzzle the script opened passes over what this tab was offered, until every one has been... |
| L27 | Next picks from the default list, not from the list the puzzle came from | **nothing** |  | live: "Random from this search" beside the permanent link opens a random from the search and saves nothing |
| L28 | Next and Ignore are gone after Back (#2046) | caught | live: Next and Ignore are still on a puzzle the script opened, when the page is loaded again after Back | live: Next and Ignore are still on a puzzle the script opened, when the page is loaded again after Back |
| L29 | Next and Ignore on a puzzle Random did not open | caught | unit: openedPuzzle reads what the script stored for this puzzle, and null for a value that is not JSON | unit: openedPuzzle reads what the script stored for this puzzle, and null for a value that is not JSON |
| L30 | Next with one puzzle left says nothing (#2046) | caught | live: Next with the open puzzle the only one left stays and says so | live: "Random from this search" beside the permanent link opens a random from the search and saves nothing |
| L31 | Ignore takes the puzzle off a list in place of adding it to Ignore | caught | unit: the three list links are the ones read from the site | unit: the three list links are the ones read from the site |
| L32 | Ignore can offer the ignored puzzle again | caught | live: Ignore on the only unsolved puzzle leaves nothing to open, and the puzzle stays | live: Ignore on the only unsolved puzzle leaves nothing to open, and the puzzle stays |
| L33 | Ignore that failed goes on as if done (a busy site) | caught | unit: a request answered with an error status fails with it | unit: a request answered with an error status fails with it |
| L34 | When the next pick fails after Ignore, it reads as if Ignore had failed | caught | live: an Ignore that worked, followed by an overview that fails, says the pick failed and not the Ignore | live: an Ignore that worked, followed by an overview that fails, says the pick failed and not the Ignore |
| L35 | Logged out: Ignore and Unobserve say done, Random picks from the whole portal (#1860) | caught | unit: a request answered with the login box's password field is a failure, whatever the case or quoting... | unit: a request answered with the login box's password field is a failure, whatever the case or quoting... |
| L36 | Sent to another page: reads as nothing unsolved | caught | live: an overview the site redirects to its login page is a failure, not an empty search | live: an overview the site redirects to its login page is a failure, not an empty search |
| L37 | Unobserve all does not ask first | caught | live: Unobserve all solveds asks first, then removes each solved and solved-and-unrated puzzle and nothi... | live: Unobserve all solveds asks first, then removes each solved and solved-and-unrated puzzle and nothi... |
| L38 | Unobserve all takes unsolved puzzles off too | caught | live: Unobserve all solveds asks first, then removes each solved and solved-and-unrated puzzle and nothi... | live: Unobserve all solveds asks first, then removes each solved and solved-and-unrated puzzle and nothi... |
| L39 | Unobserve all leaves the solved puzzles you have not rated | caught | live: Unobserve all solveds asks first, then removes each solved and solved-and-unrated puzzle and nothi... | live: Unobserve all solveds asks first, then removes each solved and solved-and-unrated puzzle and nothi... |
| L40 | Unobserve all sends its requests in a burst | broke a guard line of the test file: see L40b |  |  |
| L41 | Unobserve all goes on after a failure and says all were removed | caught | live: Unobserve all solveds stops at the first answer that is not OK and says how many it removed | live: Unobserve all solveds stops at the first answer that is not OK and says how many it removed |
| L42 | Unobserve all shows no progress | caught | live: a search added during Unobserve all solveds is in the menu at once, and the run goes on | live: a search added during Unobserve all solveds is in the menu at once, and the run goes on |
| L43 | Unobserve all is on every page (#1632) | caught | live: a corner button on a portal page opens a menu with the observation list from the start | live: a corner button on a portal page opens a menu with the observation list from the start |
| L44 | No Unobserve all on the list's own page | caught | live: Unobserve all solveds is its own button beside Random, outside the menu, on /Raetselportal/Einstel... | live: Unobserve all solveds is its own button beside Random, outside the menu, on /Raetselportal/Einstel... |
| L45 | No Unobserve all on the list's overview | caught | live: Unobserve all solveds is its own button beside Random, outside the menu, on /Raetselportal/Statist... | live: Unobserve all solveds is its own button beside Random, outside the menu, on /Raetselportal/Statist... |
| L46 | Unobserve all adds the puzzles back in place of removing them | caught | unit: the three list links are the ones read from the site | unit: the three list links are the ones read from the site |
| L47 | A second press starts a second run | caught | live: a menu opened during Unobserve all solveds has its entries, and the run keeps its status and start... | live: a menu opened during Unobserve all solveds has its entries, and the run keeps its status and start... |
| L48 | After a failure the button stays gray | **nothing** |  | live: "Random from this search" beside the permanent link opens a random from the search and saves nothing |
| L49 | A request that never answers leaves the button waiting for good | **nothing** |  | live: a request that never answers ends as a failure on its button |
| L50 | The menu does not close (#1386) | caught | live: a second click closes the menu | live: a second click closes the menu |
| L51 | Escape does not close the menu | caught | live: Escape closes the menu | live: Escape, on a page that stops the key, closes the menu |
| L52 | A click elsewhere does not close the menu | caught | live: a click elsewhere closes the menu | live: a click elsewhere, on a page that stops the click, closes the menu |
| L53 | Opened from the keyboard, the menu does not take the focus (#1716) | caught | live: Enter on the Lists button focuses the first item, and ArrowDown, ArrowUp and Tab move between items | live: Enter on the Lists button focuses the first item, and ArrowDown, ArrowUp and Tab move between items |
| L54 | Arrow keys do not move in the menu | caught | live: Enter on the Lists button focuses the first item, and ArrowDown, ArrowUp and Tab move between items | live: Enter on the Lists button focuses the first item, and ArrowDown, ArrowUp and Tab move between items |
| L55 | Enter held on the arrow button opens a random puzzle (#2231) | caught | live: Enter held on the Lists button opens no puzzle and leaves the default list alone | live: Enter held on the Lists button opens no puzzle and leaves the default list alone |
| L56 | A second Enter after adding a search opens a random puzzle (#2231) | caught | live: picking a list in the menu opens a random from it and makes it the default, which survives a reload | live: picking a list in the menu opens a random from it and makes it the default, which survives a reload |
| L57 | Enter held on Done reopens or picks (#2231) | caught | live: Enter held in the Manage dialog adds a list once, from a field or from Add, and moves a row once | live: Enter held in the Manage dialog adds a list once, from a field or from Add, and moves a row once |
| L58 | A refused rename disappears unseen as the dialog closes (#1859) | caught | live: a rename the site refuses keeps the Manage dialog open on its error at the first Done, and the nex... | live: a rename the site refuses keeps the Manage dialog open on its error at the first Done, and the nex... |
| L59 | A name still being typed is lost on Escape | caught | live: Escape closes the Manage dialog, keeping a name still being typed | live: Escape closes the Manage dialog, keeping a name still being typed |
| L60 | Escape saves nothing and closing leaves the focus nowhere | caught | live: Enter held on Done opens no puzzle and leaves the default list alone | live: Enter held on Done opens no puzzle and leaves the default list alone |
| L61 | After Enter on an arrow in Manage lists the focus is lost (#2046) | caught | live: the keyboard keeps its place: in the menu after adding a search, and on the arrow after a move | live: the keyboard keeps its place: in the menu after adding a search, and on the arrow after a move |
| L62 | In Manage lists the link box is not filled with the search you are on | caught | live: on a search page the Add row holds this search | live: on a search page the Add row holds this search |
| L63 | A text selection dragged out of the dialog closes it | **nothing** |  | live: a text selection dragged out of the Manage dialog leaves it open |
| L64 | A click beside the dialog does not close it | caught | live: a click on the backdrop closes the Manage dialog, keeping a name still being typed | live: a click on the backdrop closes the Manage dialog, keeping a name still being typed |
| L65 | After a failed Add, Done does not close the dialog | caught | live: a refusal shown before Done is pressed does not hold the dialog: Done closes it | live: a refusal shown before Done is pressed does not hold the dialog: Done closes it |
| L66 | The Random button names the old list after a change in another tab (#2046) | caught | live: the Random button follows a default list changed in another tab | live: the Random button follows a default list changed in another tab |
| L67 | The Random button keeps the old name after another tab renames the list | **nothing** |  | live: the Random button follows a list renamed in another tab |
| L68 | A screen reader hears no current list after a pick (#2179) | caught | live: after a pick exactly one entry has aria-current="true" | live: after a pick exactly one entry has aria-current="true" |
| L69 | A refused name stays in the box | caught | live: the Manage dialog renames, reorders and removes, keeps the observation list, and follows the default | live: the Manage dialog renames, reorders and removes, keeps the observation list, and follows the default |
| L70 | After a rename, the row's arrows and Remove say it is no longer saved | caught | live: the Manage dialog renames, reorders and removes, keeps the observation list, and follows the default | live: the Manage dialog renames, reorders and removes, keeps the observation list, and follows the default |
| L71 | The menu does not show lists added since it was first opened | **nothing** |  | live: a menu opened again shows the lists as they are now |
| L72 | Opening the menu during a pick loses its status and allows a second one | **nothing** |  | live: a menu closed and opened during a pick from it keeps the entry at work, so no second pick starts |
| L73 | An old status stays on the Random button when the menu opens | **nothing** |  | live: opening the menu puts the list name back on a Random button that shows a status |
| L74 | Random ignores the search's filters and picks from the whole portal | caught | unit: a search's overview is the same search on the overview page, every parameter kept | unit: a search's overview is the same search on the overview page, every parameter kept |
| L75 | The observation list can be removed in Manage lists | caught | unit: removing takes a list off, and never the observation list | unit: removing takes a list off, and never the observation list |
| L76 | With the default gone, Random uses the first list, not the observation list | **nothing** |  | unit: moving swaps a list with its neighbour, the observation list included, and stops at the ends |
| L77 | Broken saved data of the tab takes every control off the search page | caught | unit: openedPuzzle reads what the script stored for this puzzle, and null for a value that is not JSON | unit: openedPuzzle reads what the script stored for this puzzle, and null for a value that is not JSON |
| L78 | The observation list is last in the menu, not first | caught | unit: randoms saved by the version before keep working, after the observation list | unit: randoms saved by the version before keep working, after the observation list |
| L79 | After a full round Next offers the puzzle you are on | caught | unit: once every puzzle was offered the round starts over, without the puzzle just left first | unit: once every puzzle was offered the round starts over, without the puzzle just left first |
| L80 | A list added in Manage lists is not shown there | caught | live: the Add row refuses a link that is not an extended search, and adds one that is | live: the Add row refuses a link that is not an extended search, and adds one that is |
| L81 | Enter in the Add row of Manage lists does nothing | caught | live: Enter held in the Manage dialog adds a list once, from a field or from Add, and moves a row once | live: Enter held in the Manage dialog adds a list once, from a field or from Add, and moves a row once |
| L82 | An error in Manage lists stays after the next change works | **nothing** |  | live: the Add row refuses a link that is not an extended search, and adds one that is |
| L83 | After two presses of Escape Manage lists never opens again | caught | live: a dialog the browser closes itself is gone, and Manage opens again | live: a dialog the browser closes itself is gone, and Manage opens again |
| L84 | A rename in Manage lists leaves the old name on the Random button | caught | live: the Manage dialog renames, reorders and removes, keeps the observation list, and follows the default | live: the Manage dialog renames, reorders and removes, keeps the observation list, and follows the default |
| L85 | Escape does not close the menu when the page handles the key itself | caught | live: Escape, on a page that stops the key, closes the menu | live: Escape, on a page that stops the key, closes the menu |
| L86 | After Escape in the menu the keyboard is back at the top of the page | caught | live: Escape on a menu holding the focus closes it and gives the focus back to the Lists button | live: Escape on a menu holding the focus closes it and gives the focus back to the Lists button |
| L87 | A press on an arrow right after typing a name is lost | caught | live: the Manage dialog renames, reorders and removes, keeps the observation list, and follows the default | live: the Manage dialog renames, reorders and removes, keeps the observation list, and follows the default |
| L88 | An empty overview says nothing | caught | live: with nothing unsolved the entry says so and the page stays | live: after a pick exactly one entry has aria-current="true" |
| L89 | A search page has no Random from this search | caught | live: "Random from this search" beside the permanent link opens a random from the search and saves nothing | live: "Random from this search" beside the permanent link opens a random from the search and saves nothing |
| L90 | On a page with no search, + Add this search has no hint | caught | live: off a search page "+ Add this search" is disabled and says why | live: off a search page "+ Add this search" is disabled and says why |
| L91 | The search you are on does not read as saved | caught | live: "+ Add this search" takes a name in an empty field, and then the search reads as saved | live: "+ Add this search" takes a name in an empty field, and then the search reads as saved |
| L92 | Cancel in the question still removes the puzzles | caught | live: Unobserve all solveds asks first, then removes each solved and solved-and-unrated puzzle and nothi... | live: Unobserve all solveds asks first, then removes each solved and solved-and-unrated puzzle and nothi... |
| L93 | A remove that fails halfway: the default is reset though the list stays | **nothing** |  | unit: the default is the observation list until one is picked, and again once the picked one is removed,... |
| L94 | The script does not run on puzzle pages: no Next there | caught | unit: the header joins what the parts need: their @match lines, ... | unit: the header joins what the parts need: their @match lines, ... |
| L95 | Rounds of different lists are mixed: a puzzle seen in one list is skipped in another | **nothing** |  | live: a puzzle offered from one list is still offered from another |
| L40b | Unobserve all sends its requests in a burst | caught | live: Unobserve all solveds asks first, then removes each solved and solved-and-unrated puzzle and nothi... | live: Unobserve all solveds asks first, then removes each solved and solved-and-unrated puzzle and nothi... |
| L96 | A pick can open one of your own puzzles | caught | live: a random opens the unsolved puzzle of the search, and never a solved, unrated or own one (random 0... | live: a random opens the unsolved puzzle of the search, and never a solved, unrated or own one (random 0... |

- P39 (an address with `&amp;` in it) and P56 (the close event ignored) change nothing a player can see.

## Breaks used as proof

| Id | What the player sees | Caught | First red test, before | Red now |
|---|---|---|---|---|
| R1 | A press on the Random button does nothing | caught | live: one click on the main button opens a random from the default list, the observation list at first | live: picking a list in the menu opens a random from it and makes it the default, which survives a reload |
| R2 | Any button at work freezes the menu | caught | live: a menu first opened while a pick is loading has its lists | live: a menu opened during Unobserve all solveds has its entries, and the run keeps its status and start... |
| R3 | A page with no search breaks the script | caught | live: a corner button on a portal page opens a menu with the observation list from the start | live: a corner button on a portal page opens a menu with the observation list from the start |
| R4 | Only the first kind of puzzle is read | caught | unit: Unobserve all solveds takes the solved and the solved-and-unrated links, and not own or unsolved ones | live: Unobserve all solveds asks first, then removes each solved and solved-and-unrated puzzle and nothi... |
| R5 | Every kind of puzzle is read | caught | unit: the random picks among the notsolved links only: not solved, solved and unrated, or own puzzles | live: a random opens the unsolved puzzle of the search, and never a solved, unrated or own one (random 0) |
| R6 | Unobserve all is on every search with a list filter | caught | live: there is no Unobserve all solveds button on /Raetselportal/Suche/erweitert.php?suchliste=favorit | live: there is no Unobserve all solveds button on /Raetselportal/Suche/erweitert.php?suchliste=favorit |
| R7 | Unobserve all is only on the bare address of the list | caught | live: Unobserve all solveds is its own button beside Random, outside the menu, on /Raetselportal/Suche/e... | live: Unobserve all solveds is its own button beside Random, outside the menu, on /Raetselportal/Suche/e... |
| R8 | A click in the corner beside a button leaves the menu open | caught | live: a click on the empty strip beside the button closes the menu | live: a click on Unobserve all solveds closes the open menu |
| R9 | Unobserve all is on any page whose address says observation list | caught | live: there is no Unobserve all solveds button on /Raetselportal/Raetsel/zeigen.php?id=ZZ&suchliste=beob... | live: there is no Unobserve all solveds button on /Raetselportal/Raetsel/zeigen.php?id=ZZ&suchliste=beob... |
| R10 | Unobserve all is missing on the search filtered to the list | caught | live: Unobserve all solveds is its own button beside Random, outside the menu, on /Raetselportal/Suche/e... | live: Unobserve all solveds is its own button beside Random, outside the menu, on /Raetselportal/Suche/e... |
| R11 | A click elsewhere is missed when the page stops it | caught | live: a click elsewhere, on a page that stops the click, closes the menu | live: a click elsewhere, on a page that stops the click, closes the menu |
| R12 | A second press on the arrow button does not close the menu | caught | live: a second click closes the menu | live: a second click closes the menu |
| R13 | The arrow keys scroll the page | caught | live: the arrows pass over a disabled item and are kept from scrolling the page | live: the arrows pass over a disabled item and are kept from scrolling the page |
| R14 | The menu shows an empty box when nothing is unsolved | caught | live: with nothing unsolved the entry says so and the page stays | live: after a pick exactly one entry has aria-current="true" |
| Q1 | Rows far down the page never get a picture | planted for a deletion only |  | live: links scrolled to while the first ones wait go before the ones above them, at the same pace |
| Q2 | A row names its picture before it has one | planted for a deletion only |  | live: a 500 shows Failed – retry, not No preview, and a click then shows the picture |
| Q3 | A tab closed right after a picture shows loses the saved address | planted for a deletion only |  | live: a preview shows only once its page entry is saved, so closing the tab at that moment loses no entry |
| Q4 | The boxes come late, so the list jumps | planted for a deletion only |  | live: rows with a square picture are as tall at first paint as once it loads, downloaded or cached |
| Q5 | After the browser clears the store, rows fail until a reload: both guards gone (#1858) | planted for a deletion only |  | unit: after the connection closes, the next read and write open it again and succeed |
| Q6 | The Failed label is too faint to read | **nothing** |  | live: a 500 shows Failed – retry, not No preview, and a click then shows the picture |

## Not checked

- The bugs above were planted in Chromium only. Both files pass whole in Firefox too.
- The second reader's M2, M3, M6, M9, M11, N4, N5, N6 and N7 were not planted again with the change as it landed: their results are the second reader's own.
- logic-masters.de itself, and the Tampermonkey test.
