// Puzzle History's restore dialog as the other scripts see it: while it is up nothing of its puzzle is saved, since the player has not picked a board yet.
export const RESTORE_DIALOG_CLASS = 'puzzle-history-restore'
export const restoreOffered = () => document.querySelector(`dialog.${RESTORE_DIALOG_CLASS}`) !== null
