// Flat light and shadow laid on the ground. Far cheaper than a real lamp for every post.
import { AdditiveBlending } from 'three'
import { noRaycast } from '../shapes.jsx'
import { useDiscs, usePool } from '../nightTextures.js'

export function Pools({ items, color, opacity }) {
  const map = usePool()
  const geometry = useDiscs(items)
  return (
    <mesh geometry={geometry} raycast={noRaycast} renderOrder={1}>
      <meshBasicMaterial map={map} color={color} transparent opacity={opacity} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

export function Shadows({ items, opacity = 0.55 }) {
  const map = usePool()
  const geometry = useDiscs(items)
  return (
    <mesh geometry={geometry} raycast={noRaycast}>
      <meshBasicMaterial map={map} color="#000000" transparent opacity={opacity} depthWrite={false} />
    </mesh>
  )
}
