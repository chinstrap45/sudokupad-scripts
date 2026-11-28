# PROTOTYPE: co-op room mockup

Throwaway, for the ticket "Co-op prototype: a mockup of opening, joining and solving in a room" (#1254) on the map #1159.
Never merged.

Open `index.html` in a browser (double-click; no server). It is a faux SudokuPad page with three variants of the
script's room controls, switched with the bar at the bottom, the left and right arrow keys, or `?variant=A|B|C`:

- **A, button and dialog**: one Co-op button by the timer; opening, the link, the people and End are in a dialog; joining asks first.
- **B, bar above the board**: one click opens a room and copies the link; opening the link joins at once; no End, the room closes when empty.
- **C, panel with people and a log**: a panel under the controls lists who is in, where each one is, and what each entered; joining waits for a click.
- **D, A with a strip of names**: A's button and dialogs; once in a room, a strip of name chips and Copy link appears under the top bar, and a cell is tinted with the color of whoever entered its digit. Added after Chris's first verdict.

The dark panel on the right is not the design: it simulates the other people (join, leave, drop, return, solve, end)
and switches how others show on the grid and whether the grid shows who entered what.

Nothing is sent anywhere: no network, no storage. The link shown is made up; its real form is not decided.
