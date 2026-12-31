// The main entrance and fan zone, in world metres. The gate faces +z; the inner wall is at z = 0 + B.
import { p } from '../geometry.js'

export const BASE = p(0.25, 0)[2] // z of the inner wall on the main axis

/** The glass hall in front of the south stand: distances are metres out from the inner wall. */
export const HALL = { front: 43.2, back: 40.6, half: 15, height: 13.6 }

/** Is a spot on the facade behind the glass hall? (Facade details there are left out.) */
export const behindHall = ([x, , z], margin = 1) => z > 60 && Math.abs(x) < HALL.half + margin

// Two plazas, one either side of the roundabout, between the ring road and the car parks.
// Outlines are [x, z] for the side with positive x; the other side is its mirror image.
export const PLAZA = [[24, 169], [39, 169], [43, 183], [47, 196], [58, 231], [17, 231], [17, 209], [25, 196], [28.5, 183]]

export const SIDES = [1, -1]
export const FOUNTAINS = SIDES.map((side) => [side * 31.5, 197])
export const inPlaza = (x, z, margin = 0) => z > 167 - margin && z < 232 + margin && Math.abs(x) > 16 - margin && Math.abs(x) < 26 + (z - 124) * 0.32 + margin

const flat = (s, v) => {
  const [x, , z] = p(s, v, 0)
  return [x, z]
}

/** Pedestrian routes as lists of [x, z]. `paved` ones get new paving; the rest use existing walks. */
export function walkways() {
  const routes = []
  for (const side of SIDES) {
    const s = (offset) => 0.25 - side * offset // side +1 is the positive-x side
    const x = (v) => side * v
    // Plaza, along the outer pavement, over the zebra, along the forecourt to the doors.
    routes.push({
      id: `gate${side}`,
      points: [[x(33), 186], [x(30), 171], flat(s(0.028), 82), flat(s(0.045), 82), flat(s(0.045), 60), flat(s(0.045), 44), flat(s(0.024), 43.4), [x(6), BASE + 45]],
    })
    // From two aisles of the car park into the plaza, and from the park to the outer pavement.
    for (const v of [106.5, 119.5]) routes.push({ id: `park${side}-${v}`, paved: true, points: [flat(s(0.062), v), flat(s(0.038), v), [x(36), v === 106.5 ? 189 : 205]] })
    routes.push({ id: `verge${side}`, paved: true, points: [flat(s(0.05), 97), flat(s(0.045), 88), flat(s(0.045), 82)] })
    // A round of the plaza.
    routes.push({ id: `plaza${side}`, paved: true, points: [[x(33), 180], [x(32), 190], [x(38), 204], [x(34), 222], [x(22), 227], [x(21), 212], [x(30), 205], [x(38), 196], [x(34), 181]] })
  }
  return routes
}
