import { useMemo } from 'react'
import { IcosahedronGeometry } from 'three'
import { at, p } from '../geometry.js'
import { Boxes, Strip, beam } from '../shapes.jsx'
import { Pools, Shadows } from './GroundLight.jsx'
import { inPlaza } from '../fanzone/plan.js'
import { AVENUES, BANDS, ROUNDABOUT, avenueLine, between, halfSpan, isOpenGround } from './plan.js'

const GREENS = ['#2c5a33', '#3a6c3a', '#24502f', '#47743a']

function plant(compact) {
  let seed = 42
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const crowns = []
  const trunks = []
  const shrubs = []
  const poles = []
  const heads = []
  const pools = []
  const feet = [] // soft shadows where the posts meet the ground
  const redPools = []
  const bollards = []
  const flagPoles = []
  const flags = []
  const tree = (x, z, size) => {
    crowns.push({ position: [x, 1.8 + size / 2, z], size: [size, size * 1.1, size], yaw: random() * 3, color: GREENS[Math.floor(random() * 4)] })
    trunks.push({ position: [x, 1, z], size: [0.35, 2, 0.35] })
  }
  const clear = (s, v, extra) => !AVENUES.some((a) => Math.abs(((s - a.s + 1.5) % 1) - 0.5) < halfSpan(a, v, extra))

  // Avenue of trees round the lawn, shrubs on the inner verge.
  const count = compact ? 70 : 140
  for (let i = 0; i < count; i += 1) {
    const s = (i + 0.3) / count
    if (!clear(s, 87, 7) || Math.abs(s - 0.25) < 0.055) continue
    const [x, , z] = p(s, 87 + random() * 1.5, 0)
    tree(x, z, 2.2 + random() * 1.4)
  }
  for (let i = 0; i < 190; i += 1) {
    const s = i / 190
    if (!clear(s, 56, 6) || [0.08, 0.205, 0.295, 0.42, 0.57, 0.66, 0.84, 0.93].some((c) => Math.abs(s - c) < 0.008)) continue
    shrubs.push({ position: p(s, 56, 0.35), size: [1.5, 0.9, 1.5], yaw: random() * 3, color: GREENS[Math.floor(random() * 4)] })
  }
  // Street lights on both sides of the ring, and down every avenue.
  const lamp = (x, z, dx, dz) => {
    poles.push(beam([x, 0, z], [x, 7, z], 0.24), beam([x, 7, z], [x + dx * 2, 7.2, z + dz * 2], 0.16))
    heads.push({ position: [x + dx * 2.1, 7.1, z + dz * 2.1], size: [0.9, 0.28, 0.9] })
    pools.push({ x: x + dx * 3.4, y: -0.02, z: z + dz * 3.4, w: 19 })
    feet.push({ x: x + 0.5, y: 0.14, z: z + 0.5, w: 1.9 })
  }
  for (const [v, inward, n] of [[BANDS.walkOut[0] + 1.5, -1, 44], [BANDS.walkIn[1] - 1.2, 1, 32]]) {
    for (let i = 0; i < n; i += 1) {
      const s = (i + 0.5) / n
      if (!clear(s, v, 3)) continue
      const { point, normal } = at(s, v)
      lamp(point[0], point[2], normal[0] * inward, normal[1] * inward)
    }
  }
  for (const avenue of AVENUES) {
    const line = avenueLine(avenue)
    const start = avenue.main ? ROUNDABOUT.z - line.point(0)[2] + ROUNDABOUT.outer + 6 : 18
    for (let d = start; d < 325; d += compact ? 34 : 22) {
      if (d > 225) {
        // Past the planting, lamps only.
        for (const side of [-1, 1]) {
          const [x, , z] = line.point(d, side * (avenue.width / 2 + 1.4))
          const [ix, , iz] = line.point(d, side * (avenue.width / 2 - 0.6))
          lamp(x, z, ix - x, iz - z)
        }
        continue
      }
      for (const side of [-1, 1]) {
        const [x, , z] = line.point(d, side * (avenue.width / 2 + 1.4))
        const [ix, , iz] = line.point(d, side * (avenue.width / 2 - 0.6))
        lamp(x, z, ix - x, iz - z)
        const [tx, , tz] = line.point(d + 11, side * (avenue.width / 2 + 6))
        const size = 2.4 + random()
        if (!inPlaza(tx, tz, 1)) tree(tx, tz, size)
      }
    }
  }
  // Lamps round the outside of the roundabout, clear of the avenue and the walk to the gate.
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12
    if (Math.abs(Math.cos(a)) < 0.5) continue
    const r = ROUNDABOUT.outer + 1.2
    lamp(Math.cos(a) * r, ROUNDABOUT.z + Math.sin(a) * r, -Math.cos(a), -Math.sin(a))
  }
  // Red light where the avenues meet the ring, and around the entrance roundabout.
  for (const avenue of AVENUES) {
    const [x, , z] = avenueLine(avenue).point(3)
    redPools.push({ x, y: -0.015, z, w: avenue.main ? 34 : 24 })
  }
  redPools.push({ x: 0, y: -0.015, z: ROUNDABOUT.z, w: ROUNDABOUT.outer * 2.3 })
  // Low white lamps lining the pedestrian plaza.
  for (let i = 0; i < 120; i += 1) {
    const s = i / 120
    if (Math.abs(s - 0.25) < 0.02) continue
    bollards.push({ position: p(s, 45.6, 0.45), size: [0.22, 0.9, 0.22] })
  }
  // Woodland beyond the paving.
  const wanted = compact ? 260 : 900
  for (let tries = 0; tries < wanted * 4 && crowns.length < wanted + count; tries += 1) {
    const a = random() * Math.PI * 2
    const r = 0.62 + random() * 0.55
    const x = Math.cos(a) * 205 * r
    const z = Math.sin(a) * 265 * r
    if (isOpenGround(x, z)) tree(x, z, 2.6 + random() * 2.6)
  }
  // Flag poles in STADIX red along the main approach.
  const main = avenueLine(AVENUES[0])
  const gate = p(0.25, BANDS.plaza[1])[2]
  const spots = []
  for (let i = 0; i < 4; i += 1) spots.push([-10, gate - 3 + i * 1.5], [10, gate - 3 + i * 1.5])
  for (let d = 60; d < 130; d += 12) for (const side of [-13.5, 13.5]) spots.push([main.point(d, side)[0], main.point(d, side)[2]])
  for (const [x, z] of spots) {
    flagPoles.push({ position: [x, 3, z], size: [0.16, 6, 0.16] })
    flags.push({ position: [x + 0.55, 5.1, z], size: [1, 1.6, 0.08] })
  }
  return { crowns, trunks, shrubs, poles, heads, pools, feet, redPools, bollards, flagPoles, flags }
}

