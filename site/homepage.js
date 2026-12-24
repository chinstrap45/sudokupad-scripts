/* eslint-env browser */
'use strict'
// Links to a script's old place on this page, from penpa-edit's Settings and from installed copies of Puzzle History.
const MOVED = ['#puzzle-history', '#penpa-redirect']
if (MOVED.includes(location.hash)) location.replace(`${location.hash.slice(1)}.html`)

const compare = document.querySelector('.compare')
const divider = compare.querySelector('input')
divider.addEventListener('input', () => compare.style.setProperty('--at', `${divider.value}%`))
