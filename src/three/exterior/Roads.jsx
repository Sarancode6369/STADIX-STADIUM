import { useEffect, useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import { DoubleSide, Float32BufferAttribute, Object3D, PlaneGeometry, SRGBColorSpace } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import logoUrl from '../../assets/stadix-logo-cutout.png'
import { at, lengthAt, p } from '../geometry.js'
import { Boxes, noRaycast, strip } from '../shapes.jsx'
import { AVENUES, BANDS, RING_MID, ROUNDABOUT, avenueLine, between, halfSpan } from './plan.js'
import { useDecal, useGrain } from './textures.js'

const ASPHALT = ['#3a3e46', '#2b2e35', '#474b53', '#24262c']
const PAVING = ['#8f8a82', '#a29d94', '#7c7871']
const AVENUE_LENGTH = 340
const ROAD_Y = -0.1
const KERB_Y = 0.12

/** Repeats a texture every `size` metres over any flat geometry. */
function worldUv(geometry, size) {
  const position = geometry.attributes.position
  const uv = []
  for (let i = 0; i < position.count; i += 1) uv.push(position.getX(i) / size, position.getZ(i) / size)
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return geometry
}

/** One mesh from many flat pieces that share a surface. */
function Surface({ parts, map, color = '#ffffff', size = 9, roughness = 0.88, lit = 0 }) {
  const geometry = useMemo(() => worldUv(mergeGeometries(parts), size), [parts, size])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} receiveShadow raycast={noRaycast}>
      {/* `lit` stands in for the many street lamps: far cheaper than real lights. */}
      <meshStandardMaterial map={map} color={color} emissiveMap={map} emissive="#aab4d4" emissiveIntensity={lit} roughness={roughness} metalness={0.04} side={DoubleSide} />
    </mesh>
  )
}

const band = ([v0, v1], y, options) => strip(v0, y, v1, y, { segments: 240, ...options })
const kerb = (v, y, options) => [strip(v, ROAD_Y, v, y, { segments: 240, ...options })]
const disc = (x, z, r0, r1, y, segments = 96) => {
  const shape = new PlaneGeometry(1, 1, segments, 1)
  const position = shape.attributes.position
  for (let i = 0; i < position.count; i += 1) {
    const column = i % (segments + 1)
    const a = (column / segments) * Math.PI * 2
    const r = i <= segments ? r1 : r0
    position.setXYZ(i, x + Math.cos(a) * r, y, z + Math.sin(a) * r)
  }
  shape.computeVertexNormals()
  return shape
}
/** A rectangle along an avenue, from distance d0 to d1. */
function slab(line, d0, d1, side, width, y) {
  const geometry = new PlaneGeometry(width, d1 - d0).rotateX(-Math.PI / 2)
  const middle = line.point((d0 + d1) / 2, side, y)
  return geometry.rotateY(line.yaw).translate(...middle)
}

