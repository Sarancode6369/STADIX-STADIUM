// Glass-fronted hospitality boxes: dark metal frames, red LED lines, a furnished warm interior.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, CanvasTexture, DoubleSide, EquirectangularReflectionMapping, Object3D, SRGBColorSpace } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { noRaycast, strip } from './shapes.jsx'
import { DISPLAY_FONT, useCanvasTexture } from './textures.js'
import { BOX_WIDTH, CHAIRS, CHAIR_Z, SOFA, VIP, inBox } from './vipPlan.js'
import VipGuests from './crowd/VipGuests.jsx'

const { from, to, count, front, back, floor, ceiling } = VIP
const around = { from, to, segments: count * 6 }
const depth = back - front

/** A surface that runs the length of the stand. */
function Band({ args, children, ...props }) {
  const geometry = useMemo(() => strip(...args, around), [args])
  return (
    <mesh geometry={geometry} raycast={noRaycast} {...props}>
      {children}
    </mesh>
  )
}

/** Rounded boxes of one size, drawn in one call. */
function Pieces({ size, radius = 0.02, items, turn = 0, children }) {
  const ref = useRef(null)
  const geometry = useMemo(() => new RoundedBoxGeometry(size[0], size[1], size[2], 2, Math.min(radius, Math.min(...size) * 0.45)), [size, radius])
  useEffect(() => () => geometry.dispose(), [geometry])
  useLayoutEffect(() => {
    const dummy = new Object3D()
    items.forEach((item, i) => {
      dummy.position.set(...item.point)
      dummy.rotation.set(0, item.yaw + turn, 0)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [items, turn])
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, items.length]} raycast={noRaycast}>
      {children}
    </instancedMesh>
  )
}

/** The same piece of furniture in every box, at each [x, y, z] given. */
const everywhere = (...spots) =>
  Array.from({ length: count }, (_, i) => spots.map(([x, y, z]) => inBox(i, x, y, z))).flat()

// name: [size, corner radius, places, material]
function furnish() {
  const edge = BOX_WIDTH / 2
  const chair = (dx, dy, dz) => CHAIRS.map((x) => [x + dx, dy, CHAIR_Z + dz])
  return {
    chairSeat: [[0.7, 0.17, 0.62], 0.07, everywhere(...chair(0, 0.34, 0)), 'leather'],
    chairBack: [[0.7, 0.72, 0.16], 0.08, everywhere(...chair(0, 0.73, 0.36)), 'leather'],
    chairArm: [[0.09, 0.26, 0.56], 0.04, everywhere(...chair(-0.39, 0.52, 0.02), ...chair(0.39, 0.52, 0.02)), 'frame'],
    chairFoot: [[0.14, 0.27, 0.14], 0.02, everywhere(...chair(0, 0.13, 0)), 'frame'],
    sofaBase: [[2.5, 0.3, 0.85], 0.1, everywhere([SOFA.x, 0.24, SOFA.z]), 'sofa'],
    sofaBack: [[2.5, 0.62, 0.24], 0.11, everywhere([SOFA.x, 0.7, SOFA.z + 0.44]), 'sofa'],
    sofaArm: [[0.24, 0.55, 0.9], 0.1, everywhere([SOFA.x - 1.36, 0.42, SOFA.z + 0.05], [SOFA.x + 1.36, 0.42, SOFA.z + 0.05]), 'sofa'],
    cushion: [[0.36, 0.34, 0.16], 0.08, everywhere([SOFA.x - 1.05, 0.62, SOFA.z + 0.25], [SOFA.x + 1.05, 0.62, SOFA.z + 0.25]), 'red'],
    tableTop: [[1.3, 0.06, 0.55], 0.03, everywhere([SOFA.x, 0.44, SOFA.z - 0.85]), 'glassTop'],
    tableLeg: [[0.1, 0.42, 0.1], 0.02, everywhere([SOFA.x, 0.21, SOFA.z - 0.85]), 'chrome'],
    drink: [[0.08, 0.17, 0.08], 0.03, everywhere([SOFA.x - 0.35, 0.56, SOFA.z - 0.85], [SOFA.x + 0.25, 0.56, SOFA.z - 0.75]), 'amber'],
    bar: [[2.2, 1.02, 0.5], 0.05, everywhere([-2.9, 0.51, depth - 0.45]), 'frame'],
    barTop: [[2.35, 0.07, 0.62], 0.02, everywhere([-2.9, 1.06, depth - 0.45]), 'chrome'],
    barLight: [[2.0, 0.045, 0.02], 0.01, everywhere([-2.9, 0.86, depth - 0.71]), 'led'],
    bottle: [[0.09, 0.32, 0.09], 0.04, everywhere(...[-3.6, -3.35, -2.6, -2.35, -2.15].map((x) => [x, 1.26, depth - 0.45])), 'amber'],
    pot: [[0.34, 0.4, 0.34], 0.1, everywhere([edge - 0.4, 0.2, 0.55]), 'frame'],
    // Blades fanned out from the pot.
    ...Object.fromEntries([0, 1, 2, 3].map((k) => [`leaf${k}`, [[0.42 - k * 0.04, 0.5 + k * 0.11, 0.035], 0.017, everywhere([edge - 0.4, 0.62 + k * 0.05, 0.55]), 'plant', (k * Math.PI) / 4]])),
    cord: [[0.02, 0.5, 0.02], 0.01, everywhere([SOFA.x, ceiling - floor - 0.25, SOFA.z - 0.85]), 'chrome'],
    shade: [[0.5, 0.18, 0.5], 0.09, everywhere([SOFA.x, ceiling - floor - 0.55, SOFA.z - 0.85]), 'lamp'],
    downlight: [[0.3, 0.03, 0.3], 0.01, everywhere(...[-3, -1, 1, 3].map((x) => [x, ceiling - floor - 0.03, 0.9])), 'lamp'],
    // Frames: a heavy post between boxes, two slim ones across each window.
    post: [[0.2, ceiling - floor, 0.22], 0.03, everywhere([-edge, (ceiling - floor) / 2, 0]), 'frame'],
    mullion: [[0.06, ceiling - floor, 0.09], 0.01, everywhere([-edge / 3, (ceiling - floor) / 2, 0], [edge / 3, (ceiling - floor) / 2, 0]), 'frame'],
    postLight: [[0.045, ceiling - floor - 0.3, 0.02], 0.01, everywhere([-edge, (ceiling - floor) / 2, -0.13]), 'led'],
    partition: [[0.1, ceiling - floor, depth - 0.1], 0.01, everywhere([-edge, (ceiling - floor) / 2, depth / 2]), 'wall'],
    endPost: [[0.24, ceiling - floor + 0.6, 0.3], 0.03, [inBox(count - 1, edge, (ceiling - floor) / 2 - 0.3, 0)], 'frame'],
    startWall: [[0.14, ceiling - floor, depth], 0.01, [inBox(0, -edge, (ceiling - floor) / 2, depth / 2)], 'wall'],
    endWall: [[0.14, ceiling - floor, depth], 0.01, [inBox(count - 1, edge, (ceiling - floor) / 2, depth / 2)], 'wall'],
  }
}

