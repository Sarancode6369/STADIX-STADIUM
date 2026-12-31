import { useLayoutEffect } from 'react'
import { drawPitch, useCanvasTexture } from './textures.js'
import { PITCH } from './layout.js'

function drawNet(ctx, w, h) {
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'
  ctx.lineWidth = 2
  for (let i = 0; i <= w; i += 16) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i, h)
    ctx.moveTo(0, i)
    ctx.lineTo(w, i)
    ctx.stroke()
  }
}

function Goal({ side }) {
  const net = useCanvasTexture(256, 256, drawNet)
  const post = (position, size) => (
    <mesh position={position} castShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color="#ffffff" roughness={0.35} emissive="#666666" />
    </mesh>
  )
  const panel = (position, rotation, size) => (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={net} transparent opacity={0.65} side={2} depthWrite={false} />
    </mesh>
  )
  return (
    <group position={[0, 0, side * (PITCH.length / 2)]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}>
      {post([-3.66, 1.22, 0], [0.16, 2.44, 0.16])}
      {post([3.66, 1.22, 0], [0.16, 2.44, 0.16])}
      {post([0, 2.44, 0], [7.48, 0.16, 0.16])}
      {panel([0, 1.22, 2], [0, 0, 0], [7.32, 2.44])}
      {panel([0, 2.44, 1], [-Math.PI / 2, 0, 0], [7.32, 2])}
      {panel([-3.66, 1.22, 1], [0, Math.PI / 2, 0], [2, 2.44])}
      {panel([3.66, 1.22, 1], [0, Math.PI / 2, 0], [2, 2.44])}
    </group>
  )
}

export default function Pitch({ detail = 1024, anisotropy = 8 }) {
  const grass = useCanvasTexture(detail, detail * 1.5, drawPitch, [detail])
  useLayoutEffect(() => { grass.anisotropy = anisotropy }, [grass, anisotropy])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} receiveShadow>
        <planeGeometry args={[PITCH.width + 8, PITCH.length + 8]} />
        <meshStandardMaterial map={grass} roughness={0.92} />
      </mesh>
      <Goal side={1} />
      <Goal side={-1} />
      {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => (
        <group key={`${x}${z}`} position={[(x * PITCH.width) / 2, 0, (z * PITCH.length) / 2]}>
          <mesh position={[0, 0.8, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.05, 0.05, 1.6, 8]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          <mesh position={[0.3, 1.42, 0]} raycast={() => null}>
            <boxGeometry args={[0.55, 0.36, 0.03]} />
            <meshStandardMaterial color="#ef4444" emissive="#7f1d1d" />
          </mesh>
        </group>
      ))}
    </group>
  )
}
