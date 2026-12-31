// Cars and coaches by the entrance, shaped with glass, wheels and lamps, and traffic on the avenue.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, Color, CylinderGeometry, ExtrudeGeometry, Object3D, Shape } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { at, p } from '../geometry.js'
import { noRaycast } from '../shapes.jsx'
import { Pools, Shadows } from '../exterior/GroundLight.jsx'

const PAINT = ['#d9dde4', '#8b94a6', '#1f2635', '#8c141c', '#f0f1f4', '#31466b', '#111216']

/** A side profile, given as [along, up] points, extruded to the vehicle's width. */
function extrude(points, width, bevel = 0.08) {
  const shape = new Shape()
  points.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)))
  const geometry = new ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 })
  // Length runs along z, width along x.
  return geometry.translate(0, 0, -(width - bevel * 2) / 2).rotateY(-Math.PI / 2)
}
const wheels = (track, axles, radius) =>
  mergeGeometries(axles.flatMap((z) => [-1, 1].map((side) => new CylinderGeometry(radius, radius, 0.28, 16).rotateZ(Math.PI / 2).translate(side * track, radius, z))))
const lamps = (width, height, z) =>
  mergeGeometries([-1, 1].map((side) => new BoxGeometry(0.34, 0.16, 0.06).translate(side * width, height, z)))

function car() {
  return {
    body: extrude([[-2.2, 0.38], [-2.25, 0.82], [-1.55, 0.98], [1.05, 0.94], [2.05, 0.74], [2.25, 0.52], [2.2, 0.32], [-2.15, 0.3]], 1.85, 0.1),
    glass: extrude([[-1.45, 0.95], [-0.95, 1.43], [0.35, 1.45], [1.25, 0.93]], 1.6, 0.06),
    roof: new BoxGeometry(1.44, 0.07, 1.36).translate(0, 1.5, -0.3),
    wheels: wheels(0.87, [-1.45, 1.45], 0.36),
    head: lamps(0.6, 0.66, 2.27),
    tail: lamps(0.62, 0.76, -2.33),
  }
}
function coach() {
  return {
    body: new RoundedBoxGeometry(2.75, 2.7, 11, 3, 0.4).translate(0, 1.95, 0),
    glass: mergeGeometries([new RoundedBoxGeometry(2.79, 1.05, 10.2, 2, 0.12).translate(0, 2.45, 0.1), new RoundedBoxGeometry(2.55, 1.6, 0.2, 2, 0.06).translate(0, 2.2, 5.45)]),
    roof: mergeGeometries([new BoxGeometry(2.8, 0.22, 10.4).translate(0, 1.55, 0), new BoxGeometry(2.1, 0.22, 4).translate(0, 3.38, -1)]),
    wheels: wheels(1.28, [-3.6, -2.4, 3.6], 0.52),
    head: lamps(0.9, 1.0, 5.52),
    tail: lamps(1.0, 1.3, -5.52),
  }
}

function parked() {
  const onRoad = (s, v, color) => {
    const [x, , z] = p(s, v, 0)
    return { x, z, yaw: at(s, v).yaw + Math.PI / 2, color }
  }
  return {
    // The drop-off in front of the gate, and arrivals on the avenue's kerb side.
    cars: [
      onRoad(0.214, 52, PAINT[0]), onRoad(0.228, 52, PAINT[3]), onRoad(0.272, 52, PAINT[1]), onRoad(0.297, 52, PAINT[5]),
      onRoad(0.262, 49.5, PAINT[6]), onRoad(0.238, 49.5, PAINT[4]),
    ],
    coaches: [onRoad(0.192, 49.8, '#c4101a'), onRoad(0.308, 49.8, '#e9ebef'), onRoad(0.326, 49.8, '#c4101a')],
  }
}