/** `lit` is how strongly a surface glows with the room's own light after dark. */
const PAINT = {
  leather: { color: '#d8c7ad', roughness: 0.55, lit: 0.22 },
  sofa: { color: '#7c6754', roughness: 0.8, lit: 0.3 },
  red: { color: '#b50d18', roughness: 0.7, lit: 0.4 },
  frame: { color: '#1b1e26', metalness: 0.85, roughness: 0.3, lit: 0 },
  chrome: { color: '#c9ced8', metalness: 0.9, roughness: 0.2, lit: 0.05 },
  glassTop: { color: '#e8eef5', metalness: 0.6, roughness: 0.1, lit: 0.12 },
  wall: { color: '#2b2521', roughness: 0.85, lit: 0.2 },
  plant: { color: '#2f7a3b', roughness: 0.9, lit: 0.25 },
  amber: { color: '#d99a2b', metalness: 0.3, roughness: 0.15, lit: 0.7 },
  lamp: { color: '#ffe2b0', basic: true },
  led: { color: '#ff1f2b', basic: true },
}

function Paint({ name, night }) {
  const { color, basic, lit, ...rest } = PAINT[name]
  if (basic) return <meshBasicMaterial color={color} toneMapped={false} />
  return <meshStandardMaterial color={color} emissive={color} emissiveIntensity={night ? lit : lit * 0.35} {...rest} />
}

