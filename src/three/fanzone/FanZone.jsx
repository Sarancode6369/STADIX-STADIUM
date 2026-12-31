// The two fan plazas, the pedestrian routes to the gate, and everything that stands on them.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending, BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, IcosahedronGeometry, Object3D, PlaneGeometry,
  RepeatWrapping, Shape, ShapeGeometry, SRGBColorSpace,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Boxes, beam, noRaycast } from '../shapes.jsx'
import { useCanvasTexture } from '../textures.js'
import { Pools, Shadows } from '../exterior/GroundLight.jsx'
import { drawPaving, panel, words } from './canvas.js'
import { BASE, FOUNTAINS, PLAZA, SIDES, walkways } from './plan.js'

const KIOSKS = [
  { at: [35.5, 176.5], name: 'DRINKS', note: 'Cold and hot refreshments' },
  { at: [38.5, 188.5], name: 'FOOD', note: 'Match day kitchen' },
  { at: [43, 202.5], name: 'FAN SHOP', note: 'Shirts, scarves, flags' },
  { at: [48, 217], name: 'SNACKS', note: 'Popcorn and treats' },
]
const box = (x, y, z, w, h, d, yaw) => ({ position: [x, y, z], size: [w, h, d], yaw })

/** One palm leaf, a metre long, along +z: rises, then droops, with a toothed edge and a folded spine. */
function palmLeaf() {
  const steps = 14
  const rows = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    const half = 0.17 * Math.sin(Math.PI * Math.min(0.96, t * 0.92 + 0.04)) * (i % 2 ? 1 : 0.45)
    const y = 0.42 * t - 0.62 * t * t
    return [[-half, y - half * 0.5, t + 0.03], [0, y, t], [half, y - half * 0.5, t + 0.03]]
  })
  const vertices = []
  for (let i = 0; i < steps; i += 1) {
    for (const k of [0, 1]) {
      const [a, b, c, d] = [rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]]
      vertices.push(...a, ...b, ...c, ...a, ...c, ...d)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.computeVertexNormals()
  return geometry
}

/** A flat ribbon along a route, with a lit edge each side. */
function ribbon(points, width, y) {
  const parts = []
  const edges = []
  for (let i = 1; i < points.length; i += 1) {
    const [ax, az] = points[i - 1]
    const [bx, bz] = points[i]
    const length = Math.hypot(bx - ax, bz - az)
    const yaw = Math.atan2(bx - ax, bz - az)
    parts.push(new PlaneGeometry(width, length + width * 0.5).rotateX(-Math.PI / 2).rotateY(yaw).translate((ax + bx) / 2, y + i * 0.001, (az + bz) / 2))
    for (const side of [-1, 1]) {
      const [ox, oz] = [(Math.cos(yaw) * side * width) / 2, (-Math.sin(yaw) * side * width) / 2]
      edges.push(box((ax + bx) / 2 + ox, y + 0.05, (az + bz) / 2 + oz, 0.14, 0.07, length - 0.6, yaw))
    }
  }
  return { parts, edges }
}

function worldUv(geometry, size) {
  const position = geometry.attributes.position
  const uv = []
  for (let i = 0; i < position.count; i += 1) uv.push(position.getX(i) / size, position.getZ(i) / size)
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return geometry
}

