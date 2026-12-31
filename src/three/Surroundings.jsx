import { useMemo } from 'react'
import { Sky, Stars } from '@react-three/drei'
import { Boxes, noRaycast } from './shapes.jsx'
import Landscape from './exterior/Landscape.jsx'
import Parking from './exterior/Parking.jsx'
import Roads from './exterior/Roads.jsx'
import { isOpenGround } from './exterior/plan.js'

export default function Surroundings({ compact, night, sun }) {
  const items = useMemo(() => {
    let seed = 42
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const buildings = []
    const windows = []
    for (let i = 0; i < (compact ? 55 : 120); i += 1) {
      const a = random() * Math.PI * 2
      const x = Math.cos(a) * (235 + random() * 140)
      const z = Math.sin(a) * (250 + random() * 140)
      const w = 12 + random() * 20
      if (!isOpenGround(x, z, w)) continue
      const h = 8 + random() * 26
      buildings.push({ position: [x, h / 2, z], size: [w, h, w] })
      for (let y = 3; y < h - 1; y += 3.6) {
        if (random() > 0.4) windows.push({ position: [x, y, z], size: [w * 1.02, 0.6, w * (0.3 + random() * 0.72)], color: random() > 0.3 ? '#a8854c' : '#4b6aa8' })
      }
    }
    return { buildings, windows }
  }, [compact])

  return (
    <group>
      {night ? (
        <Stars radius={700} depth={80} count={compact ? 500 : 1400} factor={7} fade speed={0} />
      ) : (
        <Sky distance={1500} sunPosition={sun} turbidity={3.5} rayleigh={1.2} />
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.3, 0]} receiveShadow raycast={noRaycast}>
        <circleGeometry args={[640, 72]} />
        <meshStandardMaterial color={night ? '#10151d' : '#6d7465'} roughness={1} />
      </mesh>
      {/* Run-off inside the bowl */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} scale={[1, 1.62, 1]} receiveShadow raycast={noRaycast}>
        <circleGeometry args={[52, 72]} />
        <meshStandardMaterial color="#27542f" roughness={0.95} />
      </mesh>
      <Roads night={night} />
      <Parking compact={compact} night={night} />
      <Landscape compact={compact} night={night} />
      <Boxes items={items.buildings}>
        <meshStandardMaterial color={night ? '#1a2233' : '#aeb4bf'} roughness={0.8} />
      </Boxes>
      <Boxes items={items.windows}>
        <meshBasicMaterial color={night ? '#ffffff' : '#44506a'} />
      </Boxes>
    </group>
  )
}
