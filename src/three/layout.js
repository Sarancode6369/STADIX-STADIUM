// Pitch size and camera positions.
import { SEATS, TIERS, at, getBlock, lengthAt } from './geometry.js'

export const PITCH = { width: 68, length: 105 }

export const VIEWS = [
  { id: 'aerial', label: 'Aerial' },
  { id: 'roof', label: 'Roof' },
  { id: 'entrance', label: 'Entrance' },
  { id: 'pitch', label: 'Pitch level' },
  { id: 'closeup', label: 'Seating' },
  { id: 'spectator', label: 'Spectator' },
]

const FOV = (40 * Math.PI) / 180

function orbit(target, azimuth, elevation, distance) {
  return [
    target[0] + distance * Math.cos(elevation) * Math.sin(azimuth),
    target[1] + distance * Math.sin(elevation),
    target[2] + distance * Math.cos(elevation) * Math.cos(azimuth),
    ...target,
  ]
}

/** Camera position and target for each view, adjusted for narrow screens. */
export function cameraPose(mode, view, blockKey, aspect) {
  const hfov = 2 * Math.atan(Math.tan(FOV / 2) * aspect)
  const fit = (width, height) => Math.max(width / 2 / Math.tan(hfov / 2), height / 2 / Math.tan(FOV / 2))

  if (mode !== 'overview') {
    const { section, tier } = getBlock(blockKey)
    const t = TIERS[tier]
    const depth = t.rows * t.depth
    const v = t.v0 + depth / 2
    const target = at(section.mid, v, t.y0 + (t.rows * t.rise) / 2)
    const facing = target.yaw + Math.PI
    const width = lengthAt(v) / 16
    if (mode === 'seats') return orbit(target.point, facing, 0.78, Math.min(fit(width + 4, depth + 6), 95))
    return orbit(target.point, facing, 0.62, Math.min(fit(width * 2.2, 36), 200))
  }

  switch (view) {
    case 'roof':
      return orbit([0, 12, 0], -0.95, 0.46, Math.min(fit(255, 140), 620))
    case 'entrance':
      return [46, 12, 205, 0, 13, 112]
    case 'pitch':
      return [16, 2.4, 46, -6, 10, -22]
    case 'closeup': {
      const target = at(0.56, 8, 6).point
      return orbit(target, at(0.56, 8).yaw + Math.PI - 0.5, 0.32, 27)
    }
    case 'spectator': {
      // Front row of the VIP tier: an unobstructed seat beside the halfway line.
      const seats = SEATS['E3-M'].filter((s) => s.row === 1)
      const seat = seats[Math.floor(seats.length / 4)]
      const eye = [seat.position[0], seat.position[1] + 1.35, seat.position[2]]
      const length = Math.hypot(eye[0], eye[2])
      return [...eye, eye[0] - (eye[0] / length) * 9, eye[1] - 2.1, eye[2] - (eye[2] / length) * 9]
    }
    default:
      return orbit([0, 2, 24], 0.1, 0.8, Math.min(fit(262, 232) * 1.14, 680))
  }
}
