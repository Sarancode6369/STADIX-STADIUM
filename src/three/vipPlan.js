// The glass boxes of the west (main) stand, between the last VIP-tier row and the upper tier.
import { at, lengthAt } from './geometry.js'

export const VIP = {
  from: 0.375, // the whole west stand
  to: 0.625,
  count: 16,
  front: 24.1, // metres out from the inner wall; the last row of seats is at 23.55
  back: 27,
  floor: 14.6,
  ceiling: 16.95,
}
export const BOX_WIDTH = (lengthAt(VIP.front) * (VIP.to - VIP.from)) / VIP.count

/** Where the middle of box `i` is along the ring. */
export const boxAt = (i) => VIP.from + ((i + 0.5) * (VIP.to - VIP.from)) / VIP.count

/** A point inside box `i`: `x` along the glass, `z` back from it, `y` above the floor. */
export function inBox(i, x, y, z) {
  const s = boxAt(i) + x / lengthAt(VIP.front)
  return at(s, VIP.front + z, VIP.floor + y)
}

export const CHAIRS = [-3.45, -2.1, -0.75, 0.6]
export const CHAIR_Z = 0.85
export const SOFA = { x: 2.75, z: 2.3 }
