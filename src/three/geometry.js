// One oval curve drives the whole stadium. `s` runs 0..1 around it (0 east, .25 south,
// .5 west, .75 north) and `v` is the distance outward from the inner wall, in metres.
const A = 51
const B = 83
const POWER = 2.3
const SAMPLES = 720

function raw(t) {
  const c = Math.cos(t)
  const s = Math.sin(t)
  return [A * Math.sign(c) * Math.abs(c) ** (2 / POWER), B * Math.sign(s) * Math.abs(s) ** (2 / POWER)]
}

// Resample by arc length so that equal steps in `s` are equal distances.
const { table, perimeter } = (() => {
  const dense = Array.from({ length: 4001 }, (_, i) => raw((i / 4000) * Math.PI * 2))
  const total = [0]
  for (let i = 1; i < dense.length; i += 1) total.push(total[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]))
  const length = total[total.length - 1]
  let j = 0
  const points = Array.from({ length: SAMPLES }, (_, i) => {
    const goal = (i / SAMPLES) * length
    while (total[j + 1] < goal) j += 1
    const f = (goal - total[j]) / (total[j + 1] - total[j])
    return [dense[j][0] + (dense[j + 1][0] - dense[j][0]) * f, dense[j][1] + (dense[j + 1][1] - dense[j][1]) * f]
  })
  const rows = points.map((p, i) => {
    const a = points[(i + SAMPLES - 1) % SAMPLES]
    const b = points[(i + 1) % SAMPLES]
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const d = Math.hypot(dx, dz)
    return [p[0], p[1], dz / d, -dx / d] // position and outward normal
  })
  return { table: rows, perimeter: length }
})()

export const lengthAt = (v) => perimeter + Math.PI * 2 * v

/** Returns { point: [x, y, z], normal: [nx, nz], yaw } for a place on the ring. */
export function at(s, v, y = 0) {
  const f = (((s % 1) + 1) % 1) * SAMPLES
  const i = Math.floor(f)
  const k = f - i
  const a = table[i % SAMPLES]
  const b = table[(i + 1) % SAMPLES]
  const mix = (n) => a[n] + (b[n] - a[n]) * k
  const nx = mix(2)
  const nz = mix(3)
  return { point: [mix(0) + nx * v, y, mix(1) + nz * v], normal: [nx, nz], yaw: Math.atan2(nx, nz) }
}

export const p = (s, v, y) => at(s, v, y).point

export const TIERS = {
  L: { name: 'Lower tier', rows: 14, v0: 0, y0: 1.6, depth: 0.95, rise: 0.48, price: 1 },
  M: { name: 'VIP tier', rows: 7, v0: 17, y0: 10.5, depth: 1, rise: 0.55, price: 2 },
  U: { name: 'Upper tier', rows: 12, v0: 23, y0: 18, depth: 0.9, rise: 0.7, price: 0.7 },
}

// Sixteen sections, four to a stand.
export const SECTIONS = ['east', 'south', 'west', 'north'].flatMap((stand, i) =>
  Array.from({ length: 4 }, (_, k) => {
    const start = -0.125 + i * 0.25 + k / 16
    return { id: `${stand[0].toUpperCase()}${k + 1}`, stand, start, end: start + 1 / 16, mid: start + 1 / 32 }
  }),
)

export const BLOCKS = SECTIONS.flatMap((section) =>
  Object.keys(TIERS).map((tier) => ({ key: `${section.id}-${tier}`, section, tier })),
)
export const getBlock = (key) => BLOCKS.find((b) => b.key === key)

export const SEAT_SPACING = 0.78
const AISLE = 1.5

function layoutBlock({ section, tier }) {
  const { rows, v0, y0, depth, rise } = TIERS[tier]
  const seats = []
  for (let r = 0; r < rows; r += 1) {
    const v = v0 + r * depth + 0.55
    const circumference = lengthAt(v)
    const usable = circumference / 16 - AISLE
    const count = Math.floor(usable / SEAT_SPACING)
    const margin = AISLE / 2 + (usable - count * SEAT_SPACING) / 2
    let number = 0
    for (let i = 0; i < count; i += 1) {
      const s = section.start + (margin + (i + 0.5) * SEAT_SPACING) / circumference
      const { point, yaw } = at(s, v, y0 + r * rise)
      // Leave room for the players' tunnel in the middle of the west side.
      if (tier === 'L' && r < 4 && point[0] < 0 && Math.abs(point[2]) < 5) continue
      number += 1
      seats.push({ id: `${r + 1}-${number}`, row: r + 1, number, position: point, yaw, s })
    }
  }
  return seats
}

// Seat coordinates are computed once and shared by rendering, booking and the camera.
export const SEATS = Object.fromEntries(BLOCKS.map((b) => [b.key, layoutBlock(b)]))
