# Puzzle History

> [!WARNING]
> **This script can break at any time, and there are no guarantees.** It relies on SudokuPad's internals, which aren't a public API, so any SudokuPad update can break it without notice. See [Troubleshooting](https://chinstrap45.github.io/sudokupad-scripts/troubleshooting.html).

The full reference. For a quick look, see the [details page](https://chinstrap45.github.io/sudokupad-scripts/puzzle-history.html). What every script shares is in [What every script shares](shared.md).

## The backup copy and restoring

- It copies each puzzle's saved progress and Text Anywhere's notes and note colors into Tampermonkey's storage when a puzzle page loads, when the page is hidden, every 60 seconds, and when you open its list, which has your last move in it: SudokuPad is made to save a move it has not saved yet (when the browser has no room for that save, a line in the list says so). A newer save replaces the copy; an older one does not.
- When you delete, undo, clear or restart away a puzzle's last note, the notes leave the copy too, so the dialog counts none and Restore brings none back; Redo still does. After a restart they leave it at your next move: until then the dialog offers the whole board from before the restart, notes included. Notes the browser lost stay in the copy. The script goes by Text Anywhere's record of note changes and keeps the notes when that record cannot tell, as for notes made before Text Anywhere kept one and then restarted away.
- A puzzle that opens with no saved progress but has a copy, or with saved progress older than a copy loaded from a file, opens under a dialog: **Restore your progress?** It shows two boards side by side, **Now** and **Backup**, each with when it was saved, how many digits, pencil-marked cells and notes it holds, and a picture; an empty one says so. Text Anywhere's notes are counted and drawn on the boards, where you put them and in the look and colors Text Anywhere gives them (a note on a cell the fog hides is left out, and so is one beyond three cells from the grid or saved by an earlier version at a point of the screen), and a fog puzzle's picture shows only what the fog has lifted from.
- **Restore backup** puts the copy's progress and notes back together, as the copy holds them, and reloads the page. Text Anywhere's note colors come back too, when it has none saved: the script keeps one copy of them, for all puzzles together, and colors saved since the loss stay. **Keep current** leaves the board as it is, and that copy is not offered again unless you load a file that holds it; new play is backed up from then on.
- The dialog stays until you press one of the two: Escape and a press outside it do nothing, and no key, press or wheel turn reaches the board. Neither button has the focus when it opens, so a stray Enter or Space answers nothing; Tab goes to Restore backup first. Until then nothing is saved or copied, so leaving the page changes nothing and the next visit asks again.
- With the puzzle open in two windows the first answer counts for both. The other window loads what is saved as soon as you go to it, and saves nothing before that.
- In a puzzle pack or Endless Puzzles the dialog is for the puzzle on screen, and each puzzle is asked about on its own. If a picture cannot be drawn, the dates, the counts and both buttons are still there.
- A puzzle is copied, and so listed, once a move has been made on it. A click on a cell, Escape, a highlight and pressing Start are not moves, so a puzzle only clicked in is not listed and offers nothing, and a removed puzzle stays removed after one.

## The button and the list

- A **Puzzle History** button by the timer, at the top of the page, opens its list. It stays when SudokuPad's Hide Timer setting hides the timer, a press does not pause the timer, and where the top bar has no room for the words it shows its icon alone. The first time, a bar at the bottom of the page points at it.
- The list, which its entry in SudokuPad's settings opens too, has every puzzle with a copy of its saved progress: its title, setter, state, Logic Masters difficulty as stars and when it was last played. A row is a link to the puzzle. A search box over title and setter narrows the list, and each tab's count follows it.

## Tabs, sort and states

- **Recent** holds the puzzles last played within 90 days, and **In progress**, **Solved** and **Not known** split it by state. **Older** holds the rest; playing one brings it back.
- **Sort** by last played (newest first, what the list opens with), title, or difficulty (hardest first, unrated last).
- **Solved**: SudokuPad showed its solved dialog with the script on, or its "already solved" dialog on a reload, which it shows while its Hide Already Solved setting is on, as it is unless you turn it off.
- **In progress**: the puzzle has been opened with the script on and no solved dialog was seen.
- **Not known**: the script has not seen the puzzle open, so the row reads Unknown puzzle, with its short id or its link, until Find missing titles names it. A puzzle you solved before this version is In progress or Not known until one of those dialogs shows again.

## Find missing titles

- **Find missing titles**, at the foot of the list, shows while the open tab has an untitled row with a short id. A press asks SudokuPad for the title and setter of the untitled rows on screen, one at a time; scroll and press again for more. The title and setter are read as SudokuPad reads them, from the puzzle's cages and its metadata, and the puzzle is asked for as SudokuPad asks for it: at its own address first and, when that has none, at the two older ones it falls back to, which are on other sites (`sudokupad.svencodes.com` and Google's Firebase storage). Each puzzle that SudokuPad answers is asked about once, whether or not it has a title. A row that could not be named says so (`title not found`), later presses skip it and go on to the rows not tried yet, and it is tried again when you close the list and open it. A puzzle opened by a long link has no short id to ask with. A row named this way stays **Not known**. Nothing is requested unless you press it.

## Difficulty

- **Difficulty**: open a puzzle's Logic Masters page with the script on, and the row of a puzzle played from a short SudokuPad link in the setter's text shows that page's difficulty as five stars, as Logic Masters does: red once players have rated it, blue while it is only the setter's estimate. The tooltip says which, as **Logic Masters difficulty 4 of 5** or **Setter's estimate: 4 of 5**. The last page you opened wins, so a later rating replaces an estimate. A row shows no stars for a puzzle whose page was never opened or had neither, or whose Logic Masters link is a long one that carries the whole puzzle or a tinyurl one. On logic-masters.de the script does nothing else, and it requests no page.

## Pictures

- Each row shows a small picture of its board, with a green tick on a solved one. The picture is made from the open puzzle, with no request, when its progress has changed: about once a minute, when you switch away from the tab and when you open the list. The minute's turn draws none once the last drawing took over about 100 ms, as on a large board, so its picture waits for the next time you switch away from the tab or open the list; the progress is copied every minute all the same. Leaving the page does not wait for one, so a puzzle you have just left can show an older picture, or none after a short visit, until you open it again; a fog puzzle's picture shows only what the fog has lifted from. A puzzle not opened since this version has none, and one that goes to **Older** loses its picture until you open it again.

## Removing

- **Removing**: each row has a tick box at its left. With one or more ticked, the search box becomes a bar: how many are selected, **Select all** (the rows the list shows, so a search narrows it), **Remove** and **Cancel**. Shift-click ticks the rows between two; changing tab clears the ticks. Remove acts at once and deletes the script's copy of the puzzle's progress and notes, its record and its picture; the bottom row then says what was removed, with **Undo**, which lasts until the next removal or the dialog closes. SudokuPad's own save and Text Anywhere's notes are never touched. A removed puzzle is not copied again until you make a move on it (a click, Escape or Start is no move). Nothing is removed unless you press Remove.

## Saving to a file and loading it back

- **Saving to a file and loading it back**: **Save all** and **Load a file**, two text buttons at the right of the search box, are always there, an empty list included. Save all writes every puzzle of every tab, Older included, whatever the search says, to a file named by date, such as `puzzle-history-2026-12-22.json`; with puzzles ticked, **Save 3 to a file** in the bar saves just those. The file holds each puzzle's saved progress and notes, title, setter, link, solved mark and difficulty, Text Anywhere's note colors, and no picture, and saving removes nothing. Load a file adds the file's puzzles to the list, in this script's copies only, never in SudokuPad's own storage; a puzzle you removed comes back. For a puzzle that is in both, the newer saved progress stays, with its notes (notes you had deleted do not come back), a puzzle solved in either stays solved, and a title, setter or difficulty missing from one is filled in from the other. The file's note colors are kept only when the script has no copy of its own. A file too big for the room left loads the puzzles played most recently and stops before the one that would take the script past 40 MB; a dialog says how many loaded, and the rest stay in the file to load once you have removed some puzzles. A file that is not Puzzle History's, is cut short or was saved by a later version changes nothing and says so. A loaded puzzle you open shows the restore dialog when SudokuPad has no save of it or an older one, even if you had pressed Keep current for that copy before. This is how to move puzzles to another computer or browser profile, or to keep older ones out of the 40 MB.

## Moving to the Puzzle Megapack

The Puzzle Megapack's Puzzle History keeps its own list, and Tampermonkey deletes the separate script's list and backups with the script. Before you remove the separate script, move its list:

1. If the Megapack already runs Puzzle History, switch it off under **Choose scripts** in Tampermonkey's menu and reload SudokuPad. The separate script stands aside while the Megapack runs it, which is so from the first reload after the Megapack is installed.
2. Open the list, which is now the separate script's, and press **Save all**.
3. Switch Puzzle History on in the Megapack, if it is off, and reload.
4. Open the list, which is now the Megapack's, and press **Load a file** with the file you saved.
5. Remove the separate script in Tampermonkey.

The file holds no pictures: a puzzle gets its picture again when you open it.

## Storage limits

- The script keeps watch on its own storage, since past about 64 MB shared by all your userscripts Chrome runs none of them on the page. Past 40 MB the list says so, saves no more pictures and suggests saving older puzzles to a file and then removing them. It never stores more than 50 MB: there it stops copying, says so in a bar and in the list, and deletes nothing.
- The copies live in the script's own Tampermonkey storage, in this browser profile. Removing the script removes them, so [move them first](#moving-to-the-puzzle-megapack) when you change to the Puzzle Megapack. The dev copy keeps its own.
- SudokuPad's native apps run no userscripts, so their progress is not copied.
- A few long SudokuPad links hold a puzzle that has no id. SudokuPad keeps one save for all of them, so opening a second one shows the first one's digits, with or without the script. The list has one row for all of them, their progress is never offered back, and a file from Save all leaves their notes out.
