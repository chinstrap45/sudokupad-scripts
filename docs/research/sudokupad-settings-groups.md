# SudokuPad's settings groups

Ticket #1469. Question: how does a script add a section of its own to SudokuPad's settings dialog, and what keeps its collapsed state?
Read from `framework.js` and `app-settings.js` of SudokuPad 0.616.0, and run in `live/settings-section.live.mjs`.

- `Framework.addGroup({ name, label, closed })` pushes the group onto `Framework.settingGroups`. It is drawn in list order, with `label`
  as its heading, open unless `closed` is `true`, and only when a setting names it as its `group`. A second `addGroup` of the same name
  makes a second entry in the list.
- SudokuPad adds its own groups, Experimental last, in the same turn as it sets `Framework.app`. A script that waits for
  `Framework.getApp()` therefore adds its group after them.
- Opening the dialog (`showSettings`) appends a group for each setting whose `group` is not in the list. SudokuPad's own `hidden`
  settings make the group `hidden`, and a setting with no `group` makes one with no name. Neither is drawn as a group.
- A press on a heading (`handleCollapseGroup`) takes the group's position among the `.setting-group` elements on the page and reads
  `settingGroups` at that index. A drawn group that stands after an undrawn one is therefore off by one: the press is saved as another
  group's. A script's group goes before the undrawn ones.
- The collapsed state of every group is saved at once under `groupsclosed`, by group name, and read back at each opening.
