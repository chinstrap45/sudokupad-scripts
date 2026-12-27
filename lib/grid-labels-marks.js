// What Adjustable Grid Labels draws in the board's SVG that other scripts read: the labels' group, the group of their numbers, and the classes of what it paints for a selection (the bands behind
// the labels of the rows and columns that hold a selected cell, and the corner name). Large Puzzle Tools' minimap reads them to leave a selection out of the changes that redraw its picture.
export const GRID_LABELS_GROUP_ID = 'adjustable-grid-labels'
export const GRID_LABELS_NUMBERS_ID = `${GRID_LABELS_GROUP_ID}-numbers`
// The rect that keeps the board's box light where it is under Dark Page: the grid out to the puzzle's drawing, and with a Light frame the labels' bands too. Past it, the box is Dark Page's color.
export const GRID_LABELS_FRAME_ID = `${GRID_LABELS_GROUP_ID}-frame`
export const GRID_LABELS_CLASS_PREFIX = `${GRID_LABELS_GROUP_ID}-`
export const GRID_LABELS_BAND_CLASS = `${GRID_LABELS_CLASS_PREFIX}band`
export const GRID_LABELS_NAME_CLASS = `${GRID_LABELS_CLASS_PREFIX}name`
export const GRID_LABELS_SELECTION_CLASSES = [GRID_LABELS_BAND_CLASS, GRID_LABELS_NAME_CLASS]