/** Cars rolling up and down the main avenue. */
function traffic(count) {
  return Array.from({ length: count }, (_, i) => {
    const inbound = i % 2 === 0
    return { x: (inbound ? 1 : -1) * (i % 4 < 2 ? 2.8 : 7.6), from: 214, to: 372, offset: (i * 0.37) % 1, speed: 6 + (i % 3), inbound, color: PAINT[(i * 3) % PAINT.length] }
  })
}

function Fleet({ make, items, night, move }) {
  const parts = useMemo(make, [make])
  useEffect(() => () => Object.values(parts).forEach((g) => g.dispose()), [parts])
  const refs = useRef({})
  const dummy = useMemo(() => new Object3D(), [])
  const place = (time) => {
    items.forEach((item, i) => {
      let { x, z, yaw = 0 } = item
      if (item.speed) {
        const k = (item.offset + (time * item.speed) / (item.to - item.from)) % 1
        z = item.inbound ? item.to - k * (item.to - item.from) : item.from + k * (item.to - item.from)
        yaw = item.inbound ? Math.PI : 0
      }
      dummy.position.set(x, -0.08, z)
      dummy.rotation.set(0, yaw, 0)
      dummy.updateMatrix()
      for (const mesh of Object.values(refs.current)) mesh.setMatrixAt(i, dummy.matrix)
    })
    for (const mesh of Object.values(refs.current)) mesh.instanceMatrix.needsUpdate = true
  }
  useLayoutEffect(() => {
    const colour = new Color()
    items.forEach((item, i) => refs.current.body.setColorAt(i, colour.set(item.color)))
    refs.current.body.instanceColor.needsUpdate = true
    place(0)
  })
  useFrame((state) => move && place(state.clock.elapsedTime))
  const mesh = (key, material) => (
    <instancedMesh key={key} ref={(node) => { if (node) refs.current[key] = node }} args={[parts[key], undefined, items.length]} frustumCulled={false} raycast={noRaycast} castShadow={key === 'body'}>
      {material}
    </instancedMesh>
  )
  return (
    <group>
      {mesh('body', <meshStandardMaterial metalness={0.6} roughness={0.24} emissive="#ffffff" emissiveIntensity={night ? 0.015 : 0} />)}
      {mesh('glass', <meshStandardMaterial color="#111b2c" metalness={0.9} roughness={0.08} emissive="#26344f" emissiveIntensity={night ? 0.5 : 0} />)}
      {mesh('roof', <meshStandardMaterial color="#1a1e28" metalness={0.7} roughness={0.3} />)}
      {mesh('wheels', <meshStandardMaterial color="#14151a" roughness={0.75} metalness={0.3} />)}
      {mesh('head', <meshBasicMaterial color={night ? '#fff6da' : '#c9ccd4'} toneMapped={false} />)}
      {mesh('tail', <meshBasicMaterial color={night ? '#ff2a30' : '#7d1a1f'} toneMapped={false} />)}
    </group>
  )
}

export default function Vehicles({ night, animate, compact }) {
  const still = useMemo(parked, [])
  const moving = useMemo(() => traffic(compact ? 6 : 12), [compact])
  const shade = useMemo(() => [
    ...still.cars.map(({ x, z, yaw }) => ({ x: x + 0.3, y: -0.07, z: z + 0.3, w: 3.4, d: 6.2, yaw })),
    ...still.coaches.map(({ x, z, yaw }) => ({ x: x + 0.4, y: -0.07, z: z + 0.4, w: 5, d: 14.5, yaw })),
  ], [still])
  const beams = useMemo(() => still.cars.concat(still.coaches).map(({ x, z, yaw }) => ({ x: x + Math.sin(yaw) * 7, y: -0.06, z: z + Math.cos(yaw) * 7, w: 3, d: 8, yaw })), [still])
  return (
    <group name="vehicles">
      <Fleet make={car} items={still.cars} night={night} />
      <Fleet make={coach} items={still.coaches} night={night} />
      <Fleet make={car} items={moving} night={night} move={animate} />
      <Shadows items={shade} />
      {night && <Pools items={beams} color="#fff0cc" opacity={0.28} />}
    </group>
  )
}
