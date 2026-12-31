// Concrete structure of the seating bowl: tier steps, walkways, stairs and VIP boxes.
import { useMemo } from 'react'
import { DoubleSide } from 'three'
import { SECTIONS, TIERS, at, lengthAt, p } from './geometry.js'
import { Boxes, Strip, beam, noRaycast, sweep } from './shapes.jsx'
import { VIP } from './vipPlan.js'

// Stepped cross-section of a tier as a list of [v, y] points.
function profile({ rows, v0, y0, depth, rise }) {
  const points = []
  for (let i = 0; i < rows; i += 1) points.push([v0 + i * depth, y0 + i * rise], [v0 + (i + 1) * depth, y0 + i * rise])
  return points
}

function Steps({ tier, under }) {
  const geometries = useMemo(() => {
    const points = profile(tier)
    const treads = points.slice(0, -1).map((a, i) => sweep((t) => [a[0] + (points[i + 1][0] - a[0]) * t, a[1] + (points[i + 1][1] - a[1]) * t]))
    return treads
  }, [tier])
  const last = profile(tier).at(-1)
  return (
    <group>
      {geometries.map((g, i) => (
        <mesh key={i} geometry={g} receiveShadow raycast={noRaycast}>
          <meshStandardMaterial color={i % 2 ? '#6d737c' : '#969ba3'} roughness={0.95} side={DoubleSide} />
        </mesh>
      ))}
      {/* Underside of the tier */}
      <Strip args={[tier.v0, under, last[0], last[1] - 1]} color="#3b404a" />
      <Strip args={[tier.v0, under, tier.v0, tier.y0]} color="#4a505b" />
    </group>
  )
}

const WALL = [0, 0, 0, 1.6]
const WALKWAY = [13.3, 8.3, 17, 8.3]
const WALKWAY_FACE = [13.3, 7.84, 13.3, 8.3]
const VIP_FLOOR = [23.9, 14, 27, 14]
// The west stand has the hospitality boxes instead (see VipBoxes).
const VIP_GLASS = [25.2, 14, 25.2, 16.8, { from: VIP.to, to: 1 + VIP.from, segments: 144 }]
const BACK = [34, 25.7, 34, 27.6]
const BACK_TOP = [34, 27.6, 37, 27.6]

export default function Bowl({ night }) {
  const { stairs, rails, mullions } = useMemo(() => {
    const stairs = []
    const rails = []
    // A flight of steps along every section boundary, in all three tiers.
    for (const section of SECTIONS) {
      for (const tier of Object.values(TIERS)) {
        for (let r = 0; r < tier.rows; r += 1) {
          for (const half of [0, 1]) {
            const v = tier.v0 + (r + half / 2 + 0.25) * tier.depth
            const { point, yaw } = at(section.start, v, tier.y0 + r * tier.rise + (half * tier.rise) / 2 + 0.06)
            stairs.push({ position: point, size: [1.15, 0.12, tier.depth / 2], yaw })
          }
        }
        const top = tier.v0 + tier.rows * tier.depth
        rails.push(beam(p(section.start, tier.v0, tier.y0 + 1), p(section.start, top, tier.y0 + tier.rows * tier.rise + 0.5), 0.08))
      }
    }
    // Guard rails along the walkway and the upper tier front.
    for (let i = 0; i < 160; i += 1) {
      rails.push(beam(p(i / 160, 13.4, 9.4), p((i + 1) / 160, 13.4, 9.4), 0.1))
      rails.push(beam(p(i / 160, 23, 19), p((i + 1) / 160, 23, 19), 0.1))
    }
    const count = Math.floor(lengthAt(25) / 3.2)
    const mullions = Array.from({ length: count }, (_, i) => i / count)
      .filter((s) => s < VIP.from || s > VIP.to)
      .map((s) => {
        const { point, yaw } = at(s, 25.1, 15.4)
        return { position: point, size: [0.18, 2.8, 0.2], yaw }
      })
    return { stairs, rails, mullions }
  }, [])

  return (
    <group>
      <Strip args={WALL} color="#1b2130" />
      <Steps tier={TIERS.L} under={0} />
      <Strip args={WALKWAY} color="#8d929b" />
      <Strip args={WALKWAY_FACE} color="#3c424d" />
      <Strip args={[17, 8.3, 17, 10.5]} color="#10151f" emissive="#f0c58a" glow={night ? 0.18 : 0} />
      <Steps tier={TIERS.M} under={9.6} />
      <Strip args={VIP_FLOOR} color="#565d69" />
      <Strip args={VIP_GLASS} color="#16233a" emissive="#ffd7a0" glow={night ? 0.55 : 0.05} metalness={0.7} roughness={0.15} />
      <Strip args={[23.2, 17, 27, 17]} color="#c4c8d0" />
      <Steps tier={TIERS.U} under={17} />
      <Strip args={BACK} color="#20252f" />
      <Strip args={BACK_TOP} color="#4b515d" />
      <Boxes items={stairs}>
        <meshStandardMaterial color="#c9c4b4" roughness={0.9} />
      </Boxes>
      <Boxes items={rails}>
        <meshStandardMaterial color="#c7ced9" metalness={0.8} roughness={0.3} />
      </Boxes>
      <Boxes items={mullions}>
        <meshStandardMaterial color="#aeb6c4" metalness={0.8} roughness={0.3} />
      </Boxes>
    </group>
  )
}
