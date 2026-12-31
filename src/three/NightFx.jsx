// Visible light: floodlight arrays with glare, volumetric beams, haze, LED strips and aisle lights.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, Object3D, Quaternion, ShaderMaterial, Vector3 } from 'three'
import { SECTIONS, TIERS, at, p } from './geometry.js'
import { SHELLS, surface } from './Roof.jsx'
import { Boxes, noRaycast, strip, sweep } from './shapes.jsx'
import { RED, breathe, power, smooth } from './rig.js'

const UP = new Vector3(0, 1, 0)

// ---- Where the arrays hang: along the inner roof edge, plus the open south steelwork ----
const ARRAYS = [
  ...SHELLS.flatMap((shell) =>
    [0.1, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82, 0.93].map((k) => {
      const [v, y] = surface(shell, k, 0, -1.7)
      return { s: shell.from + (shell.to - shell.from) * k, v, y }
    }),
  ),
  ...[0.215, 0.25, 0.285].map((s) => ({ s, v: 23.5, y: 30 })),
].map((a, i) => {
  const { point, yaw } = at(a.s, a.v, a.y)
  return { ...a, position: point, yaw, order: i }
})

/** Housings and a 7 × 3 grid of LED heads for each array. */
function arrayBoxes() {
  const housings = []
  const heads = []
  const dummy = new Object3D()
  for (const a of ARRAYS) {
    dummy.position.set(...a.position)
    dummy.rotation.set(0, a.yaw, 0)
    dummy.rotateX(0.5) // tilt the face down towards the pitch
    dummy.updateMatrixWorld()
    const quaternion = dummy.quaternion.clone()
    housings.push({ position: a.position, size: [5.4, 2.3, 0.4], quaternion })
    for (let col = 0; col < 7; col += 1) {
      for (let row = 0; row < 3; row += 1) {
        const position = dummy.localToWorld(new Vector3((col - 3) * 0.72, (row - 1) * 0.68, -0.28)).toArray()
        heads.push({ position, size: [0.56, 0.52, 0.16], quaternion })
      }
    }
  }
  return { housings, heads }
}

function radial(stops) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  stops.forEach(([at_, alpha]) => gradient.addColorStop(at_, `rgba(255,255,255,${alpha})`))
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  return new CanvasTexture(canvas)
}

function Glow({ texture, position, scale, color, level }) {
  const ref = useRef(null)
  useFrame(() => {
    const opacity = level()
    ref.current.material.opacity = opacity
    ref.current.visible = opacity > 0.004
  })
  return (
    <sprite ref={ref} position={position} scale={scale} raycast={noRaycast}>
      <spriteMaterial map={texture} color={color} transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} />
    </sprite>
  )
}

// A beam is an open cone, brightest near the lamp and along its core, soft at the silhouette.
const beamMaterial = () =>
  new ShaderMaterial({
    uniforms: { uOpacity: { value: 0 }, uColor: { value: new Color('#cfe2ff') } },
    vertexShader: `
      varying float vAlong; varying vec3 vNormalView; varying vec3 vView;
      void main() {
        vAlong = uv.y;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vView = -view.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float uOpacity; uniform vec3 uColor;
      varying float vAlong; varying vec3 vNormalView; varying vec3 vView;
      void main() {
        float core = pow(abs(dot(normalize(vNormalView), normalize(vView))), 2.2);
        float fall = pow(vAlong, 1.6) * smoothstep(0.0, 0.25, vAlong);
        float near = smoothstep(8.0, 45.0, length(vView));
        gl_FragColor = vec4(uColor, uOpacity * core * fall * near);
      }`,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  })

function Beam({ from, to, top, bottom, strength, delay, rig }) {
  const material = useMemo(beamMaterial, [])
  useEffect(() => () => material.dispose(), [material])
  const mesh = useRef(null)
  const shape = useMemo(() => {
    const a = new Vector3(...from)
    const b = new Vector3(...to)
    const back = a.clone().sub(b)
    return { length: back.length(), middle: a.add(b).multiplyScalar(0.5), quaternion: new Quaternion().setFromUnitVectors(UP, back.normalize()) }
  }, [from, to])
  useFrame(() => {
    const r = rig.current
    const opacity = strength * power(r, delay, 1.2) * r.focus * breathe(r, delay * 4, 0.07)
    mesh.current.material.uniforms.uOpacity.value = opacity
    mesh.current.visible = opacity > 0.002
  })
  return (
    <mesh ref={mesh} position={shape.middle} quaternion={shape.quaternion} material={material} raycast={noRaycast}>
      <cylinderGeometry args={[top, bottom, shape.length, 24, 1, true]} />
    </mesh>
  )
}

