// The grand glass entrance on the south side: a lit two-storey hall, doors, ticket gates and the name.
import { useEffect, useLayoutEffect, useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import { AddOperation, AdditiveBlending, DoubleSide, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'
import logo from '../../assets/stadix-logo-cutout.png'
import Optional from '../../components/Optional.jsx'
import { Boxes, beam, noRaycast } from '../shapes.jsx'
import { useCanvasTexture } from '../textures.js'
import { useSurroundingsMap } from '../nightTextures.js'
import { Pools, Shadows } from '../exterior/GroundLight.jsx'
import { panel, words } from './canvas.js'
import { BASE, HALL } from './plan.js'

const { front, back, half, height } = HALL
const F = BASE + front
const K = BASE + back
const DOORS = [-10.5, -7.5, -4.5, -1.5, 1.5, 4.5, 7.5, 10.5]
const box = (x, y, z, w, h, d, yaw) => ({ position: [x, y, z], size: [w, h, d], yaw })

function drawSign(ctx, w, h) {
  panel(ctx, w, h, '#180a0f', '#08080c')
  ctx.shadowColor = '#ffffff'
  ctx.shadowBlur = 18
  words(ctx, 'STADIX STADIUM', w * 0.56, h * 0.46, h * 0.46, '#ffffff', w * 0.74)
  ctx.shadowBlur = 0
  words(ctx, 'MAIN ENTRANCE', w * 0.56, h * 0.82, h * 0.15, '#ff4a52', w * 0.7, 700)
}

/** The far wall of the hall, seen through the glass. */
function drawHall(ctx, w, h) {
  panel(ctx, w, h, '#b9946c', '#4a2d1e')
  ctx.fillStyle = 'rgba(60,30,14,0.3)'
  for (let x = 0; x < w; x += 30) ctx.fillRect(x, 0, 7, h)
  // Gate portals at ground level, a club lounge above.
  for (let i = 0; i < 5; i += 1) {
    const x = w * (0.1 + i * 0.2)
    ctx.fillStyle = '#1d1116'
    ctx.fillRect(x - 62, h * 0.66, 124, h * 0.34)
    ctx.fillStyle = '#c4101a'
    ctx.fillRect(x - 70, h * 0.57, 140, h * 0.085)
    words(ctx, `GATE ${'ABCDE'[i]}`, x, h * 0.615, h * 0.055, '#ffffff', 130)
    ctx.fillStyle = '#2a1a14'
    ctx.fillRect(x - 80, h * 0.17, 160, h * 0.19)
    ctx.fillStyle = '#ffdca8'
    for (let k = 0; k < 4; k += 1) ctx.fillRect(x - 68 + k * 36, h * 0.2, 26, h * 0.12)
  }
  words(ctx, 'WELCOME TO STADIX STADIUM', w / 2, h * 0.47, h * 0.095, '#fff4e2', w * 0.8)
}

const clearLogo = () => useLoader.clear(TextureLoader, logo)

function Logo({ x }) {
  const map = useLoader(TextureLoader, logo)
  const { width, height: h } = map.image
  return (
    <mesh position={[x, height + 2.55, F + 0.47]} raycast={noRaycast}>
      <planeGeometry args={[(3.3 * width) / h, 3.3]} />
      <meshBasicMaterial map={map} map-colorSpace={SRGBColorSpace} transparent toneMapped={false} />
    </mesh>
  )
}

function build() {
  const frames = [] // mullions, transoms, door and canopy steelwork
  const white = []
  const red = []
  const doors = []
  const gates = []
  const screens = [] // ticket readers
  const columns = []
  // Curtain wall: posts every 2.5 m, transoms at each floor line.
  for (let x = -half; x <= half + 0.01; x += 2.5) {
    frames.push(box(x, height / 2, F, 0.14, height, 0.22))
  }
  for (const y of [0.12, 3.6, 5.3, 9.4, height]) frames.push(box(0, y, F, half * 2 + 0.2, 0.16, 0.26))
  for (const side of [-1, 1]) {
    for (let z = K; z <= F; z += (F - K) / 2) frames.push(box(side * half, height / 2, z, 0.2, height, 0.14))
    for (const y of [5.3, 9.4, height]) frames.push(box(side * half, y, (F + K) / 2, 0.24, 0.16, F - K))
    red.push(box(side * (half + 0.16), height / 2, F + 0.16, 0.16, height, 0.16))
    white.push(box(side * (half - 0.35), height / 2, F + 0.16, 0.08, height, 0.06))
  }
  // Eight sliding doors.
  for (const x of DOORS) {
    for (const leaf of [-1, 1]) {
      const open = Math.abs(x) < 5 ? 0.45 : 0
      const at = x + leaf * (0.55 + open)
      doors.push(box(at, 1.6, F + 0.1, 1.02, 3.1, 0.04))
      frames.push(box(at - 0.52, 1.6, F + 0.12, 0.07, 3.15, 0.08), box(at + 0.52, 1.6, F + 0.12, 0.07, 3.15, 0.08))
      frames.push(box(at, 3.16, F + 0.12, 1.1, 0.1, 0.08), box(at + -leaf * 0.36, 1.25, F + 0.16, 0.05, 0.6, 0.05))
    }
    white.push(box(x, 3.42, F + 0.18, 2.2, 0.07, 0.05))
  }
  // Ticket gates: pedestals with a lit reader, and a flap arm between each pair.
  for (let x = -12; x <= 12.01; x += 2) {
    const z = F + 1.6
    gates.push(box(x, 0.55, z, 0.34, 1.1, 1.3))
    screens.push({ ...box(x, 1.13, z + 0.2, 0.26, 0.04, 0.5), color: '#35e58a' })
    screens.push({ ...box(x, 0.9, z + 0.67, 0.18, 0.24, 0.04), color: '#bfe0ff' })
    if (x < 12) frames.push(box(x + 0.55, 0.85, z, 0.72, 0.09, 0.05), box(x + 1.45, 0.85, z, 0.72, 0.09, 0.05))
  }
  // Canopy over the gates, on slim columns, edged in light.
  const lip = F + 4.3
  white.push(box(0, 5.34, lip, 32.4, 0.12, 0.1))
  red.push(box(0, 4.72, lip, 32.4, 0.12, 0.1))
  for (const side of [-1, 1]) {
    white.push(box(side * 16.2, 5.34, F + 2.2, 0.1, 0.12, 4.3))
    red.push(box(side * 16.2, 4.72, F + 2.2, 0.1, 0.12, 4.3))
    columns.push(beam([side * 14.6, 0, F + 3.4], [side * 14.6, 4.7, F + 3.4], 0.3), beam([side * 7.5, 5.4, F + 4.1], [side * 7.5, 9.4, F], 0.12))
  }
  for (let x = -13.5; x <= 13.5; x += 3) white.push(box(x, 4.68, F + 2.1, 1.3, 0.04, 0.3))
  // Inside: a balcony, two escalators, ceiling lights.
  const inside = []
  const lamps = []
  inside.push(box(0, 5.5, K + 0.8, half * 2 - 0.6, 0.3, 1.5))
  for (const side of [-1, 1]) {
    inside.push(beam([side * 13.2, 0.1, K + 1], [side * 6.4, 5.5, K + 1], 0.85))
    columns.push(beam([side * 13.2, 1.1, K + 1.45], [side * 6.4, 6.5, K + 1.45], 0.09))
  }
  for (let x = -13; x <= 13; x += 2) columns.push(beam([x, 5.6, K + 1.5], [x, 6.6, K + 1.5], 0.05))
  columns.push(beam([-14.4, 6.6, K + 1.5], [14.4, 6.6, K + 1.5], 0.07))
  for (let x = -12; x <= 12; x += 4) {
    lamps.push(box(x, height - 0.12, (F + K) / 2, 2.4, 0.08, 0.3), box(x + 2, 5.3, K + 0.8, 0.9, 0.05, 0.5))
  }
  return { frames, white, red, doors, gates, screens, columns, inside, lamps }
}

function Glass({ position, size, rotation, envMap, night, order = 2 }) {
  // A faint tint, then the reflections laid over it.
  return (
    <group position={position} rotation={rotation}>
      <mesh raycast={noRaycast} renderOrder={order}>
        <planeGeometry args={size} />
        <meshBasicMaterial color="#9ccaf0" transparent opacity={night ? 0.1 : 0.34} side={DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0, 0.02]} raycast={noRaycast} renderOrder={order + 1}>
        <planeGeometry args={size} />
        {/* Unlit on purpose: the gate lamps would otherwise glare on the panes. */}
        <meshBasicMaterial color="#000000" envMap={envMap} combine={AddOperation} reflectivity={night ? 0.3 : 0.4} transparent blending={AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  )
}

export default function MainEntrance({ night }) {
  const parts = useMemo(build, [])
  const envMap = useSurroundingsMap()
  const sign = useCanvasTexture(1536, 280, drawSign)
  const hall = useCanvasTexture(1536, 512, drawHall)
  const floor = useMemo(() => ({
    pools: [-9, 0, 9].map((x) => ({ x, y: 0.05, z: F + 3.2, w: 13, d: 8 })),
    shade: [{ x: 0, y: 0.02, z: F + 0.4, w: half * 2.6, d: 3 }],
  }), [])
  useLayoutEffect(() => { hall.wrapS = RepeatWrapping }, [hall])
  useEffect(() => () => hall.dispose(), [hall])
  const steel = <meshStandardMaterial color="#c4cad4" metalness={0.92} roughness={0.22} envMap={envMap} envMapIntensity={night ? 1.3 : 0.6} />

  return (
    <group name="main-entrance">
      {/* The hall: floor, lit far wall, roof */}
      <mesh position={[0, 0.06, (F + K) / 2]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
        <planeGeometry args={[half * 2, F - K]} />
        <meshStandardMaterial color="#d9c6a8" emissive="#6d5335" emissiveIntensity={night ? 0.8 : 0.2} roughness={0.2} metalness={0.3} />
      </mesh>
      <mesh position={[0, height / 2, K]} raycast={noRaycast}>
        <planeGeometry args={[half * 2, height]} />
        <meshBasicMaterial map={hall} color={night ? '#ffffff' : '#a9a29a'} toneMapped={false} />
      </mesh>
      <mesh position={[0, height + 0.25, (F + K) / 2]} castShadow raycast={noRaycast}>
        <boxGeometry args={[half * 2 + 0.8, 0.5, F - K + 0.9]} />
        <meshStandardMaterial color="#1c202a" metalness={0.8} roughness={0.35} />
      </mesh>
      {/* Canopy */}
      <mesh position={[0, 5.03, F + 2.15]} castShadow raycast={noRaycast}>
        <boxGeometry args={[32.4, 0.5, 4.3]} />
        <meshStandardMaterial color="#20242f" metalness={0.85} roughness={0.28} envMap={envMap} />
      </mesh>

      <Boxes items={parts.inside}>
        <meshStandardMaterial color="#8d8172" emissive="#4a3a28" emissiveIntensity={night ? 0.9 : 0.2} metalness={0.4} roughness={0.4} />
      </Boxes>
      <Boxes items={parts.frames} cast>{steel}</Boxes>
      <Boxes items={parts.columns}>{steel}</Boxes>
      <Boxes items={parts.gates} cast>
        <meshStandardMaterial color="#2b303c" metalness={0.85} roughness={0.25} envMap={envMap} />
      </Boxes>
      <Boxes items={parts.screens}>
        <meshBasicMaterial toneMapped={false} />
      </Boxes>
      <Boxes items={parts.lamps}>
        <meshBasicMaterial color={night ? '#fff1d6' : '#d8d2c6'} toneMapped={false} />
      </Boxes>
      <Boxes items={parts.white}>
        <meshBasicMaterial color={night ? '#f2f7ff' : '#c9ced8'} toneMapped={false} />
      </Boxes>
      <Boxes items={parts.red}>
        <meshBasicMaterial color={night ? '#ff1f2b' : '#96232a'} toneMapped={false} />
      </Boxes>

      {parts.doors.map((d) => <Glass key={d.position.join()} position={d.position} size={[d.size[0], d.size[1]]} envMap={envMap} night={night} />)}
      <Glass position={[0, (height + 3.6) / 2, F]} size={[half * 2, height - 3.6]} envMap={envMap} night={night} />
      {[-1, 1].map((side) => (
        <Glass key={side} position={[side * half, height / 2, (F + K) / 2]} rotation={[0, (side * Math.PI) / 2, 0]} size={[F - K, height]} envMap={envMap} night={night} />
      ))}

      {/* The name, over the roof of the hall */}
      <mesh position={[0, height + 2.55, F]} castShadow raycast={noRaycast}>
        <boxGeometry args={[27, 4.5, 0.8]} />
        <meshStandardMaterial color="#10131b" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0, height + 2.55, F + 0.42]} raycast={noRaycast}>
        <planeGeometry args={[26.4, 4.1]} />
        <meshBasicMaterial map={sign} toneMapped={false} color={night ? '#ffffff' : '#d9d9d9'} />
      </mesh>
      {[[4.86, '#ff1f2b'], [0.24, '#f2f7ff']].map(([y, color]) => (
        <mesh key={y} position={[0, height + y + 0.02, F + 0.44]} raycast={noRaycast}>
          <boxGeometry args={[27.2, 0.16, 0.08]} />
          <meshBasicMaterial color={night ? color : '#9aa0ab'} toneMapped={false} />
        </mesh>
      ))}
      <Optional name="Entrance sign" clear={clearLogo}>
        <Logo x={-10.3} />
      </Optional>

      <Shadows items={floor.shade} opacity={0.4} />
      {night && <Pools items={floor.pools} color="#ffdfae" opacity={0.42} />}
    </group>
  )
}