export default function Landscape({ compact, night }) {
  const items = useMemo(() => plant(compact), [compact])
  const crown = useMemo(() => new IcosahedronGeometry(0.62, 1), [])
  const lawns = useMemo(() => [
    [BANDS.verge[0], -0.08, BANDS.verge[1], -0.08],
    ...between(BANDS.lawn[0], 2).map((o) => [BANDS.lawn[0], -0.12, BANDS.lawn[1], -0.12, { ...o, segments: 96 }]),
  ], [])
  return (
    <group name="landscape">
      {lawns.map((args, i) => <Strip key={i} args={args} color="#3d6e3c" emissive={night ? '#10260f' : '#000000'} />)}
      <Boxes items={items.trunks}>
        <meshStandardMaterial color="#4a382a" />
      </Boxes>
      <Boxes items={items.crowns} cast>
        <primitive object={crown} attach="geometry" />
        <meshStandardMaterial roughness={0.95} flatShading emissive={night ? '#0c1c0e' : '#000000'} />
      </Boxes>
      <Boxes items={items.shrubs}>
        <primitive object={crown} attach="geometry" />
        <meshStandardMaterial roughness={0.95} flatShading emissive={night ? '#0c1c0e' : '#000000'} />
      </Boxes>
      <Boxes items={items.poles}>
        <meshStandardMaterial color="#59606e" metalness={0.7} roughness={0.4} />
      </Boxes>
      <Boxes items={items.heads}>
        <meshBasicMaterial color={night ? '#f2f6ff' : '#cfd3da'} toneMapped={false} />
      </Boxes>
      <Shadows items={items.feet} />
      <Boxes items={items.bollards}>
        <meshBasicMaterial color={night ? '#dfe8ff' : '#8a909b'} />
      </Boxes>
      {night && (
        <>
          <Pools items={items.pools} color="#dfe8ff" opacity={0.3} />
          <Pools items={items.redPools} color="#ff1d28" opacity={0.17} />
        </>
      )}
      <Boxes items={items.flagPoles}>
        <meshStandardMaterial color="#aab0ba" metalness={0.8} roughness={0.3} />
      </Boxes>
      <Boxes items={items.flags}>
        <meshStandardMaterial color="#e50914" emissive="#3a0307" />
      </Boxes>
    </group>
  )
}