function Floodlights({ rig, compact, beams }) {
  const boxes = useMemo(arrayBoxes, [])
  const halo = useMemo(() => radial([[0, 1], [0.12, 0.75], [0.35, 0.18], [1, 0]]), [])
  const heads = useRef(null)
  const group = useRef(null)
  const flare = useMemo(() => radial([[0, 0.9], [0.5, 0.12], [1, 0]]), [])

  useFrame(() => {
    const r = rig.current
    const material = heads.current.children[0].material
    // HDR white so that the lamps stay pure white after tone mapping.
    material.color.setScalar(0.3 + 3.2 * power(r, 0.3, 1.6))
    group.current.visible = r.focus > 0.05
  })

  return (
    <group ref={group}>
      <Boxes items={boxes.housings}>
        <meshStandardMaterial color="#1b202b" metalness={0.8} roughness={0.35} />
      </Boxes>
      <group ref={heads}>
        <Boxes items={boxes.heads}>
          <meshBasicMaterial color="#4a505c" />
        </Boxes>
      </group>
      {ARRAYS.map((a) => (
        <group key={a.order}>
          <Glow texture={halo} position={a.position} scale={[22, 22, 1]} color="#eaf3ff" level={() => 1 * power(rig.current, 0.3 + a.order * 0.09, 0.6) * rig.current.focus} />
          {/* Horizontal lens streak */}
          <Glow texture={flare} position={a.position} scale={[46, 4, 1]} color="#bcd6ff" level={() => 0.6 * power(rig.current, 0.3 + a.order * 0.09, 0.6) * rig.current.focus} />
        </group>
      ))}
      <group visible={beams}>
      {/* Down into the bowl */}
      {ARRAYS.filter((_, i) => i % (compact ? 3 : 2) === 0).map((a) => (
        <Beam key={`d${a.order}`} rig={rig} delay={0.6 + a.order * 0.08} from={a.position} to={[a.position[0] * 0.12, 0, a.position[2] * 0.25]} top={1.6} bottom={12} strength={0.26} />
      ))}
      {/* Up and out into the night sky, seen from far away */}
      {ARRAYS.filter((_, i) => i % (compact ? 3 : 2) === 1).map((a) => {
        const out = at(a.s, a.v + 62, a.y + 95).point
        return <Beam key={`u${a.order}`} rig={rig} delay={1.2 + a.order * 0.08} from={at(a.s, a.v + 1, a.y + 3).point} to={out} top={1.1} bottom={8.5} strength={0.46} />
      })}
      </group>
    </group>
  )
}

/** Haze held in the bowl and the glow the ground throws into the sky. */
function Haze({ rig }) {
  const soft = useMemo(() => radial([[0, 0.8], [0.45, 0.32], [1, 0]]), [])
  const level = (base) => () => base * power(rig.current, 0.8, 2.5) * rig.current.focus
  return (
    <group>
      <Glow texture={soft} position={[0, 30, 0]} scale={[210, 110, 1]} color="#6f93d6" level={level(0.2)} />
      <Glow texture={soft} position={[0, 52, 0]} scale={[380, 190, 1]} color="#425f9e" level={level(0.15)} />
      <Glow texture={soft} position={p(0.25, 50, 7)} scale={[70, 30, 1]} color={RED} level={level(0.34)} />
    </group>
  )
}