function layout() {
  const asphalt = []
  const paving = []
  const kerbs = []
  const white = [] // boxes: lane lines, crossings, stop lines
  const red = [] // the STADIX light strips
  const arrows = []
  const paint = (position, length, width, yaw) => white.push({ position, size: [width, 0.03, length], yaw })

  // Round the stadium: access lane and ring road, then the walks on either side.
  asphalt.push(band(BANDS.access, ROAD_Y), band(BANDS.ring, ROAD_Y))
  paving.push(band(BANDS.plaza, -0.06))
  paving.push(...between(BANDS.walkIn[0], 2).map((o) => band(BANDS.walkIn, KERB_Y, o)))
  paving.push(...between(BANDS.walkOut[0], 2).map((o) => band(BANDS.walkOut, KERB_Y, o)))
  for (const v of [BANDS.walkIn[1], BANDS.walkOut[0]]) kerbs.push(...between(v, 2).flatMap((o) => kerb(v, KERB_Y, o)))

  // Lane markings: solid edges, a double line down the middle, dashes between lanes.
  const tangent = (s, v) => at(s, v).yaw + Math.PI / 2
  const along = (v, step, length, width, skip = true) => {
    const count = Math.round(lengthAt(v) / step)
    for (let i = 0; i < count; i += 1) {
      const s = i / count
      if (skip && AVENUES.some((a) => Math.abs(((s - a.s + 1.5) % 1) - 0.5) < halfSpan(a, v, 1.5))) continue
      paint(p(s, v, ROAD_Y + 0.025), length, width, tangent(s, v))
    }
  }
  along(BANDS.ring[0] + 0.8, 3, 3.1, 0.22)
  along(BANDS.ring[1] - 0.8, 3, 3.1, 0.22)
  along(RING_MID - 0.3, 3, 3.1, 0.18, false)
  along(RING_MID + 0.3, 3, 3.1, 0.18, false)
  along((BANDS.ring[0] + RING_MID) / 2, 8, 3.4, 0.2)
  along((BANDS.ring[1] + RING_MID) / 2, 8, 3.4, 0.2)
  along((BANDS.access[0] + BANDS.access[1]) / 2, 5, 2, 0.16, false)
  for (const v of [BANDS.ring[0] + 0.15, BANDS.ring[1] - 0.15]) {
    for (const o of between(v, 2)) {
      const count = Math.ceil(((o.to - o.from) * lengthAt(v)) / 4)
      for (let i = 0; i < count; i += 1) {
        const s = o.from + ((i + 0.5) / count) * (o.to - o.from)
        red.push({ position: p(s, v, ROAD_Y + 0.09), size: [0.28, 0.14, 4.1], yaw: tangent(s, v) })
      }
    }
  }
  // Traffic keeps one way on each half of the ring.
  for (let i = 0; i < 24; i += 1) {
    const s = (i + 0.5) / 24
    for (const [v, turn] of [[BANDS.ring[0] + 4, Math.PI], [BANDS.ring[1] - 4, 0]]) {
      if (AVENUES.some((a) => Math.abs(((s - a.s + 1.5) % 1) - 0.5) < halfSpan(a, v, 10))) continue
      arrows.push({ position: p(s, v, ROAD_Y + 0.03), yaw: at(s, v).yaw + turn })
    }
  }

  /** A zebra crossing over a road running along `yaw`, `across` metres wide. */
  const zebra = (centre, yaw, across, depth = 4.2) => {
    const n = Math.floor(across / 1.5)
    for (let i = 0; i < n; i += 1) {
      const o = (i - (n - 1) / 2) * 1.5
      paint([centre[0] + Math.cos(yaw) * o, ROAD_Y + 0.035, centre[2] - Math.sin(yaw) * o], depth, 0.75, yaw)
    }
  }

  // Avenues.
  for (const avenue of AVENUES) {
    const line = avenueLine(avenue)
    const half = avenue.width / 2
    const start = avenue.main ? ROUNDABOUT.z - line.point(0)[2] + ROUNDABOUT.outer - 2 : -1
    asphalt.push(slab(line, start, AVENUE_LENGTH, 0, avenue.width, ROAD_Y + 0.005))
    for (const side of [-1, 1]) {
      paving.push(slab(line, Math.max(5, start + 4), AVENUE_LENGTH, side * (half + 2.2), 3.4, KERB_Y))
      for (let d = Math.max(5, start + 4); d < AVENUE_LENGTH; d += 6) {
        kerbs.push(slab(line, d, d + 6, side * (half + 0.4), 0.5, KERB_Y))
        red.push({ position: line.point(d + 3, side * (half - 0.1), ROAD_Y + 0.09), size: [0.22, 0.12, 6.1], yaw: line.yaw })
      }
    }
    for (let d = start + 14; d < AVENUE_LENGTH; d += 8) {
      for (const side of avenue.main ? [-half / 2, half / 2] : [0]) paint(line.point(d, side, ROAD_Y + 0.03), 3.6, 0.2, line.yaw)
    }
    for (let d = Math.max(2, start + 8); d < AVENUE_LENGTH; d += 4) {
      for (const side of avenue.main ? [-half + 0.8, -0.35, 0.35, half - 0.8] : [-half + 0.8, half - 0.8]) paint(line.point(d, side, ROAD_Y + 0.03), 4.1, 0.18, line.yaw)
    }
    const cross = Math.max(8, start + 8)
    zebra(line.point(cross), line.yaw, avenue.width - 1.5)
    paint(line.point(cross + 4, avenue.width / 4, ROAD_Y + 0.035), 0.5, avenue.width / 2 - 1.2, line.yaw)
    for (const [d, side, turn] of [[cross + 16, avenue.width / 4, Math.PI / 2], [cross + 16, -avenue.width / 4, -Math.PI / 2]]) {
      arrows.push({ position: line.point(d, side, ROAD_Y + 0.035), yaw: line.yaw + turn + Math.PI / 2 })
    }
  }

  // The roundabout in front of the main entrance.
  const { z, outer, island } = ROUNDABOUT
  asphalt.push(disc(0, z, island, outer, ROAD_Y + 0.01))
  paving.push(disc(0, z, island - 1.6, island, KERB_Y))
  kerbs.push(disc(0, z, island - 0.05, island + 0.35, KERB_Y + 0.02))
  const ringDash = (r, step, length, width, target, y) => {
    const n = Math.round((Math.PI * 2 * r) / step)
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2
      target.push({ position: [Math.cos(a) * r, y, z + Math.sin(a) * r], size: [width, 0.04, length], yaw: -a })
    }
  }
  ringDash((outer + island) / 2, 5, 2.4, 0.2, white, ROAD_Y + 0.04)
  ringDash(island + 0.8, 1.9, 2, 0.22, white, ROAD_Y + 0.04)
  ringDash(island + 0.15, 1.2, 1.3, 0.3, red, KERB_Y + 0.08)

  // Zebra crossings over the ring and access lane, linking walks to the plaza.
  for (const s of [0.205, 0.295, 0.42, 0.57, 0.66, 0.84, 0.93, 0.08]) {
    zebra(p(s, RING_MID), at(s, 0).yaw + Math.PI / 2, BANDS.ring[1] - BANDS.ring[0] - 1.5)
    zebra(p(s, 50), at(s, 0).yaw + Math.PI / 2, 6.5, 3.4)
    paving.push(band(BANDS.verge, -0.04, { from: s - 0.0035, to: s + 0.0035, segments: 2 }))
  }
  // The grand walk from the roundabout to the main gate.
  const gate = p(0.25, BANDS.plaza[1])[2]
  zebra([0, 0, p(0.25, 50)[2]], 0, 8)
  zebra([0, 0, p(0.25, RING_MID)[2]], 0, 16, BANDS.ring[1] - BANDS.ring[0] - 2)
  paving.push(new PlaneGeometry(14, 4).rotateX(-Math.PI / 2).translate(0, -0.035, gate + 10))

  // Passenger drop-off: a lay-by with hatched bays beside the gate, both sides.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) {
      const s = 0.25 + side * (0.02 + i * 0.011)
      paint(p(s, 52, ROAD_Y + 0.04), 3.6, 0.2, at(s, 0).yaw)
    }
  }
  return { asphalt, paving, kerbs, white, red, arrows }
}

