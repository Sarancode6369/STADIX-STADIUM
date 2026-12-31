import { useMemo } from 'react'
import { BoxGeometry, DoubleSide } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { at, lengthAt, p } from '../geometry.js'
import { Boxes, Strip } from '../shapes.jsx'
import { BANDS, LOTS, ROW_PITCH } from './plan.js'
import { Pools, Shadows } from './GroundLight.jsx'

const PAINT = ['#d7dae0', '#8d95a5', '#23293a', '#7d1f26', '#eef0f3', '#3b4a63', '#101115']
const BAY = 3
const COACH = 4.6

function park(compact) {
  let seed = 91
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const lines = []
  const bodies = []
  const cabins = []
  const lamps = []
  const car = (s, v, yaw, color) => {
    const [x, , z] = p(s, v, 0)
    bodies.push({ position: [x, 0.55, z], size: [1.85, 0.75, 4.3], yaw, color })
    cabins.push({ position: [x, 1.15, z], size: [1.65, 0.55, 2.2], yaw })
  }
  const coach = (s, v, yaw, color) => {
    const [x, , z] = p(s, v, 0)
    bodies.push({ position: [x, 1.75, z], size: [2.7, 2.9, 10.5], yaw, color })
    cabins.push({ position: [x, 2.65, z], size: [2.76, 0.8, 9.6], yaw })
  }

  for (const lot of LOTS) {
    for (let row = 0; row < lot.rows; row += 1) {
      const v = lot.v + row * ROW_PITCH + 4
      const bay = lot.buses ? COACH : BAY
      const count = Math.floor(((lot.to - lot.from) * lengthAt(v)) / bay)
      for (let i = 0; i <= count; i += 1) {
        const s = lot.from + (i / count) * (lot.to - lot.from)
        lines.push({ position: p(s, v, -0.08), size: [0.14, 0.03, lot.buses ? 11.5 : 5.4], yaw: at(s, v).yaw })
        if (i === count || random() < (compact ? 0.55 : 0.3)) continue
        const mid = lot.from + ((i + 0.5) / count) * (lot.to - lot.from)
        const yaw = at(mid, v).yaw
        if (lot.buses) coach(mid, v, yaw, random() < 0.7 ? '#e9ebef' : '#b30c15')
        else car(mid, v + (random() - 0.5) * 0.4, yaw, PAINT[Math.floor(random() * PAINT.length)])
      }
      // Evenly spaced along the lane behind each row, about every 17 metres.
      const posts = Math.max(3, Math.round(((lot.to - lot.from) * lengthAt(v)) / 17))
      for (let i = 0; i < posts; i += 1) lamps.push(p(lot.from + ((i + 0.5) / posts) * (lot.to - lot.from), v + 6.5, 0))
    }
  }
  // Traffic on the move, stopped where it stands, and arrivals at the drop-off.
  for (let i = 0; i < (compact ? 14 : 30); i += 1) {
    const s = random()
    const lane = [BANDS.ring[0] + 2.6, BANDS.ring[0] + 6.6, BANDS.ring[1] - 6.6, BANDS.ring[1] - 2.6][i % 4]
    car(s, lane, at(s, lane).yaw + Math.PI / 2, PAINT[Math.floor(random() * PAINT.length)])
  }
  for (const s of [0.485, 0.505, 0.522]) car(s, 49, at(s, 0).yaw + Math.PI / 2, '#101115') // VIP
  for (const s of [0.985, 0.022]) coach(s, 49.5, at(s, 0).yaw + Math.PI / 2, '#3b4150') // service
  return { lines, bodies, cabins, lamps }
}

export default function Parking({ compact, night }) {
  const lot = useMemo(() => park(compact), [compact])
  const surfaces = useMemo(() => LOTS.map((l) => [l.v - 4, -0.14, l.v + l.rows * ROW_PITCH - 1, -0.14, { from: l.from - 0.006, to: l.to + 0.006, segments: 48 }]), [])
  // One shared box, rounded off at the edges enough to read as bodywork from above.
  const light = useMemo(() => ({
    pools: lot.lamps.map(([x, , z]) => ({ x, y: -0.06, z, w: 21 })),
    // A soft shadow under every vehicle and post, so they sit on the ground.
    shade: [
      ...lot.bodies.map(({ position: [x, , z], size: [w, , d], yaw }) => ({ x: x + 0.3, y: -0.07, z: z + 0.3, w: w * 1.9, d: d * 1.45, yaw })),
      ...lot.lamps.map(([x, , z]) => ({ x: x + 0.5, y: -0.065, z: z + 0.5, w: 1.9 })),
    ],
  }), [lot])
  const shell = useMemo(() => mergeGeometries([new BoxGeometry(1, 0.7, 1).translate(0, -0.15, 0), new BoxGeometry(0.9, 0.3, 0.92).translate(0, 0.35, 0)]), [])
  return (
    <group name="parking">
      {surfaces.map((args, i) => (
        <Strip key={i} args={args} color={night ? '#262932' : '#3a3d45'} emissive={night ? '#12141c' : '#000000'} roughness={0.8} side={DoubleSide} />
      ))}
      <Shadows items={light.shade} />
      {night && <Pools items={light.pools} color="#e4ecff" opacity={0.26} />}
      <Boxes items={lot.lines}>
        <meshBasicMaterial color={night ? '#8f939d' : '#f0f0ea'} />
      </Boxes>
      <Boxes items={lot.bodies}>
        <primitive object={shell} attach="geometry" />
        <meshStandardMaterial metalness={0.35} roughness={0.32} emissive={night ? '#15171d' : '#000000'} />
      </Boxes>
      <Boxes items={lot.cabins}>
        <meshStandardMaterial color="#161c2a" metalness={0.8} roughness={0.15} />
      </Boxes>
      <Boxes items={lot.lamps.map(([x, , z]) => ({ position: [x, 3, z], size: [0.18, 6, 0.18] }))}>
        <meshStandardMaterial color="#59606e" metalness={0.7} roughness={0.4} />
      </Boxes>
      <Boxes items={lot.lamps.map(([x, , z]) => ({ position: [x, 6.1, z], size: [0.9, 0.3, 0.9] }))}>
        <meshBasicMaterial color={night ? '#eef3ff' : '#cfd3da'} toneMapped={false} />
      </Boxes>
    </group>
  )
}