// ---- LED strips ----
/** A strip that fills progressively around the ring, with a soft bloom beside it. */
function Led({ geometry, halo, color = RED, delay, strength = 1, soft = 0.22, rig, fades }) {
  const ref = useRef(null)
  const materials = useMemo(
    () => [1, soft].map((alpha) =>
      new ShaderMaterial({
        uniforms: { uColor: { value: new Color(color) }, uFill: { value: 0 }, uLevel: { value: 0 }, uAlpha: { value: alpha }, uSoft: { value: alpha < 1 ? 1 : 0 } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `
          uniform vec3 uColor; uniform float uFill, uLevel, uAlpha, uSoft; varying vec2 vUv;
          void main() {
            if (vUv.x > uFill) discard;
            float edge = mix(1.0, pow(1.0 - abs(vUv.y - 0.5) * 2.0, 2.0), uSoft);
            gl_FragColor = vec4(uColor * (1.0 + 0.25 * (1.0 - uSoft)), uAlpha * uLevel * edge);
            #include <colorspace_fragment>
          }`,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        ...(alpha < 1 && { blending: AdditiveBlending }),
      }),
    ),
    [color, soft],
  )
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials])
  useFrame(() => {
    const r = rig.current
    const level = Math.min(1, power(r, delay, 0.5) * strength * breathe(r, delay * 3, 0.06)) * (fades ? r.focus : 1)
    ref.current.children.forEach((mesh) => {
      mesh.material.uniforms.uFill.value = power(r, delay, 2.2)
      mesh.material.uniforms.uLevel.value = level
    })
    ref.current.visible = level > 0.004
  })
  return (
    <group ref={ref}>
      {/* Drawn after the see-through-capable roof panels, which would otherwise paint over them */}
      <mesh geometry={geometry} material={materials[0]} renderOrder={1} raycast={noRaycast} />
      {halo && <mesh geometry={halo} material={materials[1]} renderOrder={1} raycast={noRaycast} />}
    </group>
  )
}

const SEG = { segments: 256 }
const WHITE = '#eef5ff'
// [v0, y0, v1, y1] of the strip, then of its bloom.
const BOWL_LEDS = [
  { id: 'wall', delay: 2.0, line: [-0.06, 1.35, -0.06, 1.55], glow: [-0.09, 0.8, -0.09, 2.1] },
  { id: 'walkway', delay: 2.3, line: [13.24, 8.0, 13.24, 8.18], glow: [13.2, 7.3, 13.2, 8.9] },
  { id: 'vip', delay: 2.6, line: [22.95, 17.05, 22.95, 17.25], glow: [22.9, 16.3, 22.9, 18] },
  { id: 'ledge', delay: 2.4, color: WHITE, line: [43.06, 4.9, 43.06, 5.2], glow: [43.1, 3.6, 43.1, 6.5] },
  { id: 'balcony', delay: 2.8, line: [41.06, 14.25, 41.06, 14.55], glow: [41.1, 13.1, 41.1, 15.7] },
  { id: 'parapet', delay: 3.1, color: WHITE, strength: 0.9, line: [40.06, 26.3, 40.06, 26.75], glow: [40.1, 24.8, 40.1, 28.2] },
]

// ---- The roof ring ----
// The shells taper away at the open south end, where the lights follow the bare steelwork instead.
const SOUTH = [0.17, 0.33]
const lerp = (a, b, t) => a + (b - a) * t

/** Where the inner rim is at `s` across the south gap: [v, y], easing from one shell to the other. */
function southInner(s) {
  const [east, west] = SHELLS
  const from = surface(east, (SOUTH[0] - east.from) / (east.to - east.from), 0, -0.4)
  const to = surface(west, (SOUTH[1] - west.from) / (west.to - west.from), 0, -0.4)
  const frame = [23.9, 30.75]
  const inward = smooth((s - SOUTH[0]) / 0.025)
  const outward = smooth((SOUTH[1] - s) / 0.025)
  const end = s < 0.25 ? from : to
  const t = Math.min(inward, outward)
  return [lerp(end[0], frame[0], t), lerp(end[1], frame[1], t)]
}

