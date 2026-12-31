// Architectural lighting on the outer wall: red vertical LED strips, white washes and lit entrances.
import { useMemo } from 'react'
import { AdditiveBlending, DoubleSide } from 'three'
import { p, at } from './geometry.js'
import { Boxes, beam, noRaycast, strip } from './shapes.jsx'
import { useWash } from './nightTextures.js'
import { Pools } from './exterior/GroundLight.jsx'
import { behindHall } from './fanzone/plan.js'

const BAYS = 72 // one between each pair of structural columns

/** White light climbing the wall behind the columns, once per bay. */
function Wash({ line, opacity }) {
  const map = useWash()
  const geometry = useMemo(() => {
    const made = strip(...line, { segments: BAYS * 4 })
    const uv = made.attributes.uv
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * BAYS)
    return made
  }, [line])
  return (
    <mesh geometry={geometry} raycast={noRaycast}>
      <meshBasicMaterial map={map} color="#cddcff" transparent opacity={opacity} blending={AdditiveBlending} side={DoubleSide} depthWrite={false} />
    </mesh>
  )
}

const UPPER_WASH = [36.08, 14.85, 36.08, 24.9]
const LOWER_WASH = [38.12, 5.5, 39.12, 13.9]

export default function FacadeLights({ night, gates }) {
  const { red, caps, pools, redPools } = useMemo(() => {
    const red = []
    const caps = [] // white fittings at the foot of each strip
    for (let i = 0; i < BAYS; i += 3) {
      const s = (i + 0.5) / BAYS
      if (behindHall(p(s, 40, 0))) continue
      red.push(beam(p(s, 40.9, 5.7), p(s, 40.9, 13.7), 0.34), beam(p(s, 39.9, 15.1), p(s, 39.9, 24.7), 0.34))
      for (const [v, y] of [[40.9, 5.5], [39.9, 14.95]]) caps.push({ position: p(s, v, y), size: [0.7, 0.22, 0.7], yaw: at(s, v).yaw })
    }
    const pools = []
    const redPools = []
    gates.forEach((s, g) => {
      const main = g === 0
      const [x, , z] = p(s, 49, 0)
      const yaw = at(s, 49).yaw
      pools.push({ x, z, y: 0.02, w: main ? 40 : 24, d: 14, yaw })
      const [rx, , rz] = p(s, 55, 0)
      redPools.push({ x: rx, z: rz, y: 0.03, w: main ? 46 : 22, d: main ? 18 : 10, yaw })
    })
    return { red, caps, pools, redPools }
  }, [gates])

  return (
    <group name="facade-lights">
      <Boxes items={red}>
        <meshBasicMaterial color={night ? '#ff2430' : '#7a2a30'} toneMapped={false} />
      </Boxes>
      <Boxes items={caps}>
        <meshBasicMaterial color={night ? '#eef4ff' : '#8d939f'} toneMapped={false} />
      </Boxes>
      {night && (
        <>
          <Wash line={UPPER_WASH} opacity={0.4} />
          <Wash line={LOWER_WASH} opacity={0.3} />
          <Pools items={pools} color="#e8eeff" opacity={0.34} />
          <Pools items={redPools} color="#ff1d28" opacity={0.2} />
        </>
      )}
    </group>
  )
}