/** The back wall of one box: warm cove light, wood slats, a framed picture and a screen. */
function drawWall(ctx, w, h) {
  const warm = ctx.createLinearGradient(0, 0, 0, h)
  warm.addColorStop(0, '#f2cf98')
  warm.addColorStop(0.25, '#a8794c')
  warm.addColorStop(1, '#3a2a1f')
  ctx.fillStyle = warm
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(30,16,8,0.35)'
  for (let x = 0; x < w * 0.42; x += 18) ctx.fillRect(x, 0, 6, h)
  // A match screen.
  ctx.fillStyle = '#08090d'
  ctx.fillRect(w * 0.45, h * 0.22, w * 0.2, h * 0.34)
  ctx.fillStyle = '#2f7a3b'
  ctx.fillRect(w * 0.458, h * 0.24, w * 0.184, h * 0.3)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2
  ctx.strokeRect(w * 0.468, h * 0.26, w * 0.164, h * 0.26)
  // Framed print.
  ctx.fillStyle = '#d9b36a'
  ctx.fillRect(w * 0.72, h * 0.2, w * 0.2, h * 0.36)
  ctx.fillStyle = '#1c1014'
  ctx.fillRect(w * 0.726, h * 0.22, w * 0.188, h * 0.32)
  ctx.fillStyle = '#e50914'
  ctx.font = `800 ${h * 0.14}px ${DISPLAY_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('STADIX', w * 0.82, h * 0.39)
  // Dark joint where two boxes meet.
  ctx.fillStyle = '#140d0a'
  ctx.fillRect(0, 0, 6, h)
}

function drawFascia(ctx, w, h) {
  ctx.fillStyle = '#10121a'
  ctx.fillRect(0, 0, w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `800 ${h * 0.62}px ${DISPLAY_FONT}`
  ctx.fillStyle = '#ffffff'
  ctx.fillText('STADIX', w * 0.43, h * 0.54)
  ctx.fillStyle = '#ff3b41'
  ctx.fillText('VIP', w * 0.6, h * 0.54)
}

/** Floodlit sky and bright rows, for the windows to reflect. */
function useReflection() {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 256
    const ctx = canvas.getContext('2d')
    const sky = ctx.createLinearGradient(0, 0, 0, 256)
    sky.addColorStop(0, '#0a1020')
    sky.addColorStop(0.42, '#394866')
    sky.addColorStop(0.5, '#7b6a62')
    sky.addColorStop(0.62, '#1d3a24')
    sky.addColorStop(1, '#08130b')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 512, 256)
    ctx.fillStyle = '#ffffff'
    for (let x = 0; x < 512; x += 22) ctx.fillRect(x, 78, 12, 6)
    const texture = new CanvasTexture(canvas)
    texture.mapping = EquirectangularReflectionMapping
    texture.colorSpace = SRGBColorSpace
    return texture
  }, [])
  useEffect(() => () => map.dispose(), [map])
  return map
}

export default function VipBoxes({ night, compact, people }) {
  const furniture = useMemo(furnish, [])
  const wall = useCanvasTexture(512, 192, drawWall)
  const fascia = useCanvasTexture(512, 64, drawFascia)
  const reflection = useReflection()
  useLayoutEffect(() => {
    wall.repeat.set(count, 1)
    fascia.repeat.set(count, 1)
  }, [wall, fascia])

  return (
    <group name="vip-boxes">
      {/* The room: raised floor, ceiling and back wall */}
      <Band args={[front, floor, back, floor]} receiveShadow>
        <meshStandardMaterial color="#4a1c22" emissive="#4a1c22" emissiveIntensity={night ? 0.35 : 0.1} roughness={0.95} side={DoubleSide} />
      </Band>
      <Band args={[front, ceiling, back, ceiling]}>
        <meshStandardMaterial color="#55483d" emissive="#8a6a48" emissiveIntensity={night ? 0.45 : 0.12} side={DoubleSide} />
      </Band>
      <Band args={[back, floor, back, ceiling]}>
        <meshBasicMaterial map={wall} color={night ? '#ffffff' : '#b8b8b8'} side={DoubleSide} />
      </Band>
      {/* Front of the floor, with the name, and the red LED lines */}
      <Band args={[front - 0.06, floor - 0.6, front - 0.06, floor]}>
        <meshBasicMaterial map={fascia} side={DoubleSide} toneMapped={false} />
      </Band>
      {[[floor - 0.62, floor - 0.56], [floor - 0.01, floor + 0.05], [ceiling - 0.02, ceiling + 0.06]].map(([a, b]) => (
        <Band key={a} args={[front - 0.14, a, front - 0.14, b]}>
          <meshBasicMaterial color="#ff1f2b" side={DoubleSide} toneMapped={false} />
        </Band>
      ))}

      {Object.entries(furniture).map(([key, [size, radius, items, paint, turn]]) => (
        <Pieces key={key} size={size} radius={radius} items={items} turn={turn}>
          <Paint name={paint} night={night} />
        </Pieces>
      ))}

      {people && <VipGuests compact={compact} />}

      {/* Floor-to-ceiling glass: a faint tint, then the reflections added on top */}
      <Band args={[front, floor, front, ceiling]} renderOrder={2}>
        <meshBasicMaterial color="#8fc0e8" transparent opacity={0.09} side={DoubleSide} depthWrite={false} />
      </Band>
      <Band args={[front - 0.01, floor, front - 0.01, ceiling]} renderOrder={3}>
        <meshStandardMaterial color="#000000" envMap={reflection} envMapIntensity={3.2} roughness={0.04} metalness={0} transparent blending={AdditiveBlending} side={DoubleSide} depthWrite={false} />
      </Band>
    </group>
  )
}