function roofRing() {
  const pieces = []
  const add = (id, props) => pieces.push({ id, props })
  SHELLS.forEach((shell, i) => {
    const span = shell.to - shell.from
    const east = shell.id === 'east'
    // The inner rim stops where the south span takes over.
    const k0 = east ? 0 : (SOUTH[1] - shell.from) / span
    const k1 = east ? (SOUTH[0] - shell.from) / span : 1
    const rim = (lift, height) => sweep((u, _s, k) => surface(shell, lerp(k0, k1, k), 0, lift + u * height), { from: shell.from + span * k0, to: shell.from + span * k1, segments: 160 })
    // Bands lying on the panels, measured in metres in from the outer edge, so they read from above.
    const flat = (from, to, lift) => sweep((u, _s, k) => {
      const width = 41 - surface(shell, k, 0)[0]
      return surface(shell, k, 1 - lerp(from, to, u) / width, lift)
    }, { from: shell.from, to: shell.to, segments: 160 })
    const under = sweep((u, _s, k) => surface(shell, k, 1.004, -0.95 + u * 0.3), { from: shell.from, to: shell.to, segments: 160 })
    const delay = 1.2 + i * 0.4
    add(`${shell.id}-inner`, { geometry: rim(-1.1, 0.55), halo: rim(-1.9, 2.1), color: WHITE, delay, soft: 0.2 })
    add(`${shell.id}-inner-red`, { geometry: rim(-1.55, 0.18), delay, strength: 0.85 })
    add(`${shell.id}-outer`, { geometry: flat(0.15, 1.15, 0.3), halo: flat(-0.6, 3.4, 0.34), color: WHITE, delay: delay + 0.4, soft: 0.17 })
    add(`${shell.id}-outer-red`, { geometry: under, delay: delay + 0.4 })
    add(`${shell.id}-outer-line`, { geometry: flat(1.55, 1.85, 0.3), delay: delay + 0.4, strength: 0.8 })
    add(`${shell.id}-crest`, { geometry: sweep((u, _s, k) => surface(shell, k, 0.55, 0.35 + u * 0.14), { from: shell.from, to: shell.to, segments: 140 }), color: WHITE, delay: delay + 1, strength: 0.45 })
  })
  const south = (profile, from = SOUTH[0], to = SOUTH[1]) => sweep(profile, { from, to, segments: 96 })
  const inner = (lift, height) => south((u, s) => {
    const [v, y] = southInner(s)
    return [v, y + lift + u * height]
  })
  add('south-inner', { geometry: inner(-0.55, 0.55), halo: inner(-1.3, 2), color: WHITE, delay: 1.4, soft: 0.2 })
  add('south-inner-red', { geometry: inner(-1, 0.18), delay: 1.4, strength: 0.85 })
  // Outer rim across the gap, on the ends of the steelwork.
  const outer = (v0, v1, y) => south((u) => [lerp(v0, v1, u), y], 0.195, 0.305)
  add('south-outer', { geometry: outer(39.9, 40.9, 31.45), halo: outer(38, 41.6, 31.5), color: WHITE, delay: 1.8, soft: 0.17 })
  add('south-outer-red', { geometry: south((u) => [41.2, 30.2 + u * 0.3], 0.195, 0.305), delay: 1.8 })
  return pieces
}

function Strips({ rig }) {
  const bowl = useMemo(() => BOWL_LEDS.map((l) => ({ ...l, geometry: strip(...l.line, SEG), halo: strip(...l.glow, SEG) })), [])
  const ring = useMemo(roofRing, [])
  return (
    <group>
      {bowl.map((l) => <Led key={l.id} rig={rig} geometry={l.geometry} halo={l.halo} delay={l.delay} color={l.color} strength={l.strength} />)}
      {ring.map((l) => <Led key={l.id} rig={rig} fades {...l.props} />)}
    </group>
  )
}

/** Step lights along every aisle: red beside the end sections of each stand, warm white elsewhere. */
function AisleLights({ rig }) {
  const { white, red } = useMemo(() => {
    const white = []
    const red = []
    for (const section of SECTIONS) {
      const list = section.id.endsWith('1') ? red : white
      for (const tier of Object.values(TIERS)) {
        for (let r = 0; r < tier.rows; r += 1) {
          for (const side of [-0.72, 0.72]) {
            const v = tier.v0 + (r + 0.3) * tier.depth
            const { yaw } = at(section.start, v)
            const [x, y, z] = p(section.start, v, tier.y0 + r * tier.rise + 0.16)
            list.push({ position: [x + Math.cos(yaw) * side, y, z - Math.sin(yaw) * side], size: [0.16, 0.09, 0.22], yaw })
          }
        }
      }
    }
    return { white, red }
  }, [])
  const ref = useRef(null)
  useFrame(() => {
    const on = power(rig.current, 1.4, 1.5)
    const [w, r] = ref.current.children
    w.material.color.set('#ffe7bd').multiplyScalar(0.25 + 1.1 * on)
    r.material.color.set(RED).multiplyScalar(0.25 + 1.3 * on)
  })
  return (
    <group ref={ref}>
      <Boxes items={white}><meshBasicMaterial /></Boxes>
      <Boxes items={red}><meshBasicMaterial /></Boxes>
    </group>
  )
}

export default function NightFx({ rig, compact, beams }) {
  return (
    <group>
      <Floodlights rig={rig} compact={compact} beams={beams} />
      <Strips rig={rig} />
      <AisleLights rig={rig} />
      <Haze rig={rig} />
    </group>
  )
}
