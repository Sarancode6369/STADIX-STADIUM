// STADIX spelled in seats on the open north upper tier.
import { TIERS, lengthAt } from './geometry.js'

const GLYPHS = {
  S: '01111 10000 10000 01110 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100',
  A: '01110 10001 10001 11111 10001 10001 10001',
  D: '11110 10001 10001 10001 10001 10001 11110',
  I: '11111 00100 00100 00100 00100 00100 11111',
  X: '10001 10001 01010 00100 01010 10001 10001',
}
const WORD = [...'STADIX'].map((c) => GLYPHS[c].split(' '))
const PIXEL = 1.9 // metres per letter pixel along the row

function cell(seat) {
  const offset = (seat.s - 0.75) * lengthAt(28) + (WORD.length * 6 - 1) * PIXEL * 0.5
  // Rows 3..9, read from the pitch.
  return [Math.floor(offset / PIXEL), TIERS.U.rows - 3 - seat.row]
}

export function isLetter(seat) {
  const [x, y] = cell(seat)
  return WORD[Math.floor(x / 6)]?.[y]?.[x % 6] === '1'
}

/** The rectangle of seats the word occupies, letters and gaps together. */
export function isLetterBand(seat) {
  const [x, y] = cell(seat)
  return x >= -1 && x < WORD.length * 6 && y >= -1 && y <= 7
}
