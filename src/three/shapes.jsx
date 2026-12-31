// Small building blocks shared by the stadium parts.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Object3D, Vector3 } from 'three'
import { at } from './geometry.js'

export const noRaycast = () => null

/** A surface swept around the ring. `profile(t, s)` gives [v, y] for t along the cross-section. */
export function sweep(profile, { from = 0, to = 1, segments = 192, steps = 1, mirrorU = false } = {}) {
  const position = []
  const uv = []
  const index = []
  for (let i = 0; i <= segments; i += 1) {
    const k = i / segments
    const s = from + (to - from) * k
    for (let j = 0; j <= steps; j += 1) {
      const [v, y] = profile(j / steps, s, k)
      position.push(...at(s, v, y).point)
      uv.push(mirrorU ? 1 - k : k, j / steps)
    }
  }
  for (let i = 0; i < segments; i += 1) {
    for (let j = 0; j < steps; j += 1) {
      const a = i * (steps + 1) + j
      const b = a + steps + 1
      index.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** A flat or sloped strip between two (v, y) points, all around the ring or part of it. */
export const strip = (v0, y0, v1, y1, options) =>
  sweep((t) => [v0 + (v1 - v0) * t, y0 + (y1 - y0) * t], options)

export function Strip({ args, color, emissive = '#000000', glow = 1, roughness = 0.85, metalness = 0.05, cast, envMap = null, envMapIntensity = 1, ...rest }) {
  const geometry = useMemo(() => strip(...args), [args])
  return (
    <mesh geometry={geometry} castShadow={cast} receiveShadow raycast={noRaycast} {...rest}>
      <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={glow} roughness={roughness} metalness={metalness} envMap={envMap} envMapIntensity={envMapIntensity} side={DoubleSide} />
    </mesh>
  )
}

/** Many boxes drawn in one call. Each item: { position, size, yaw?, quaternion?, color? } */
export function Boxes({ items, children, cast, visible = true }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const dummy = new Object3D()
    const color = new Color()
    items.forEach((item, i) => {
      dummy.position.set(...item.position)
      dummy.scale.set(...item.size)
      if (item.quaternion) dummy.quaternion.copy(item.quaternion)
      else dummy.rotation.set(0, item.yaw ?? 0, 0)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
      if (item.color) ref.current.setColorAt(i, color.set(item.color))
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [items])
  return (
    <instancedMesh key={items.length} ref={ref} args={[undefined, undefined, items.length]} castShadow={cast} visible={visible} raycast={noRaycast}>
      <boxGeometry />
      {children}
    </instancedMesh>
  )
}

/** A box stretched from one point to another, for trusses, columns and rails. */
export function beam(a, b, thickness) {
  const from = new Vector3(...a)
  const to = new Vector3(...b)
  const direction = to.clone().sub(from)
  const dummy = new Object3D()
  dummy.lookAt(direction)
  return {
    position: from.add(to).multiplyScalar(0.5).toArray(),
    size: [thickness, thickness, direction.length()],
    quaternion: dummy.quaternion.clone(),
  }
}