function build(compact) {
  const plazas = SIDES.map((side) => {
    const shape = new Shape()
    PLAZA.forEach(([x, z], i) => (i ? shape.lineTo(side * x, -z) : shape.moveTo(side * x, -z)))
    return new ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, 0.02, 0)
  })
  const paths = []
  const red = []
  const white = []
  for (const route of walkways()) {
    if (!route.paved) continue
    if (route.id.startsWith('plaza')) continue // already on paving
    const { parts, edges } = ribbon(route.points, 3, 0.05)
    paths.push(...parts)
    red.push(...edges)
  }
  // Red line round each plaza, and along the pedestrian side of the forecourt.
  const posts = [] // lamp posts
  const arms = []
  const heads = []
  const pools = []
  const shade = []
  const bollards = []
  const rails = []
  const lamp = (x, z, dx = 0, dz = 0) => {
    posts.push(beam([x, 0, z], [x, 5.4, z], 0.16))
    arms.push(beam([x, 5.4, z], [x + dx * 1.1, 5.55, z + dz * 1.1], 0.1))
    heads.push(box(x + dx * 1.2, 5.5, z + dz * 1.2, 0.75, 0.14, 0.75))
    pools.push({ x: x + dx * 1.6, y: 0.09, z: z + dz * 1.6, w: 11 })
    shade.push({ x: x + 0.4, y: 0.08, z: z + 0.4, w: 1.4 })
  }
  const trunks = []
  const fronds = []
  const planters = []
  const palm = (x, z, h) => {
    planters.push(box(x, 0.35, z, 1.5, 0.7, 1.5))
    const top = [x + 0.2, h, z + 0.12]
    trunks.push(beam([x, 0.6, z], [x + 0.06, h * 0.55, z + 0.04], 0.3), beam([x + 0.06, h * 0.55, z + 0.04], top, 0.22))
    // Two whorls of leaves: long drooping ones below, short upright ones at the crown.
    for (let k = 0; k < 9; k += 1) fronds.push({ position: top, size: [2.5, 2.5, 2.5], yaw: (k / 9) * Math.PI * 2 + x })
    for (let k = 0; k < 5; k += 1) fronds.push({ position: [top[0], top[1] + 0.1, top[2]], size: [1.5, 2.6, 1.5], yaw: (k / 5) * Math.PI * 2 + z })
    pools.push({ x, y: 0.1, z, w: 5 })
  }
  const benches = []
  const stalls = { counters: [], walls: [], roofs: [], trims: [], stripes: [], lights: [], signs: [] }
  const banners = []
  const strings = []
  const bulbs = []
  for (const side of SIDES) {
    const x = (v) => side * v
    const outline = PLAZA.map(([px, pz]) => [x(px), pz])
    outline.forEach((from, i) => {
      const to = outline[(i + 1) % outline.length]
      const length = Math.hypot(to[0] - from[0], to[1] - from[1])
      const yaw = Math.atan2(to[0] - from[0], to[1] - from[1])
      red.push(box((from[0] + to[0]) / 2, 0.08, (from[1] + to[1]) / 2, 0.22, 0.1, length, yaw))
    })
    // Stalls along the outer edge, serving towards the middle of the plaza.
    KIOSKS.forEach((kiosk, k) => {
      const [kx, z] = [x(kiosk.at[0]), kiosk.at[1]]
      const to = (dx) => kx - side * dx // metres towards the plaza
      stalls.walls.push(box(to(-1.4), 1.6, z, 0.2, 3.2, 4.2), box(kx, 1.6, z - 2.05, 2.8, 3.2, 0.12), box(kx, 1.6, z + 2.05, 2.8, 3.2, 0.12))
      stalls.counters.push(box(to(1.25), 0.55, z, 0.55, 1.1, 4.2))
      stalls.roofs.push(box(to(0.35), 3.35, z, 4.3, 0.28, 4.9))
      stalls.trims.push(box(to(2.52), 3.35, z, 0.06, 0.12, 4.9), box(to(1.55), 1.0, z, 0.05, 0.08, 4.1))
      for (let n = -3; n <= 3; n += 1) stalls.stripes.push(box(to(2.3), 3.02, z + n * 0.68, 0.5, 0.42, 0.34))
      stalls.lights.push(box(to(-1.27), 2, z, 0.04, 1.3, 3.6))
      stalls.signs.push({ position: [to(2.55), 4.05, z], yaw: side > 0 ? -Math.PI / 2 : Math.PI / 2, kiosk: k })
      // The back faces the car park, so it carries the name too.
      stalls.signs.push({ position: [to(-1.53), 2.35, z], yaw: side > 0 ? Math.PI / 2 : -Math.PI / 2, kiosk: k, scale: 0.86 })
      stalls.trims.push(box(to(-1.52), 3.02, z, 0.04, 0.08, 4.2), box(to(-1.52), 1.55, z, 0.04, 0.08, 4.2))
      pools.push({ x: to(3.2), y: 0.11, z, w: 8, d: 8 })
      shade.push({ x: kx + 0.6, y: 0.08, z: z + 0.6, w: 5.6, d: 6.4 })
    })
    for (const [px, pz] of [[26, 171], [37, 171], [29, 189], [45, 195], [20, 211], [55, 229], [19, 228], [37, 229]]) palm(x(px), pz, 4.3 + ((px * 7 + pz) % 3) * 0.35)
    for (const [px, pz] of [[30, 177], [39.5, 196], [26, 205], [44.5, 210], [28, 228], [46, 229]]) lamp(x(px), pz)
    for (const [px, pz] of [[31.5, 190.5], [31.5, 203.5], [24, 214], [36, 214]]) {
      benches.push(box(x(px), 0.5, pz, 2.4, 0.12, 0.55), box(x(px), 0.85, pz - 0.28, 2.4, 0.42, 0.1))
      benches.push(box(x(px) - 0.95, 0.24, pz, 0.12, 0.48, 0.5), box(x(px) + 0.95, 0.24, pz, 0.12, 0.48, 0.5))
      shade.push({ x: x(px) + 0.3, y: 0.08, z: pz + 0.3, w: 3, d: 1.4 })
    }
    // Banners down the edge facing the roundabout and the avenue.
    for (const [px, pz] of [[30.5, 176], [31, 187], [27.5, 196], [19.5, 216], [19.5, 224]]) {
      posts.push(beam([x(px), 0, pz], [x(px), 5.6, pz], 0.12))
      banners.push([x(px), 3.6, pz])
    }
    // Festoon lights strung across the stalls' frontage.
    const poles = [[28, 172], [34, 182], [33, 194], [37.5, 208], [40, 222]]
    poles.forEach(([px, pz]) => posts.push(beam([x(px), 0, pz], [x(px), 4.6, pz], 0.09)))
    for (let i = 1; i < poles.length; i += 1) {
      const [ax, az] = poles[i - 1]
      const [bx, bz] = poles[i]
      const steps = compact ? 8 : 16
      let last = null
      for (let k = 0; k <= steps; k += 1) {
        const t = k / steps
        const point = [x(ax + (bx - ax) * t), 4.55 - Math.sin(Math.PI * t) * 0.7, az + (bz - az) * t]
        bulbs.push(box(point[0], point[1] - 0.09, point[2], 0.13, 0.16, 0.13))
        if (last) strings.push(beam(last, point, 0.025))
        last = point
      }
    }
    // Keep people and traffic apart: a rail along the plaza's road side, open at the walk.
    for (let px = 33; px <= 39; px += 1.5) rails.push(beam([x(px), 0, 168.6], [x(px), 1, 168.6], 0.09))
    rails.push(beam([x(33), 1, 168.6], [x(39), 1, 168.6], 0.08))
    for (let k = 0; k <= 12; k += 1) {
      const s = 0.25 - side * (0.006 + k * 0.0032)
      const v = BASE + 45.7
      bollards.push(box(Math.cos(s * Math.PI * 2) * (51 + 45.7), 0.45, v - (k * k) / 115, 0.2, 0.9, 0.2))
    }
    // Low lamps along the walk from the car park.
    for (const route of walkways()) {
      if (!route.id.startsWith(`park${side}`) && !route.id.startsWith(`verge${side}`)) continue
      const [[ax, az], [bx, bz]] = route.points
      for (let k = 0; k <= 3; k += 1) {
        const [px, pz] = [ax + ((bx - ax) * k) / 3 + 1.9, az + ((bz - az) * k) / 3]
        bollards.push(box(px, 0.45, pz, 0.2, 0.9, 0.2))
        pools.push({ x: px - 1, y: 0.09, z: pz, w: 5 })
      }
    }
  }
  return { plazas, paths, red, white, posts, arms, heads, pools, shade, bollards, rails, trunks, fronds, planters, benches, stalls, banners, strings, bulbs }
}

