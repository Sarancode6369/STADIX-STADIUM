// Outer wall, glass entrances, gates, external stairs and STADIX signage.
import { useMemo } from 'react'
import { DoubleSide, Euler, Quaternion } from 'three'
import { at, lengthAt, p } from './geometry.js'
import { Boxes, Strip, beam, noRaycast, strip } from './shapes.jsx'
import { DISPLAY_FONT, useCanvasTexture } from './textures.js'
import { useSurroundingsMap } from './nightTextures.js'
import FacadeLights from './FacadeLights.jsx'
import { behindHall } from './fanzone/plan.js'

const GATES = [0.25, 0, 0.5, 0.75]
const STAIRS = [0.125, 0.375, 0.625, 0.875]

const GLASS = [38.5, 0.1, 38.5, 4.6]
const LEDGE = [37, 4.6, 43, 4.6]
const LEDGE_FACE = [43, 4.6, 43, 5.4]
const CLADDING = [38, 5.4, 39, 14]
const BALCONY = [37, 14, 41, 14]
const BALCONY_FACE = [41, 14, 41, 14.8]
const INNER_WALL = [36, 14.8, 36, 25]
const PARAPET = [36, 25, 40, 25]
const PARAPET_FACE = [40, 25, 40, 27]

function drawSign(ctx, w, h) {
  ctx.clearRect(0, 0, w, h)
  ctx.font = `800 130px ${DISPLAY_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffffff'
  ctx.fillText('STADIX STADIUM', w / 2, h / 2 + 6, w - 30)
}

function Sign({ s, texture }) {
  // Curved to the wall, and readable from outside.
  const geometry = useMemo(() => {
    const span = 34 / lengthAt(41.6)
    return strip(44.3, 18.2, 44.3, 23.2, { from: s - span / 2, to: s + span / 2, segments: 24, mirrorU: true })
  }, [s])
  // A dark mounting panel keeps the steelwork from cutting through the lettering.
  const panel = useMemo(() => {
    const span = 37 / lengthAt(43.9)
    return strip(43.9, 17.8, 43.9, 23.6, { from: s - span / 2, to: s + span / 2, segments: 24 })
  }, [s])
  return (
    <group>
      <mesh geometry={panel} raycast={noRaycast}>
        <meshStandardMaterial color="#0b0f1a" metalness={0.6} roughness={0.45} side={DoubleSide} />
      </mesh>
      <mesh geometry={geometry} raycast={noRaycast}>
        <meshBasicMaterial map={texture} transparent alphaTest={0.12} side={DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  )
}

export default function Facade({ night }) {
  const sign = useCanvasTexture(1024, 160, drawSign)
  // What the glass and metalwork mirror; strongest after dark.
  const envMap = useSurroundingsMap()
  const mirror = { envMap, envMapIntensity: night ? 1.1 : 0.35 }
  const parts = useMemo(() => {
    const columns = []
    for (let i = 0; i < 72; i += 1) {
      const s = i / 72
      columns.push(beam(p(s, 43, 0), p(s, 38, 14), 0.8), beam(p(s, 39.5, 14), p(s, 39.5, 25), 0.55))
      columns.push(beam(p(s, 39.5, 15), p(s + 1 / 72, 39.5, 24.6), 0.18))
    }
    // Angled metal blades: the STADIX skin, lit from within at night.
    const blades = []
    const count = Math.floor(lengthAt(40) / 2.6)
    for (let i = 0; i < count; i += 1) {
      for (const [y, turn] of [[7.6, 0.55], [11.6, -0.55]]) {
        const { point, yaw } = at((i + (turn > 0 ? 0 : 0.5)) / count, 40.2, y)
        const quaternion = new Quaternion().setFromEuler(new Euler(0, yaw + turn, 0, 'YXZ'))
        blades.push({ position: point, size: [1.9, 3.8, 0.18], quaternion })
      }
    }
    const lit = blades.map((b) => {
      const [x, y, z] = b.position
      const length = Math.hypot(x, z)
      return { ...b, position: [x - (x / length) * 0.7, y, z - (z / length) * 0.7], size: [0.5, 3.4, 0.12] }
    })
    const mullions = []
    const panes = Math.floor(lengthAt(38.6) / 3)
    for (let i = 0; i < panes; i += 1) {
      const { point, yaw } = at(i / panes, 38.6, 2.35)
      mullions.push({ position: point, size: [0.16, 4.5, 0.16], yaw })
    }
    const steps = []
    const rails = []
    for (const s of STAIRS) {
      for (let i = 0; i < 18; i += 1) {
        const { point, yaw } = at(s, 57 - i * 0.8, 0.13 + i * 0.26)
        steps.push({ position: point, size: [9, 0.28 + i * 0.01, 0.82], yaw })
      }
      for (const side of [-1, 1]) {
        const offset = (side * 4.6) / lengthAt(50)
        rails.push(beam(p(s + offset, 57, 1.1), p(s + offset, 43, 5.7), 0.14))
      }
    }
    // The glass hall covers this stretch of wall.
    const clear = (list) => list.filter((item) => !behindHall(item.position))
    return { columns: clear(columns), blades: clear(blades), lit: clear(lit), mullions: clear(mullions), steps, rails }
  }, [])

  return (
    <group>
      <Strip {...mirror} args={GLASS} color="#1d2b40" emissive="#ffd29a" glow={night ? 0.95 : 0.02} metalness={0.75} roughness={0.12} />
      <Strip args={LEDGE} color="#8a8e95" />
      <Strip args={LEDGE_FACE} color="#b9bdc4" emissive="#cfe0ff" glow={night ? 0.25 : 0} />
      <Strip {...mirror} args={CLADDING} color="#171b24" metalness={0.7} roughness={0.38} cast />
      <Strip args={BALCONY} color="#666c77" />
      <Strip args={BALCONY_FACE} color="#9ba1ab" />
      <Strip args={INNER_WALL} color="#141821" metalness={0.5} roughness={0.5} emissive="#f4bd7a" glow={night ? 0.07 : 0} cast />
      <Strip args={PARAPET} color="#3b414d" />
      <Strip {...mirror} args={PARAPET_FACE} color="#232935" metalness={0.7} roughness={0.35} cast />
      <Boxes items={parts.columns} cast>
        <meshStandardMaterial {...mirror} color="#a7abb3" roughness={0.32} metalness={0.7} emissive={night ? '#262b38' : '#000000'} />
      </Boxes>
      <Boxes items={parts.blades} cast>
        <meshStandardMaterial {...mirror} color="#2b3247" metalness={0.8} roughness={0.26} />
      </Boxes>
      <Boxes items={parts.lit}>
        <meshBasicMaterial color={night ? '#e50914' : '#6e2a30'} toneMapped={false} />
      </Boxes>
      <Boxes items={parts.mullions}>
        <meshStandardMaterial {...mirror} color="#20252f" metalness={0.85} roughness={0.22} />
      </Boxes>
      <Boxes items={parts.steps} cast>
        <meshStandardMaterial color="#8d9199" roughness={0.9} />
      </Boxes>
      <Boxes items={parts.rails}>
        <meshStandardMaterial color="#d5dae3" metalness={0.8} roughness={0.3} />
      </Boxes>
      {GATES.slice(1).map((s) => {
        const { point, yaw } = at(s, 43, 0)
        const width = 16
        return (
          <group key={s} position={point} rotation={[0, yaw, 0]}>
            <mesh position={[0, 6.6, 3.5]} castShadow raycast={noRaycast}>
              <boxGeometry args={[width, 0.6, 9]} />
              <meshStandardMaterial color="#202635" metalness={0.7} roughness={0.35} />
            </mesh>
            <mesh position={[0, 6.2, 3.5]} raycast={noRaycast}>
              <boxGeometry args={[width - 2, 0.12, 7.5]} />
              <meshBasicMaterial color={night ? '#fff6e8' : '#8a8f99'} toneMapped={false} />
            </mesh>
            {/* LED lines along the front of the canopy: white above, red below */}
            {[[6.85, '#eef4ff'], [6.36, '#ff2430']].map(([y, color]) => (
              <mesh key={y} position={[0, y, 8.04]} raycast={noRaycast}>
                <boxGeometry args={[width, 0.12, 0.08]} />
                <meshBasicMaterial color={night ? color : '#8a8f99'} toneMapped={false} />
              </mesh>
            ))}
            {[-width / 2 + 0.6, width / 2 - 0.6].map((x) => (
              <mesh key={x} position={[x, 3.2, 7.4]} castShadow raycast={noRaycast}>
                <boxGeometry args={[0.7, 6.4, 0.7]} />
                <meshStandardMaterial color="#c3c8d2" metalness={0.7} roughness={0.3} />
              </mesh>
            ))}
            {Array.from({ length: 4 }, (_, i) => (i - 1.5) * 3.4).map((x) => (
              <mesh key={x} position={[x, 2.1, -3.6]} raycast={noRaycast}>
                <boxGeometry args={[2.8, 4, 0.3]} />
                <meshStandardMaterial {...mirror} color="#0e1626" emissive="#ffd9a0" emissiveIntensity={night ? 0.9 : 0.05} metalness={0.7} roughness={0.12} />
              </mesh>
            ))}
          </group>
        )
      })}
      <FacadeLights night={night} gates={GATES} />
      {[0.205, 0.04, 0.54].map((s) => <Sign key={s} s={s} texture={sign} />)}
    </group>
  )
}
