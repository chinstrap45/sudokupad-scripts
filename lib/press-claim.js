/* eslint-disable no-unused-vars */
// A layer that takes the next press off the grid (a menu a press only closes, edit mode) holds this marker on `<html>` while it is open, and a dialog a press has just closed holds it for a double click's second press.
// The value counts the holders, so two open layers do not clear each other's marker, and it lives on the page so every script's copy of this module shares it.
// A listener that would act on that press stands down while the marker is present, whatever its value.
const PRESS_CLAIM_ATTRIBUTE = 'data-sudokupad-scripts-press-claimed'

const pressClaimCount = () => Number(document.documentElement.getAttribute(PRESS_CLAIM_ATTRIBUTE)) || 0

const pressIsClaimed = () => document.documentElement.getAttribute(PRESS_CLAIM_ATTRIBUTE) !== null

function claimPress () {
  document.documentElement.setAttribute(PRESS_CLAIM_ATTRIBUTE, String(pressClaimCount() + 1))
  let held = true
  return () => {
    if (!held) return
    held = false
    const left = pressClaimCount() - 1
    if (left > 0) document.documentElement.setAttribute(PRESS_CLAIM_ATTRIBUTE, String(left))
    else document.documentElement.removeAttribute(PRESS_CLAIM_ATTRIBUTE)
  }
}
