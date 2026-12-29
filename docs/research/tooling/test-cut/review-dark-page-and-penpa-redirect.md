# Test review: Dark Page and Penpa+ Redirect

Part of the review in #2014, done on 2026-12-29 at `cf9c2489`. A second reader checked the deletion list, kept one test and moved one assertion (§ The second reader). The deletions are approved (Chris, 2026-12-29; #2319). Line numbers below are of `cf9c2489`.

## Result

- 133 bugs were planted, each alone: 104 in Dark Page and 29 in Penpa+ Redirect and its dev copy. 112 are caught, N8 among them, which a player cannot see either (§ How it was done). 16 were caught by nothing. 5 have no effect a player can see.
- Each of the 16 misses now has a test: 14 in two new live files and 2 in new unit tests.
- One real bug was found (§ Bugs in the script), filed as #2316.
- 10 unit tests (43 lines, no time to speak of) were redundant, and so were 2 live tests and 14 rows (17.2 of the 40.8 seconds of `dark-page.live.mjs` and the unit file together). They are deleted.
- The new live tests take 9.4 seconds.
- With the deletions made and the new tests in, the 128 bugs that were caught or missed, the 13 breaks used as proof and 3 more were planted again. Each turned a remaining test red, and the clean scripts pass.
- The review of the change then moved some helpers of the new tests. The 16 misses and P17 to P17d, N22, M11 and N8late were planted once more after that, and are red.
- Seconds are each test's own time in one clean run. Lines leave out the blank line after each test.

## Bugs in the script