function Ground({ geometries, map, color, night, lit }) {
  const geometry = useMemo(() => worldUv(mergeGeometries(geometries.map((g) => (g.index ? g.toNonIndexed() : g.clone()))), 7), [geometries])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} receiveShadow raycast={noRaycast}>
      <meshStandardMaterial map={map} color={color} emissiveMap={map} emissive="#b9a893" emissiveIntensity={night ? lit : 0} roughness={0.55} metalness={0.08} side={DoubleSide} />
    </mesh>
  )
}

function drawBanner(ctx, w, h) {
  panel(ctx, w, h, '#d5101b', '#5a0509')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, h * 0.06, w, 4)
  ctx.fillRect(0, h * 0.93, w, 4)
  ctx.save()
  ctx.translate(w / 2, h / 2)
  ctx.rotate(-Math.PI / 2)
  words(ctx, 'STADIX', 0, -w * 0.08, w * 0.46, '#ffffff', h * 0.76)
  words(ctx, 'MATCH DAY', 0, w * 0.27, w * 0.17, '#ffd6d8', h * 0.6, 700)
  ctx.restore()
}

function drawStallSigns(ctx, w, h) {
  const row = h / KIOSKS.length
  KIOSKS.forEach((k, i) => {
    ctx.save()
    ctx.translate(0, i * row)
    panel(ctx, w, row - 2, '#220b10', '#0b0a0e')
    words(ctx, k.name, w / 2, row * 0.4, row * 0.56, '#ffffff', w * 0.9)
    words(ctx, k.note.toUpperCase(), w / 2, row * 0.78, row * 0.19, '#ff8d92', w * 0.9, 700)
    ctx.restore()
  })
}

