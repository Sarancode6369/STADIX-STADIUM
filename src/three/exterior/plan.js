// The site plan, in the stadium's own coordinates: `s` runs round the oval (0 east, .25 south,
// .5 west, .75 north) and `v` is metres out from the inner wall. One place to move a road.
import { at, lengthAt } from '../geometry.js'
import { inPlaza } from '../fanzone/plan.js'

export const BANDS = {
  plaza: [39, 46],
  access: [46, 54], // drop-off, VIP and service vehicles
  verge: [54, 58],
  walkIn: [58, 62],
  ring: [62, 80], // two lanes each way
  walkOut: [80, 84],
  lawn: [84, 91],
}
export const RING_MID = (BANDS.ring[0] + BANDS.ring[1]) / 2

// Avenues leaving the ring. The south one is the main entrance, with its roundabout.
export const AVENUES = [
  { s: 0.25, width: 22, main: true },
  { s: 0.75, width: 14 },
  { s: 0.6, width: 14 },
  { s: 0.9, width: 14 },
]
export const ROUNDABOUT = { z: at(0.25, BANDS.ring[1] + 20).point[2], outer: 25, island: 12 }

// Parking lots: an arc of the oval, outside the lawn.
export const LOTS = [
  { from: 0.285, to: 0.435, v: 96, rows: 3 },
  { from: 0.065, to: 0.215, v: 96, rows: 3 },
  { from: 0.455, to: 0.565, v: 96, rows: 2, buses: true },
  { from: 0.935, to: 1.045, v: 96, rows: 2 },
]
export const ROW_PITCH = 13

/** Half the width of an avenue as a share of the ring at distance v. */
export const halfSpan = (avenue, v, extra = 0) => (avenue.width / 2 + extra) / lengthAt(v)

/** The stretches of the ring between avenues, so kerbs and walks leave the junctions open. */
export function between(v, extra = 1) {
  const cuts = [...AVENUES].sort((a, b) => a.s - b.s)
  return cuts.map((a, i) => {
    const next = cuts[(i + 1) % cuts.length]
    const from = a.s + halfSpan(a, v, extra)
    let to = next.s - halfSpan(next, v, extra)
    if (to < from) to += 1
    return { from, to }
  })
}

/** An avenue as a straight line from the ring outwards: point(distance, sideways). */
export function avenueLine(avenue) {
  const { point, normal, yaw } = at(avenue.s, BANDS.ring[1])
  const [nx, nz] = normal
  return {
    yaw,
    point: (d, side = 0, y = 0) => [point[0] + nx * d - nz * side, y, point[2] + nz * d + nx * side],
    /** Is a place (x, z) on this avenue or within `margin` of it? */
    covers: (x, z, margin) => {
      const along = (x - point[0]) * nx + (z - point[2]) * nz
      const across = -(x - point[0]) * nz + (z - point[2]) * nx
      return along > -6 && Math.abs(across) < avenue.width / 2 + margin
    },
  }
}

const LINES = AVENUES.map(avenueLine)

/** How far (x, z) is outside the inner wall oval, roughly. */
function ringDistance(x, z) {
  let best = Infinity
  for (let i = 0; i < 144; i += 1) {
    const { point } = at(i / 144, 0)
    best = Math.min(best, Math.hypot(x - point[0], z - point[2]))
  }
  return best
}

/** True where nothing is paved, so trees and buildings can stand there. */
export function isOpenGround(x, z, margin = 4) {
  if (inPlaza(x, z, margin)) return false
  if (LINES.some((line) => line.covers(x, z, margin))) return false
  if (Math.hypot(x, z - ROUNDABOUT.z) < ROUNDABOUT.outer + margin) return false
  const v = ringDistance(x, z)
  if (v < BANDS.lawn[1] + margin) return false
  const s = ((Math.atan2(z / 1.45, x) / (Math.PI * 2)) % 1 + 1) % 1
  return !LOTS.some((lot) => {
    const inArc = (s > lot.from - 0.012 && s < lot.to + 0.012) || (s + 1 > lot.from - 0.012 && s + 1 < lot.to + 0.012)
    return inArc && v < lot.v + lot.rows * ROW_PITCH + margin
  })
}
