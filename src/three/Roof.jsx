// Asymmetrical cantilever roof: a deep dark shell over the east side, a lighter sweeping
// shell over the west that arches across the north end, and bare steelwork to the south.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide } from 'three'
import { at, p } from './geometry.js'
import { Boxes, beam, noRaycast, sweep } from './shapes.jsx'

const OUTER = 41

export const SHELLS = [
  { id: 'east', from: -0.27, to: 0.2, depth: 33, base: 30.5, crest: 5, lift: 3.5, color: '#4a525f', seam: '#8a93a3' },
  { id: 'west', from: 0.3, to: 0.83, depth: 26, base: 30, crest: 3, lift: 3, color: '#c3c9d3', seam: '#eef1f6' },
]

// Depth and height of a shell at fraction k of its sweep.
function shape(shell, k) {
  const swell = Math.max(0, Math.sin(Math.PI * k))
  const width = 3 + (shell.depth - 3) * swell ** 0.7
  // The western shell lifts into a crest over the north end.
  const arch = shell.id === 'west' ? 8 * Math.exp(-(((k - 0.83) / 0.16) ** 2)) : 0
  const outerY = shell.base + shell.crest * swell + arch
  return { inner: OUTER - width, width, outerY, innerY: outerY + shell.lift * swell - 1 }
}

// t = 0 at the inner edge, 1 at the outer edge; the panel is gently domed between.
export function surface(shell, k, t, offset = 0) {
  const { inner, width, outerY, innerY } = shape(shell, k)
  return [inner + width * t, innerY + (outerY - innerY) * t + Math.sin(Math.PI * t) * width * 0.09 + offset]
}

function build(shell) {
  const span = shell.to - shell.from
  const s = (k) => shell.from + span * k
  const point = (k, t, offset) => p(s(k), ...surface(shell, k, t, offset))
  const panel = sweep((t, _s, k) => surface(shell, k, t), { from: shell.from, to: shell.to, segments: 110, steps: 10 })
  const seams = []
  const steel = []
  const lamps = []
  const frames = Math.round(span * 56)
  for (let i = 0; i <= frames; i += 1) {
    const k = i / frames
    // Raised seams across the panels.
    for (let j = 0; j < 8; j += 1) seams.push(beam(point(k, j / 8, 0.12), point(k, (j + 1) / 8, 0.12), 0.22))
    // Truss under each rib: bottom chord, posts and diagonals.
    const drop = (t) => -0.6 - 2.6 * Math.sin(Math.PI * t * 0.9)
    for (let j = 0; j < 5; j += 1) {
      const a = j / 5
      const b = (j + 1) / 5
      steel.push(beam(point(k, a, drop(a)), point(k, b, drop(b)), 0.28))
      steel.push(beam(point(k, a, drop(a)), point(k, a, -0.2), 0.16))
      steel.push(beam(point(k, a, drop(a)), point(k, b, -0.2), 0.16))
    }
    // Rear mast and the column beneath it.
    const { outerY } = shape(shell, k)
    steel.push(beam(p(s(k), 37.5, 0), p(s(k), OUTER - 1.5, outerY - 0.8), 0.6))
    steel.push(beam(p(s(k), OUTER + 3, 0), p(s(k), OUTER, outerY - 0.3), 0.45))
  }
  const joints = 64
  for (let i = 0; i < joints; i += 1) {
    for (const t of [0, 0.5, 1]) steel.push(beam(point(i / joints, t, -0.5), point((i + 1) / joints, t, -0.5), 0.35))
  }
  // Floodlights built into the inner edge, grouped in banks.
  const count = Math.round(span * 190)
  for (let i = 1; i < count; i += 1) {
    if (i % 6 === 0) continue
    const k = i / count
    const [v, y] = surface(shell, k, 0, -0.7)
    const { point: position, yaw } = at(s(k), v, y)
    lamps.push({ position, size: [1.15, 0.6, 0.4], yaw })
  }
  const edge = sweep((t, _s, k) => surface(shell, k, 0, t * 0.7 - 0.2), { from: shell.from, to: shell.to, segments: 110 })
  const rim = sweep((t, _s, k) => surface(shell, k, 1, t * 1.1 - 0.9), { from: shell.from, to: shell.to, segments: 110 })
  return { panel, seams, steel, lamps, edge, rim }
}

// Open framework over the south end, between the two shells.
function southFrame() {
  const steel = []
  for (let i = 0; i <= 12; i += 1) {
    const s = 0.18 + (i / 12) * 0.14
    const a = p(s, 24, 30.5)
    const b = p(s, OUTER, 31)
    steel.push(beam(a, b, 0.4), beam(p(s, 30, 27.6), a, 0.22), beam(p(s, 30, 27.6), b, 0.22))
    steel.push(beam(p(s, 37.5, 0), p(s, OUTER - 1, 31), 0.55))
    if (i < 12) {
      const next = 0.18 + ((i + 1) / 12) * 0.14
      steel.push(beam(a, p(next, 24, 30.5), 0.35), beam(b, p(next, OUTER, 31), 0.35), beam(a, p(next, OUTER, 31), 0.14))
    }
  }
  return steel
}

const block = (e) => e.stopPropagation()

export default function Roof({ faded, night }) {
  const built = useMemo(() => SHELLS.map(build), [])
  const south = useMemo(southFrame, [])
  const materials = useRef(new Set())
  const fade = (m) => m && materials.current.add(m)

  useFrame((_, delta) => {
    materials.current.forEach((m) => {
      const goal = faded ? 0.06 : 1
      m.opacity += (goal - m.opacity) * Math.min(1, delta * 7)
      m.depthWrite = m.opacity > 0.9
    })
  })

  const steelMaterial = <meshStandardMaterial ref={fade} color="#aab2c0" metalness={0.75} roughness={0.35} emissive={night ? '#2c3448' : '#000000'} transparent />

  return (
    <group>
      {SHELLS.map((shell, i) => (
        <group key={shell.id}>
          {/* The panels block clicks so hidden seats are not picked through them. */}
          <mesh geometry={built[i].panel} castShadow receiveShadow onClick={faded ? undefined : block} onPointerMove={faded ? undefined : block}>
            <meshStandardMaterial ref={fade} color={shell.color} metalness={0.55} roughness={0.42} side={DoubleSide} transparent />
          </mesh>
          <mesh geometry={built[i].rim} raycast={noRaycast}>
            <meshStandardMaterial ref={fade} color="#2b313d" metalness={0.7} roughness={0.4} side={DoubleSide} transparent />
          </mesh>
          <mesh geometry={built[i].edge} visible={!faded} raycast={noRaycast}>
            <meshBasicMaterial color={night ? '#f4f8ff' : '#e5e9f0'} side={DoubleSide} toneMapped={!night} />
          </mesh>
          <Boxes items={built[i].seams}>
            <meshStandardMaterial ref={fade} color={shell.seam} metalness={0.6} roughness={0.4} transparent />
          </Boxes>
          <Boxes items={built[i].steel}>{steelMaterial}</Boxes>
          <Boxes items={built[i].lamps} visible={!faded}>
            <meshBasicMaterial color={night ? '#ffffff' : '#9aa3b2'} toneMapped={false} />
          </Boxes>
        </group>
      ))}
      <Boxes items={south}>{steelMaterial}</Boxes>
    </group>
  )
}
