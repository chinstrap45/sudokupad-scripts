// What Adjustable Grid Labels draws in the board's SVG that other scripts read: the labels' group, and the classes of what it paints for a selection (the bands behind
// the labels of the rows and columns that hold a selected cell, and the corner name). Large Puzzle Tools' minimap reads them to leave a selection out of the changes that redraw its picture.
export const GRID_LABELS_GROUP_ID = 'adjustable-grid-labels'
export const GRID_LABELS_CLASS_PREFIX = `${GRID_LABELS_GROUP_ID}-`
export const GRID_LABELS_BAND_CLASS = `${GRID_LABELS_CLASS_PREFIX}band`
export const GRID_LABELS_NAME_CLASS = `${GRID_LABELS_CLASS_PREFIX}name`
export const GRID_LABELS_SELECTION_CLASSES = [GRID_LABELS_BAND_CLASS, GRID_LABELS_NAME_CLASS]
