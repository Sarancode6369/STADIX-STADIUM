// Electric-blue halo marking the seat the camera is heading for.
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, DoubleSide } from 'three'
import { noRaycast } from './shapes.jsx'

export default function SeatGlow({ seat }) {
  const group = useRef(null)
  useFrame(({ clock }) => {
    const swell = 1 + Math.sin(clock.elapsedTime * 3) * 0.08
    group.current.scale.set(swell, 1, swell)
  })
  const material = (opacity) => (
    <meshBasicMaterial color="#e50914" transparent opacity={opacity} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
  )
  return (
    <group position={seat.position}>
      <group ref={group}>
        <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast}>
          <ringGeometry args={[0.36, 0.55, 40]} />
          {material(0.95)}
        </mesh>
        <mesh position={[0, 0.85, 0]} raycast={noRaycast}>
          <cylinderGeometry args={[0.5, 0.5, 0.8, 32, 1, true]} />
          {material(0.16)}
        </mesh>
      </group>
    </group>
  )
}