function Arrows({ items }) {
  const map = useDecal('arrow')
  const geometry = useMemo(() => {
    const dummy = new Object3D()
    return mergeGeometries(items.map((item) => {
      dummy.position.set(...item.position)
      // The art points along +x.
      dummy.rotation.set(0, item.yaw, 0)
      dummy.updateMatrix()
      return new PlaneGeometry(4.4, 2.2).rotateX(-Math.PI / 2).applyMatrix4(dummy.matrix)
    }))
  }, [items])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} raycast={noRaycast}>
      <meshBasicMaterial map={map} color="#c4c8d0" transparent alphaTest={0.3} depthWrite={false} />
    </mesh>
  )
}

/** Painted lettering, read from outside the stadium looking in. */
function Word({ text, position, yaw, width = 9 }) {
  const map = useDecal(text)
  return (
    <group position={position} rotation={[0, yaw, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
        <planeGeometry args={[width, width / 2]} />
        <meshBasicMaterial map={map} color="#d9dce3" transparent alphaTest={0.3} depthWrite={false} />
      </mesh>
    </group>
  )
}

function Emblem() {
  const logo = useTexture(logoUrl, (t) => {
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 8
  })
  const ratio = logo.image.height / logo.image.width
  const width = ROUNDABOUT.island * 1.55
  return (
    <group position={[0, 0, ROUNDABOUT.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, KERB_Y + 0.05, 0]} raycast={noRaycast}>
        <circleGeometry args={[ROUNDABOUT.island - 1.5, 64]} />
        <meshStandardMaterial color="#0b0b0d" roughness={0.6} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, KERB_Y + 0.12, 0]} raycast={noRaycast}>
        <planeGeometry args={[width, width * ratio]} />
        <meshBasicMaterial map={logo} transparent alphaTest={0.2} />
      </mesh>
    </group>
  )
}

export default function Roads({ night }) {
  const site = useMemo(layout, [])
  const asphalt = useGrain('#30333a', ASPHALT)
  const paving = useGrain('#8a857d', PAVING, { joints: 6 })
  const gate = p(0.25, 50)[2]
  return (
    <group name="roads">
      <Surface parts={site.asphalt} map={asphalt} lit={night ? 0.48 : 0} />
      <Surface parts={site.paving} map={paving} size={7} lit={night ? 0.34 : 0} />
      <Surface parts={site.kerbs} map={paving} color="#d8d8dc" size={3} lit={night ? 0.4 : 0} />
      <Boxes items={site.white}>
        <meshBasicMaterial color={night ? '#c2c6ce' : '#f4f4ef'} />
      </Boxes>
      <Boxes items={site.red}>
        <meshBasicMaterial color={night ? '#ff1822' : '#b4121a'} toneMapped={false} />
      </Boxes>
      <Arrows items={site.arrows} />
      <Word text="DROP-OFF" position={[22, -0.02, p(0.22, 50)[2]]} yaw={0.45} />
      <Word text="DROP-OFF" position={[-22, -0.02, p(0.28, 50)[2]]} yaw={-0.45} />
      <Word text="VIP" position={p(0.5, 43, -0.02)} yaw={-Math.PI / 2} />
      <Word text="SERVICE" position={p(0, 43, -0.02)} yaw={Math.PI / 2} />
      <Word text="WELCOME" position={[0, -0.02, gate - 8]} yaw={0} width={11} />
      <Emblem />
    </group>
  )
}