- **With its saved color turned off, Save and Paste settings report success and save nothing** (#2316). Every SudokuPad script that saves settings does it. Not mended here.

## How it was done

The list of bugs was written from what a player sees and from the code, before the tests were opened. Each bug was planted in `src/` (N23 to N25 in `build-site.js`), the script was built, and the edit was confirmed in the built file. Every Dark Page bug ran against `test/dark-page.test.js` and `live/dark-page/dark-page.live.mjs`, and every Penpa+ Redirect bug against its unit and live files and `test/build-site.test.js`. What was still uncaught also ran against other files that load the script: the settings, Help link, startup, script contract, site and Megapack files, and for most of them all unit tests.

Ids: S is a way of losing or spoiling the saved color, P what the page looks like, D the dialog, B the start, H the header, N Penpa+ Redirect, and R a break made as proof. All live runs used the recording, offline, in headless Chromium.

- P17 to P17d turned one unit test red, which only searches the stylesheet's text. The new live tests read the colors of the chips as drawn.
- S21 and S35 also failed the type check, since the planted text does not type. That does not count.
- N8 is caught by unit tests only, and they check the call, not what a player sees: a browser itself replaces the link's entry when a page moves on before it has loaded, so Back works with N8 planted. The new Back test is red when the move also waits for the load (N8late below).

## The bugs planted

A name in front of a colon is the test file: `unit` is the script's own file in `test/`, `live` is its older live file (`dark-page.live.mjs`, `penpa-redirect.live.mjs`), `dialog` and `look` are `live/dark-page/dark-page-dialog.live.mjs` and `dark-page-look.live.mjs`, `back` is `live/penpa-redirect/penpa-redirect-back.live.mjs`, and the others are in `live/` or `test/`. The last column names a test that fails with the new tests in and the listed ones out.

### Dark Page

| Id | What the player sees | Caught by | First red test | Still caught by |
|---|---|---|---|---|
| S1 | Save closes the dialog but the color is gone after a reload | live | live: Save applies a light color without a reload, with dark text on it, and saves it | live: Save applies a light color without a reload, with dark text on it, and saves it |
| S2 | The page opens black, then jumps to the saved color | live | live: paints the saved color from the first frame with a board, never white or black | live: paints the saved color from the first frame with a board, never white or black |
| S3 | The color read before SudokuPad is up is never corrected to the saved one | live | live: Framework's saved color wins over the early read | live: Framework's saved color wins over the early read |
| S4 | saveColor does not repaint by itself | nothing: no effect |  |  |
| S5 | A paste leaves the dialog and page on the old color, and the next Save puts it back | **nothing** |  | dialog: a pasted color is on the page and in the dialog at once, over a pick not saved, and Cancel ke... |
| S6 | A paste that failed leaves the dialog on the pasted color | live | settings-copy-paste: says the paste failed, and the keys, the open dialog and the dialog opened again... | settings-copy-paste: says the paste failed, and the keys, the open dialog and the dialog opened again... |
| S7 | After a Save that failed, Cancel leaves the unsaved color on the page | live | settings-copy-paste: says the paste failed, and the keys, the open dialog and the dialog opened again... | dialog: a Save that fails says so and stays open, and Cancel then puts the saved color back |
| S8 | Cancel and Escape leave the previewed color on the page | live | live: moving the picker applies the color to the page at once, and Cancel puts the saved color back | live: moving the picker applies the color to the page at once, and Cancel puts the saved color back |
| S10 | Restore defaults and Save leaves the color another tab saved (#2232) | live | live: Restore defaults then Save in the older tab replaces the color the newer one saved, though the ... | live: Restore defaults then Save in the older tab replaces the color the newer one saved, though the ... |
| S11 | Restore defaults saves at once, so Cancel does not bring the color back | live | live: the Restore defaults button previews black, and Cancel puts the saved color back | live: the Restore defaults button previews black, and Cancel puts the saved color back |
| S12 | Restore defaults does not change the page or the ring | live | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... |
| S13 | Save with nothing changed in an older tab overwrites the color another tab saved | live | live: a Save with nothing changed in the older tab leaves the newer one's color | live: a Save with nothing changed in the older tab leaves the newer one's color |
| S14 | Black saved over a color: the old color is back after a reload | live | live: Restore defaults then Save returns to the default black with light text, and saves nothing | live: Restore defaults then Save returns to the default black with light text, and saves nothing |
| S15 | Copy settings on the default color copies nothing that can be pasted | **nothing** |  | dialog: Copy settings with nothing saved copies the default, so a paste can put a page back to it |
| S15b | Copy settings copies the default whatever color is saved | live | settings-copy-paste: copies the saved key to the clipboard | settings-copy-paste: copies the saved key to the clipboard |
| S15c | Copy settings copies the color last picked and not saved | live | settings-copy-paste: copies the saved key to the clipboard | settings-copy-paste: copies the saved key to the clipboard |
| S16 | A paste takes a color that is none, and the page loses its color | unit | unit: readPageColor reads the saved color through the Framework, and lets a Framework it cannot read ... | unit: readPageColor reads the saved color through the Framework, and lets a Framework it cannot read ... |
| S19 | With storage blocked the page stays white and the script does not start | unit, live | live: stays as it was: white background | live: stays as it was: white background |
| S20 | A Save that failed closes the dialog as if it had worked | **nothing** |  | dialog: a Save that fails says so and stays open, and Cancel then puts the saved color back |
| S21 | No earlier value is put back when a write fails | nothing: no effect |  |  |
| S22 | A color saved just before a reload or close is lost | live | live: Save applies a light color without a reload, with dark text on it, and saves it | live: Save applies a light color without a reload, with dark text on it, and saves it |
| S23 | A color from the picker shows on the page, but Save keeps the old one | live | live: Save applies a light color without a reload, with dark text on it, and saves it | live: Save applies a light color without a reload, with dark text on it, and saves it |
| S24 | A swatch shows on the page, but Save keeps the old color | live | live: a Save with nothing changed in the older tab leaves the newer one's color | live: a Save with nothing changed in the older tab leaves the newer one's color |
| S26 | The early color is read under a wrong key: a flash of black | unit, live | live: paints the saved color from the first frame with a board, never white or black | live: paints the saved color from the first frame with a board, never white or black |
| S27 | A saved color in capitals is dropped for black | unit | unit: readPageColor reads the saved color through the Framework, and lets a Framework it cannot read ... | unit: readPageColor reads the saved color through the Framework, and lets a Framework it cannot read ... |
| S28 | A paste that carries no color sets the page to undefined | nothing: no effect |  |  |
| S31 | The dialog opens on black over a saved color, so a look at it and Save turns the page black | live | live: after a reload the page has the saved color as soon as the script has written its stylesheet, b... | live: after a reload the page has the saved color as soon as the script has written its stylesheet, b... |
| S32 | Restore defaults, then a swatch, then Save: black is saved, not the swatch | **nothing** |  | dialog: a swatch picked after Restore defaults is what Save saves |
| S33 | After Save the page shows the color from before until a reload | live | live: Save applies a light color without a reload, with dark text on it, and saves it | live: Save applies a light color without a reload, with dark text on it, and saves it |
| S33b | After a paste and Cancel the page shows the color from before the paste | **nothing** |  | dialog: a pasted color is on the page and in the dialog at once, over a pick not saved, and Cancel ke... |
| S35 | A saved color that could not be read is written over by a Save | **nothing** |  | look: stays on the page, as the early read painted it, and a Save does not write over it |
| S36 | A paste of the color this tab shows does not replace what another tab saved | **nothing** |  | dialog: a paste of the color this tab already shows replaces the one another tab saved |
| S37 | A paste is only shown: with Cancel or a reload it is gone | live | settings-copy-paste: pastes it back and ignores a foreign key | dialog: a pasted color is on the page and in the dialog at once, over a pick not saved, and Cancel ke... |
| P1 | The page is not dark | unit, live | live: the page background is black | live: the board box is white and the page is black right up to its four edges |
| P2 | The board goes dark with the page | unit, live | live: the board box is white and the page is black right up to its four edges | live: the board box is white and the page is black right up to its four edges |
| P3 | SudokuPad shows white until its page has loaded | live | live: paints the default black from the first frame with a board, never white, and `start` adds the s... | live: paints the default black from the first frame with a board, never white, and `start` adds the s... |
| P3b | White flash: the style goes in only when the page has loaded | live | live: paints the default black from the first frame with a board, never white, and `start` adds the s... | live: paints the default black from the first frame with a board, never white, and `start` adds the s... |
| P4 | A page with no puzzle goes black too | unit, live | live: stays as it was: white background | live: stays as it was: white background |
| P5 | On a light page color the footer text is white and cannot be read | unit, live | live: Save applies a light color without a reload, with dark text on it, and saves it | live: Save applies a light color without a reload, with dark text on it, and saves it |
| P5b | The replay readout is black on black (#100) | unit, live | live: the replay tool's readout is readable on black, where SudokuPad's own color is not | live: the replay tool's readout is readable on black, where SudokuPad's own color is not |
| P5c | On a mid gray the footer text is hard to read (#543) | unit, live | live: the credit line is readable on black | live: the credit line is readable on black |
| P5d | The footer links keep their dark color on the dark page | unit, live | live: the credit line is readable on black | live: the credit line is readable on black |
| P5e | The footer text stays dark on the dark page | unit, live | live: the credit line is readable on black | live: the credit line is readable on black |
| P6 | On a light page color the buttons go dark too | unit, live | live: Save applies a light color without a reload, with dark text on it, and saves it | live: Save applies a light color without a reload, with dark text on it, and saves it |
| P7 | No dark buttons on a dark color | unit, live | live: the control buttons are dark gray with light purple icons, the digits and backspace keep their ... | live: the control buttons are dark gray with light purple icons, the digits and backspace keep their ... |
| P7a | The top row's buttons glare | unit, live | live: the control buttons are dark gray with light purple icons, the digits and backspace keep their ... | live: the control buttons are dark gray with light purple icons, the digits and backspace keep their ... |
| P7b | The tool buttons glare | unit, live | live: the control buttons are dark gray with light purple icons, the digits and backspace keep their ... | live: the control buttons are dark gray with light purple icons, the digits and backspace keep their ... |
| P7c | The bottom row's buttons glare | unit, live | live: the control buttons are dark gray with light purple icons, the digits and backspace keep their ... | live: the control buttons are dark gray with light purple icons, the digits and backspace keep their ... |
| P8 | The selected tool looks like every other button | unit, live | live: the control buttons are dark gray with light purple icons, the digits and backspace keep their ... | live: the control buttons are dark gray with light purple icons, the digits and backspace keep their ... |
| P8b | The tool picked for good looks like every other button | unit, live | live: the Select button keeps its purple fill while it is on, with a purple border, and goes dark aga... | live: the Select button keeps its purple fill while it is on, with a purple border, and goes dark aga... |
| P9 | The selected tool has no light border | unit, live | live: the control buttons are dark gray with light purple icons, the digits and backspace keep their ... | live: the control buttons are dark gray with light purple icons, the digits and backspace keep their ... |
| P10 | No focus ring to be seen on a dark button | unit, live | live: a dark button the keyboard focuses shows a 2px light purple outline | live: a dark button the keyboard focuses shows a 2px light purple outline |
| P11 | A dark button does not react to the mouse | unit, live | live: hover on a dark button lightens its fill, and brightens a digit as it does with the script off | live: hover on a dark button lightens its fill, and brightens a digit as it does with the script off |
| P12 | A dark button does not react to a press | unit, live | live: a pressed dark button takes the press fill | live: a pressed dark button takes the press fill |
| P13 | The pen panel's tray stays light | unit, live | live: Pen Tool Extras' tray and its buttons are dark, the selected pen keeps its white face and purpl... | live: Pen Tool Extras' tray and its buttons are dark, the selected pen keeps its white face and purpl... |
| P13b | The text panel's tray stays light | unit, live | live: Text Anywhere's tray and its buttons are dark, a pressed Background button keeps the tray's fil... | live: Text Anywhere's tray and its buttons are dark, a pressed Background button keeps the tray's fil... |
| P13c | The panels' color buttons go dark, so their colors sit on gray | unit, live | live: Pen Tool Extras' tray and its buttons are dark, the selected pen keeps its white face and purpl... | live: Pen Tool Extras' tray and its buttons are dark, the selected pen keeps its white face and purpl... |
| P13d | The panels' own buttons stay white on the dark tray | unit, live | live: Pen Tool Extras' tray and its buttons are dark, the selected pen keeps its white face and purpl... | live: Pen Tool Extras' tray and its buttons are dark, the selected pen keeps its white face and purpl... |
| P13e | The tray itself stays light behind dark buttons | unit, live | live: Pen Tool Extras' tray and its buttons are dark, the selected pen keeps its white face and purpl... | live: Pen Tool Extras' tray and its buttons are dark, the selected pen keeps its white face and purpl... |
| P14 | Which panel button is on cannot be seen: the ring is dark on dark | live | live: Text Anywhere's tray and its buttons are dark, a pressed Background button keeps the tray's fil... | live: Text Anywhere's tray and its buttons are dark, a pressed Background button keeps the tray's fil... |
| P14m | A half-on panel button (mixed) has a dark ring on dark | **nothing** |  | look: has the light purple outline |
| P14b | A panel button that is on keeps a light fill | live | live: Text Anywhere's tray and its buttons are dark, a pressed Background button keeps the tray's fil... | live: Text Anywhere's tray and its buttons are dark, a pressed Background button keeps the tray's fil... |
| P15 | Opening a dialog makes the dark page lighter | unit, live | live: a dialog's overlay leaves the black page black | live: a dialog's overlay leaves the black page black |
| P16 | The replay box has a glaring border | unit, live | live: the replay readout box takes the dark button border | live: the replay readout box takes the dark button border |
| P17 | Auto Color Cells' chips glare while it is off | unit | cross-script-names: Dark Page darkens Auto Color Cells' Off chips by the ids and roles Auto Color Cel... | look: go dark while it is off, their outline with no fill |
| P17b | The digits on the off chips cannot be read | unit | cross-script-names: Dark Page darkens Auto Color Cells' Off chips by the ids and roles Auto Color Cel... | look: go dark while it is off, their outline with no fill |
| P17c | Auto Color Cells' chips stay dark while it is on | unit | cross-script-names: Dark Page darkens Auto Color Cells' Off chips by the ids and roles Auto Color Cel... | look: keep their colors while it is on |
| P17d | The off chips are one dark block: the outline is filled | unit | cross-script-names: Dark Page darkens Auto Color Cells' Off chips by the ids and roles Auto Color Cel... | look: go dark while it is off, their outline with no fill |
| P18 | Auto Rules Resizer's font buttons stay light | unit, live | live: Auto Rules Resizer's A buttons go dark as SudokuPad's own buttons do | live: Auto Rules Resizer's A buttons go dark as SudokuPad's own buttons do |
| P19 | The digit keys keep a glaring border | live | live: the control buttons are dark gray with light purple icons, the digits and backspace keep their ... | live: the control buttons are dark gray with light purple icons, the digits and backspace keep their ... |
| P19b | The panels' white color buttons get a heavy dark border (#963) | live | live: Pen Tool Extras' tray and its buttons are dark, the selected pen keeps its white face and purpl... | live: Pen Tool Extras' tray and its buttons are dark, the selected pen keeps its white face and purpl... |
| P20 | The other scripts do not see the dark page: notes beside the board are dark on dark | unit, live | live: a note off the board has a halo of the page color, and a note on the board keeps the board's white | live: a note off the board has a halo of the page color, and a note on the board keeps the board's white |
| P22 | Marking on a huge puzzle is slow beside our other scripts (#2085) | unit | unit: every rule applies only while a board is on the page, so a page with no board keeps its own col... | unit: every rule applies only while a board is on the page, so a page with no board keeps its own col... |
| P24 | SudokuPad's own rules win over the script's | unit | unit: the page background is black by default | unit: the credit line and the replay readout reach 4.5:1 on each of these page colors, mid greys eith... |
| D1 | Two of the six swatches are the same color | unit | unit: the page color swatches are black first and five more, all dark enough for Dark Page and clearl... | unit: the page color swatches are black first and five more, all dark enough for Dark Page and clearl... |
| D1b | A swatch is so light that the buttons and text turn | unit | unit: the page color swatches are black first and five more, all dark enough for Dark Page and clearl... | unit: the page color swatches are black first and five more, all dark enough for Dark Page and clearl... |
| D2 | The current swatch has no ring | live | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... |
| D3 | Custom… has no ring for a color of your own | live | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... |
| D3b | Custom… is ringed beside the ringed swatch | live | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... |
| D2c | The ring is not drawn | **nothing** |  | look: a purple ring is drawn round the picked swatch and Custom… alone |
| D4 | The browser's picker opens on the old color after a swatch, Restore or paste | live | live: Restore defaults then Save returns to the default black with light text, and saves nothing | live: Restore defaults then Save returns to the default black with light text, and saves nothing |
| D4b | The browser's picker opens on black, not on the saved color | live | live: after a reload the page has the saved color as soon as the script has written its stylesheet, b... | live: after a reload the page has the saved color as soon as the script has written its stylesheet, b... |
| D5 | A press on Custom… does nothing: the picker is not over the box | live | live: a press on Custom… lands on the color input, which opens the picker, and the dialog stays | live: a press on Custom… lands on the color input, which opens the picker, and the dialog stays |
| D5b | The browser's own color box covers the word Custom… | **nothing** |  | look: the browser's own color box stays unseen over Custom…, which shows the keyboard's focus |
| D6 | The page follows the picker only once it is closed | **nothing** |  | look: the page follows the picker while it moves, before it is closed |
| D7 | A click on a swatch rings it but does not paint the page | unit, live | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... |
| D8 | No Dark Page entry in the settings | live | live: the settings entry is a button named Dark Page in the scripts' section, and it opens a dialog w... | live: the settings entry is a button named Dark Page in the scripts' section, and it opens a dialog w... |
| D8b | No entry when SudokuPad has no getApp | unit | unit: a Framework without getApp gets the settings entry at once, with no warning and no bar, and the... | unit: a Framework without getApp gets the settings entry at once, with no warning and no bar, and the... |
| D9 | Help opens another script's page (#1957) | live | help-link: opens the script's own page | help-link: opens the script's own page |
| D10 | The dialog shows an old version number | live | live: the settings entry is a button named Dark Page in the scripts' section, and it opens a dialog w... | live: the settings entry is a button named Dark Page in the scripts' section, and it opens a dialog w... |
| D11 | The picker has no name for a screen reader, and a click on Page color does nothing | live | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... |
| D12 | The swatches have no names | live | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... |
| D13 | The swatches are blank | **nothing** |  | look: each swatch is filled with the color a click on it puts on the page |
| D14 | Opening the settings while another dialog is up breaks them until a reload | nothing: no effect |  |  |
| D15 | No focus ring on Custom… for a keyboard user | **nothing** |  | look: the browser's own color box stays unseen over Custom…, which shows the keyboard's focus |
| D16 | Restore defaults is not in the dialog | live | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... | live: the dialog holds six swatches and Custom…, no preview block; a swatch click previews on the pag... |
| D17 | What is off is not said in the dialog | live | settings-shell: Dark Page's dialog has the line, and says which part is off | settings-shell: Dark Page's dialog has the line, and says which part is off |
| B1 | Nothing is dark when the script starts before the page has an element | live | puzzle-megapack: the Megapack first, on a first visit | puzzle-megapack: the Megapack first, on a first visit |
| B2 | The watch for a board goes on after the page has loaded | nothing: no effect |  |  |
| B3 | Nothing is dark when the script starts after the page has loaded | live | live: the page background is black | live: the board box is white and the page is black right up to its four edges |
| B6 | A saved color that cannot be read turns the page black | **nothing** |  | look: stays on the page, as the early read painted it, and a Save does not write over it |
| H1 | White flash on every load: the script starts late | unit | unit: the script runs at document-start, so the page color is there before the first paint | unit: the script runs at document-start, so the page color is there before the first paint |
| H2 | Nothing on beta.sudokupad.app and the other sudokupad.app sites | **nothing** |  | unit: Dark Page runs on SudokuPad and Cracking the Cryptic, their subdomains included |
| H3 | Updates install another script's code | unit | script-contract: dark-page.user.js: the header updates from its own file in the chinstrap45 repo | script-contract: dark-page.user.js: the header updates from its own file in the chinstrap45 repo |

### Penpa+ Redirect

| Id | What the player sees | Caught by | First red test | Still caught by |
|---|---|---|---|---|
| N1 | Penpa+'s own links are not sent on | unit, live | live: opens a solve link to https://swaroopg92.github.io/penpa-edit/ on ChinStrap's solve page | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N2 | Zach Wegner's links are not sent on | unit, live | live: opens a solve link to https://zwegner.github.io/penpa-edit/ on ChinStrap's solve page | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N3 | An edit link opens empty: the # data is dropped | unit, live | live: as the dev copy, opens an edit link to https://swaroopg92.github.io/penpa-edit/ on the dev site... | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N3b | A solve link opens empty: the # data is dropped | unit, live | live: opens a solve link to https://swaroopg92.github.io/penpa-edit/ on ChinStrap's solve page | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N4 | A link with its puzzle in the query opens empty | unit | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N5 | A solve link with # data opens on the setter page | unit, live | live: opens a solve link to https://swaroopg92.github.io/penpa-edit/ on ChinStrap's solve page | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N6 | A solve link with a query opens on the setter page | unit | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N6b | A solve link whose m=solve is not first opens on the setter page | **nothing** |  | unit: sends a solve link to solve.html wherever m=solve stands in it |
| N7 | The fork's Penpa+ button sends you straight back to the fork | unit | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N7a | The same, for ui=penpa in the query | unit | unit: leaves a link carrying the Penpa+ button's mark where it is, whichever page and part holds it | unit: leaves a link carrying the Penpa+ button's mark where it is, whichever page and part holds it |
| N7b | The same, for ui=penpa in the # data | unit | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N8 | Back returns to the link, which sends you on again | unit | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N9 | Links open on the fork's dev site | unit, live | live: the whole file | build-site: Penpa+ Redirect's dev copy also matches the fork's public site and excludes its dev site,... |
| N10 | A solve link that names a page opens a page that is not there | unit, live | live: opens a solve link to https://swaroopg92.github.io/penpa-edit/ on ChinStrap's solve page | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N11 | A link that names a page opens on the start page | unit, live | live: as the dev copy, opens an edit link to https://swaroopg92.github.io/penpa-edit/ on the dev site... | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N13 | An edit link with m=solve inside other text opens on the solve page | unit | unit: does not take m=solvex or a p= value containing m=solve for a solve link | unit: does not take m=solvex or a p= value containing m=solve for a solve link |
| N13b | A link with ui=penpa inside other text is not sent on | unit | unit: still sends a link whose ui is another value, or whose p= value only contains the mark | unit: still sends a link whose ui is another value, or whose p= value only contains the mark |
| N18 | The fork sends its own pages round and round | unit, live | live: as the dev copy, opens an edit link to https://swaroopg92.github.io/penpa-edit/ on the dev site... | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N19 | The target's own address with no last / is sent on | unit | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N20 | A puzzle with escaped characters opens broken | unit, live | live: opens a solve link to https://swaroopg92.github.io/penpa-edit/ on ChinStrap's solve page | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N21 | Nothing happens at all | unit, live | live: opens a solve link to https://swaroopg92.github.io/penpa-edit/ on ChinStrap's solve page | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N22 | The redirect waits until the page has loaded | unit | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N14 | The first page seen is the old Penpa+: the script starts late | unit | unit: runs at document start on Penpa+ and on Zach Wegner's copy, and nowhere else | unit: runs at document start on Penpa+ and on Zach Wegner's copy, and nowhere else |
| N17 | Zach Wegner's links are not matched | unit | build-site: Penpa+ Redirect's dev copy also matches the fork's public site and excludes its dev site,... | build-site: Penpa+ Redirect's dev copy also matches the fork's public site and excludes its dev site,... |
| N17b | Penpa+'s links are not matched | unit | build-site: Penpa+ Redirect's dev copy also matches the fork's public site and excludes its dev site,... | build-site: Penpa+ Redirect's dev copy also matches the fork's public site and excludes its dev site,... |
| N16 | Updates install another script's code | unit | script-contract: penpa-redirect.user.js: the header updates from its own file in the chinstrap45 repo | script-contract: penpa-redirect.user.js: the header updates from its own file in the chinstrap45 repo |
| N23 | The dev copy opens the public site | unit, live | live: as the dev copy, opens an edit link to https://swaroopg92.github.io/penpa-edit/ on the dev site... | build-site: Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path... |
| N24 | The dev copy does not take the public fork's links | unit | build-site: Penpa+ Redirect's dev copy also matches the fork's public site and excludes its dev site,... | build-site: Penpa+ Redirect's dev copy also matches the fork's public site and excludes its dev site,... |
| N25 | The dev copy runs on the dev site's own pages | unit | build-site: Penpa+ Redirect's dev copy also matches the fork's public site and excludes its dev site,... | build-site: Penpa+ Redirect's dev copy also matches the fork's public site and excludes its dev site,... |

These have no effect a player can see, so they have no test:

- S4 (`saveColor` does not repaint): the dialog repaints as it closes, and a paste repaints through the dialog.
- S21 (nothing is put back when a write fails): the script saves one key, and a write that throws has not stored it.
- S28 (a paste with no color): the shared dialog code calls the script only when it read at least one of its settings, and the color is the only one.
- D14 (the settings opened over another dialog): the shared settings entry closes the open settings dialog before it opens the script's own.
- B2 (the watch for a board goes on): only on a page with no board, where it finds nothing.

## The 16 misses

Each test was red with its bug planted and passes without it.

| Id | The test that now catches it |
|---|---|
| S5, S33b | `dialog`: "a pasted color is on the page and in the dialog at once, over a pick not saved, and Cancel keeps it", and "Save after a paste keeps the pasted color, not the one the dialog opened on" |
| S15 | `dialog`: "Copy settings with nothing saved copies the default, so a paste can put a page back to it" |
| S20 | `dialog`: "a Save that fails says so and stays open, and Cancel then puts the saved color back" |
| S32 | `dialog`: "a swatch picked after Restore defaults is what Save saves" |
| S36 | `dialog`: "a paste of the color this tab already shows replaces the one another tab saved" |
| S35, B6 | `look`: "stays on the page, as the early read painted it, and a Save does not write over it" |
| D13 | `look`: "each swatch is filled with the color a click on it puts on the page" |
| D2c | `look`: "a purple ring is drawn round the picked swatch and Custom… alone" |
| D6 | `look`: "the page follows the picker while it moves, before it is closed" |
| D5b, D15 | `look`: "the browser's own color box stays unseen over Custom…, which shows the keyboard's focus" |
| P14m | `look`: "has the light purple outline" |
| H2 | `unit`: "Dark Page runs on SudokuPad and Cracking the Cryptic, their subdomains included" |
| N6b | `unit`: "sends a solve link to solve.html wherever m=solve stands in it" |

Four more new tests, not for misses: `look` reads Auto Color Cells' chips as drawn, off and on (P17 to P17d), and `back` checks that Back returns to the page the link was on, and that the move does not wait for the old page to load (N22).

## Redundant live tests

A number is the line in `live/dark-page/dark-page.live.mjs`.

| Test | Name | Lines | Seconds | What covers it | Proof |
|---|---|---|---|---|---|
| 168 | the page background is black | 3 | 0.0 | 172, which reads the page's pixels round the board | P1 |
| 308, both rows | a selection on the outermost cell sits on white | 10 | 1.7 | the two board rows left with their outermost cells selected | R7 |
| 331 | the controls sit in front of the page | 7 | 0.0 | the hover, press and Select button tests, which use the mouse on the controls | R12 |
| 351, 12 of 16 rows | the puzzle is kept, on four other boards | 0 | 15.5 | the 4 rows left: one a board, with each window size and each selection state twice | R2, R2b, R3, R4, R7 |

## Redundant unit tests

A number is the line in `test/dark-page.test.js`, or in `test/penpa-redirect.test.js` for the last. Each takes under 5 ms.

| Test | Name | Lines | What covers it | Proof |
|---|---|---|---|---|
| 28 | the page background is black by default | 4 | "swatchIndexOf names the swatch a color is", and live: "paints the default black from the first frame" | P1 |
| 33 | the page background is the color given | 4 | live: "paints the saved color from the first frame" | R11 |
| 59 | the credit line takes the text color for the page color given | 5 | "the page text is white up to #757575 and black from #767676" | P5, P5e |
| 75 | the replay tool's readout takes the text color for the page color given | 6 | "the credit line and the replay readout reach 4.5:1", with one line added | P5b, R5, R5h, R9 |
| 93 | the control buttons go dark gray | 6 | live: the control buttons and Select button tests | P8, P9 |
| 109 | the two script trays go dark | 3 | live: the two tray tests | P13e |
| 113 | a dialog's overlay dims the page, and the readout box takes the dark border | 5 | live: "a dialog's overlay leaves the black page black" and "the replay readout box takes the dark button border" | P15, P16 |
| 153 | the board's own box takes SudokuPad's own page background | 3 | live: "the board box is white" and the board rows | P2, R3 |
| 251 | pastedSettings: a valid color is kept lower-case | 4 | "the page color row reads a saved #rrggbb string", and `lib/settings-dialog.test.js` for the counting | S16, S27 |
| 22 | sends a solve link on the bare page to solve.html | 3 | "sends a link to Zach Wegner's copy where the same Penpa+ link would go" | N5, N10 |

## The second reader

They planted bugs of their own (M and Q) against the entries, in a worktree of their own, and judged some on the review's own runs. 13 entries go as listed; the rest:

| Entry | Verdict | The bug that decided it |
|---|---|---|
| live 554, Save of a dark color switches the buttons dark without a reload | **keep** | M11, "Save compares with the color the page loaded with": save another color, then save the first one again, and it is not kept. Of the tests then in place, only this one checks it; the later cases of its group are red with it, since they start from the color it saves |
| unit 75, the replay readout | delete, once its check that the rule sets nothing else moves to "the credit line and the replay readout reach 4.5:1" | R5, the readout lies over the keypad, and R5h, the readout is hidden |

- **Left uncovered:** the board's own box fixed white, in place of SudokuPad's page background (M8). Only unit 153 was red for it, and it shows only in SudokuPad's own dark mode, which is not supported (`.out-of-scope/sudokupad-dark-mode.md`).
- **Left uncovered, contrived:** one Penpa+ bug (Q3), missed with or without the deleted test.

## Breaks used as proof

| Id | The break | First red test | Red with the listed tests out |
|---|---|---|---|
| R1 | The panels' own buttons do not react to the mouse | unit: on a dark page color a control button lifts its fill on hover and press, and a keyboard-focused... | unit: on a dark page color a control button lifts its fill on hover and press, and a keyboard-focused... |
| R2 | The board is dark in an upright window only | live: a 6x6 board with outside text at 800x1000: the puzzle is kept | live: a 16x16 board with outside text at 800x1000, outermost cells selected: the puzzle is kept |
| R2b | The board is dark in a wide window only | live: the board box is white and the page is black right up to its four edges | live: the board box is white and the page is black right up to its four edges |
| R3 | The white box ends short of the right edge of the board | live: the board box is white and the page is black right up to its four edges | live: the board box is white and the page is black right up to its four edges |
| R4 | What a puzzle draws outside its box spills onto the dark page | unit: the board's own box takes SudokuPad's own page background, so it follows SudokuPad's dark mode | live: a 6x6 board with an arrow outside the grid at 1200x900, outermost cells selected: the puzzle is... |
| R5 | The replay readout box lies over the keypad and takes its clicks | unit: the replay tool's readout (the ::after of .controls-input) takes the text color for the page co... | unit: the credit line and the replay readout reach 4.5:1 on each of these page colors, with its new line |
| R6 | SudokuPad's accent color no longer colors the keypad | live: SudokuPad's accent color setting still colors the keypad | live: SudokuPad's accent color setting still colors the keypad |
| R7 | The board goes dark while cells are selected | live: the puzzle is kept: no pixel of the board differs with the script off | live: the puzzle is kept: no pixel of the board differs with the script off |
| R8 | The buttons stay as they were on load after a Save of another color | live: Save applies a light color without a reload, with dark text on it, and saves it | live: Save applies a light color without a reload, with dark text on it, and saves it |
| R9 | The readout is black on a dark color of your own, white on black only | unit: the credit line and the replay readout reach 4.5:1 on each of these page colors, mid greys eith... | unit: the credit line and the replay readout reach 4.5:1 on each of these page colors, mid greys eith... |
| R10 | A focused button shows a ring after a mouse press too | live: a dark button focused with no keyboard involved shows no outline | live: a dark button focused with no keyboard involved shows no outline |
| R11 | The page color is only right for black | live: paints the saved color from the first frame with a board, never white or black | live: paints the saved color from the first frame with a board, never white or black |
| R12 | An unseen layer over the page takes every click | live: the board box is white and the page is black right up to its four edges | live: the board box is white and the page is black right up to its four edges |
| R5h | The replay readout is hidden | not run | unit: the credit line and the replay readout reach 4.5:1 on each of these page colors, with its new line |
| M11 | Save compares with the color the page loaded with | not run | live: Save of a dark color switches the buttons dark without a reload |
| N8late | The move waits for the load and leaves the link in the history | not run | back: Back from ChinStrap's version returns to the page the link was on |

## Not checked

- The Tampermonkey test and the fuzz.
- The planted bugs in Firefox. The new live tests pass there.
- When the bugs were planted again at the change, a bug a unit test caught was not run against the live files too, so the last column of those rows is from the reviewer's own run with the list out.