const DIRECTIONS = [['MAIN ENTRANCE', '↑'], ['FAN ZONE', '•'], ['CAR PARKS', '→']]
function drawDirections(ctx, w, h) {
  panel(ctx, w, h, '#141821', '#0a0c12')
  ctx.fillStyle = '#e50914'
  ctx.fillRect(0, 0, w, 16)
  words(ctx, 'STADIX', w / 2, 58, 54)
  DIRECTIONS.forEach(([label, arrow], i) => {
    words(ctx, `${arrow}  ${label}`, w / 2, 130 + i * 62, 42, '#ffffff', w - 30, 700)
  })
}

/** Stall boards, banners and direction signs, each texture shared by all its copies. */
function Printed({ layout, night }) {
  const banner = useCanvasTexture(128, 384, drawBanner)
  const boards = useCanvasTexture(512, 640, drawStallSigns)
  const directions = useCanvasTexture(384, 320, drawDirections)
  const geometry = useMemo(() => {
    const dummy = new Object3D()
    const place = (plane, position, yaw) => {
      dummy.position.set(...position)
      dummy.rotation.set(0, yaw, 0)
      dummy.updateMatrix()
      return plane.applyMatrix4(dummy.matrix)
    }
    const signs = layout.stalls.signs.map(({ position, yaw, kiosk, scale = 1 }) => {
      const plane = new PlaneGeometry(4.6 * scale, 1.15 * scale)
      const uv = plane.attributes.uv
      for (let i = 0; i < uv.count; i += 1) uv.setY(i, 1 - (kiosk + 1 - uv.getY(i)) / KIOSKS.length)
      return place(plane, position, yaw)
    })
    // Banners face the arriving crowd.
    // Each has a second face turned round, so the lettering never reads backwards.
    const flags = layout.banners.flatMap(([x, y, z]) => [1, -1].map((face) => place(new PlaneGeometry(1.15, 3.4), [x, y, z + face * 0.09], face > 0 ? 0 : Math.PI)))
    const posts = SIDES.flatMap((side) => [0, Math.PI].map((turn) => {
      const yaw = -side * 0.35 + turn
      return place(new PlaneGeometry(2.8, 2.35), [side * 29.5 + Math.sin(yaw) * 0.03, 2.7, 170.6 + Math.cos(yaw) * 0.03], yaw)
    }))
    return { signs: mergeGeometries(signs), flags: mergeGeometries(flags), posts: mergeGeometries(posts) }
  }, [layout])
  useEffect(() => () => Object.values(geometry).forEach((g) => g.dispose()), [geometry])
  const tint = night ? '#ffffff' : '#d4d4d4'
  return (
    <group>
      {[['signs', boards], ['flags', banner], ['posts', directions]].map(([key, map]) => (
        <mesh key={key} geometry={geometry[key]} raycast={noRaycast}>
          <meshBasicMaterial map={map} color={tint} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

/** Two small fountains: a lit basin with jets that rise and fall. */
function Fountains({ night, animate }) {
  const jets = useRef(null)
  const spots = useMemo(() => FOUNTAINS.flatMap(([x, z]) => [
    { x, z, height: 3.6 },
    ...Array.from({ length: 8 }, (_, i) => ({ x: x + Math.cos((i / 8) * Math.PI * 2) * 2.1, z: z + Math.sin((i / 8) * Math.PI * 2) * 2.1, height: 1.6 })),
  ]), [])
  const pools = useMemo(() => FOUNTAINS.map(([x, z]) => ({ x, z, y: 0.66, w: 7.5 })), [])
  const dummy = useMemo(() => new Object3D(), [])
  const place = (time) => {
    spots.forEach((jet, i) => {
      const h = jet.height * (0.82 + 0.18 * Math.sin(time * 1.7 + i * 1.3))
      dummy.position.set(jet.x, 0.6 + h / 2, jet.z)
      dummy.scale.set(1, h, 1)
      dummy.updateMatrix()
      jets.current.setMatrixAt(i, dummy.matrix)
    })
    jets.current.instanceMatrix.needsUpdate = true
  }
  useLayoutEffect(() => place(0))
  useFrame((state) => animate && place(state.clock.elapsedTime))
  return (
    <group>
      {FOUNTAINS.map(([x, z]) => (
        <group key={x} position={[x, 0, z]}>
          <mesh position={[0, 0.3, 0]} castShadow raycast={noRaycast}>
            <cylinderGeometry args={[3.2, 3.4, 0.6, 40]} />
            <meshStandardMaterial color="#b9bec8" metalness={0.7} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.62, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
            <circleGeometry args={[2.85, 40]} />
            <meshStandardMaterial color="#1b6f9e" emissive="#2e8fc4" emissiveIntensity={night ? 0.8 : 0.1} metalness={0.4} roughness={0.08} />
          </mesh>
        </group>
      ))}
      <instancedMesh ref={jets} args={[undefined, undefined, spots.length]} frustumCulled={false} raycast={noRaycast}>
        <cylinderGeometry args={[0.03, 0.13, 1, 8, 1, true]} />
        <meshBasicMaterial color="#d8f0ff" transparent opacity={night ? 0.75 : 0.55} blending={AdditiveBlending} depthWrite={false} />
      </instancedMesh>
      {night && <Pools items={pools} color="#7fd0ff" opacity={0.5} />}
    </group>
  )
}

export default function FanZone({ compact, night, animate }) {
  const layout = useMemo(() => build(compact), [compact])
  const paving = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 512
    drawPaving(canvas.getContext('2d'), 512, 512)
    const map = new CanvasTexture(canvas)
    map.wrapS = map.wrapT = RepeatWrapping
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 8
    return map
  }, [])
  useEffect(() => () => paving.dispose(), [paving])
  const crown = useMemo(() => new IcosahedronGeometry(0.5, 0), [])
  const leaf = useMemo(palmLeaf, [])
  const bushes = useMemo(() => layout.planters.map(({ position: [x, , z] }) => ({ position: [x, 0.85, z], size: [1.5, 0.6, 1.5] })), [layout])
  const steel = <meshStandardMaterial color="#8c94a3" metalness={0.85} roughness={0.3} />

  return (
    <group name="fan-zone">
      <Ground geometries={layout.plazas} map={paving} color="#ded6cc" night={night} lit={0.3} />
      <Ground geometries={layout.paths} map={paving} color="#c3b6aa" night={night} lit={0.34} />
      <Boxes items={layout.red}>
        <meshBasicMaterial color={night ? '#ff1f2b' : '#a3151d'} toneMapped={false} />
      </Boxes>
      <Boxes items={layout.posts} cast>{steel}</Boxes>
      <Boxes items={layout.arms}>{steel}</Boxes>
      <Boxes items={layout.rails}>{steel}</Boxes>
      <Boxes items={layout.heads}>
        <meshBasicMaterial color={night ? '#f4f7ff' : '#cdd2dc'} toneMapped={false} />
      </Boxes>
      <Boxes items={layout.bollards}>
        <meshBasicMaterial color={night ? '#e6eeff' : '#8d939f'} />
      </Boxes>
      <Boxes items={layout.trunks} cast>
        <meshStandardMaterial color="#7a5c3e" roughness={0.95} emissive="#3a2410" emissiveIntensity={night ? 0.7 : 0} />
      </Boxes>
      <Boxes items={layout.fronds} cast>
        <primitive object={leaf} attach="geometry" />
        <meshStandardMaterial color="#3f7d3a" roughness={0.8} side={DoubleSide} emissive="#1c4419" emissiveIntensity={night ? 0.5 : 0} />
      </Boxes>
      <Boxes items={layout.planters} cast>
        <meshStandardMaterial color="#4a4f5a" metalness={0.5} roughness={0.45} />
      </Boxes>
      <Boxes items={bushes}>
        <primitive object={crown} attach="geometry" />
        <meshStandardMaterial color="#356b30" roughness={0.95} flatShading emissive="#12330f" emissiveIntensity={night ? 0.8 : 0} />
      </Boxes>
      <Boxes items={layout.benches}>
        <meshStandardMaterial color="#8a6a48" roughness={0.6} metalness={0.2} emissive="#2a1c0e" emissiveIntensity={night ? 0.6 : 0} />
      </Boxes>
      <Boxes items={layout.stalls.walls} cast>
        <meshStandardMaterial color="#8d1118" roughness={0.5} metalness={0.25} emissive="#3d0407" emissiveIntensity={night ? 0.8 : 0} />
      </Boxes>
      <Boxes items={layout.stalls.counters} cast>
        <meshStandardMaterial color="#e8e6e2" roughness={0.3} metalness={0.3} emissive="#6b6258" emissiveIntensity={night ? 0.6 : 0} />
      </Boxes>
      <Boxes items={layout.stalls.roofs} cast>
        <meshStandardMaterial color="#c4101a" roughness={0.45} metalness={0.3} emissive="#4a0408" emissiveIntensity={night ? 0.8 : 0} />
      </Boxes>
      <Boxes items={layout.stalls.stripes}>
        <meshStandardMaterial color="#f2efe9" roughness={0.7} emissive="#7d766b" emissiveIntensity={night ? 0.6 : 0} />
      </Boxes>
      <Boxes items={layout.stalls.trims}>
        <meshBasicMaterial color={night ? '#ffffff' : '#d5d9e0'} toneMapped={false} />
      </Boxes>
      <Boxes items={layout.stalls.lights}>
        <meshBasicMaterial color={night ? '#ffdca0' : '#b9a283'} toneMapped={false} />
      </Boxes>
      <Boxes items={layout.strings}>
        <meshBasicMaterial color="#20222a" />
      </Boxes>
      <Boxes items={layout.bulbs}>
        <meshBasicMaterial color={night ? '#ffd58a' : '#c9bda4'} toneMapped={false} />
      </Boxes>
      <Printed layout={layout} night={night} />
      <Fountains night={night} animate={animate} />
      <Shadows items={layout.shade} opacity={0.45} />
      {night && <Pools items={layout.pools} color="#ffe6c2" opacity={0.3} />}
    </group>
  )
}
