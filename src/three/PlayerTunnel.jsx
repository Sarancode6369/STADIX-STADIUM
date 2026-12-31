// The players' tunnel in the middle of the west side: a dark steel passage with LED strips.
import { useLoader } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { SRGBColorSpace, TextureLoader } from 'three'
import logo from '../assets/stadix-logo-cutout.png'
import Optional from '../components/Optional.jsx'
import { clearPlayers } from '../match/Players.jsx'
import TunnelWalkers from '../match/TunnelWalkers.jsx'
import { TUNNEL } from './tunnelPlan.js'
import { DISPLAY_FONT, useCanvasTexture } from './textures.js'
import { noRaycast } from './shapes.jsx'

const { back, mouth, inner, height } = TUNNEL
const length = mouth - back
const middle = (mouth + back) / 2
const outer = inner + 0.55

function Box({ at, size, color, glow, radius, ...material }) {
  const shared = { position: at, raycast: noRaycast }
  const paint = glow ? <meshBasicMaterial color={color} toneMapped={false} /> : <meshStandardMaterial color={color} {...material} />
  if (radius) return <RoundedBox args={size} radius={radius} smoothness={3} castShadow {...shared}>{paint}</RoundedBox>
  return (
    <mesh castShadow={!glow} {...shared}>
      <boxGeometry args={size} />
      {paint}
    </mesh>
  )
}

const steel = { metalness: 0.85, roughness: 0.34 }

function drawSign(ctx, w, h) {
  ctx.fillStyle = '#0b0c11'
  ctx.fillRect(0, 0, w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffffff'
  ctx.font = `800 130px ${DISPLAY_FONT}`
  ctx.fillText('S T A D I X', w / 2, h * 0.43)
  ctx.fillStyle = '#ff3b41'
  ctx.font = `700 44px ${DISPLAY_FONT}`
  ctx.fillText("PLAYERS' TUNNEL", w / 2, h * 0.82)
}

function Crest({ z }) {
  const map = useLoader(TextureLoader, logo, undefined)
  const { width, height: h } = map.image
  return (
    <mesh position={[mouth + 0.36, height + 0.95, z]} rotation={[0, Math.PI / 2, 0]} raycast={noRaycast}>
      <planeGeometry args={[(1.05 * width) / h, 1.05]} />
      <meshBasicMaterial map={map} map-colorSpace={SRGBColorSpace} transparent toneMapped={false} />
    </mesh>
  )
}

const clearCrest = () => useLoader.clear(TextureLoader, logo)

export default function PlayerTunnel({ players }) {
  const sign = useCanvasTexture(768, 224, drawSign)
  const ribs = Array.from({ length: 6 }, (_, i) => back + 0.7 + (i * (length - 0.9)) / 5)
  return (
    <group>
      {/* Walls, roof and the dark far end */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box at={[middle, height / 2, side * (inner + 0.27)]} size={[length, height, 0.55]} color="#1a1e27" radius={0.08} {...steel} />
          {/* Lit strips: white under the roof, red along the floor */}
          <Box at={[middle, height - 0.16, side * (inner - 0.05)]} size={[length - 0.3, 0.07, 0.07]} color="#eaf4ff" glow />
          <Box at={[middle, 0.16, side * (inner - 0.05)]} size={[length - 0.3, 0.08, 0.07]} color="#ff1f2b" glow />
          <Box at={[middle, 1.15, side * (outer + 0.01)]} size={[length - 0.6, 0.09, 0.03]} color="#ff1f2b" glow />
        </group>
      ))}
      <Box at={[middle, height + 0.17, 0]} size={[length, 0.34, outer * 2 + 0.1]} color="#232834" radius={0.1} {...steel} />
      <Box at={[back + 0.08, height / 2, 0]} size={[0.1, height, inner * 2]} color="#06070a" roughness={1} />
      {ribs.map((x) => (
        <group key={x}>
          {[-1, 1].map((side) => (
            <Box key={side} at={[x, height / 2, side * (outer + 0.04)]} size={[0.22, height + 0.1, 0.1]} color="#5b6474" {...steel} />
          ))}
          <Box at={[x, height + 0.38, 0]} size={[0.22, 0.1, outer * 2 + 0.18]} color="#5b6474" {...steel} />
          <Box at={[x, height - 0.03, 0]} size={[0.08, 0.04, inner * 1.5]} color="#cfe0ff" glow />
        </group>
      ))}

      {/* The mouth: a heavier frame, outlined in red, with the name above it */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box at={[mouth + 0.05, (height + 0.3) / 2, side * (inner + 0.34)]} size={[0.45, height + 0.3, 0.68]} color="#0d0f15" radius={0.08} {...steel} />
          <Box at={[mouth + 0.3, height / 2, side * (inner + 0.04)]} size={[0.05, height, 0.08]} color="#ff1f2b" glow />
        </group>
      ))}
      <Box at={[mouth + 0.05, height + 0.93, 0]} size={[0.5, 1.3, outer * 2 + 0.45]} color="#0d0f15" radius={0.12} {...steel} />
      <Box at={[mouth + 0.33, height + 0.27, 0]} size={[0.05, 0.08, inner * 2 + 0.15]} color="#ff1f2b" glow />
      <mesh position={[mouth + 0.32, height + 0.95, 0.55]} rotation={[0, Math.PI / 2, 0]} raycast={noRaycast}>
        <planeGeometry args={[3.5, 1.02]} />
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>
      <Optional name="Tunnel crest" clear={clearCrest}>
        <Crest z={-2.05} />
        <Crest z={2.9} />
      </Optional>

      {/* Floor: a dark mat out to the touchline, edged with inset lights */}
      <Box at={[middle, 0.07, 0]} size={[length, 0.05, inner * 2]} color="#15171d" roughness={0.9} />
      <Box at={[(mouth - 35) / 2, 0.07, 0]} size={[-35 - mouth, 0.03, inner * 2]} color="#32070b" roughness={0.95} />
      {Array.from({ length: 22 }, (_, i) => back + 1 + i * ((-35.6 - back - 1) / 21)).map((x) => (
        <group key={x}>
          {[-1, 1].map((side) => (
            <Box key={side} at={[x, 0.11, side * (inner - 0.28)]} size={[0.28, 0.02, 0.1]} color="#fff2d6" glow />
          ))}
        </group>
      ))}
      {players && (
        <Optional name="Players" clear={clearPlayers}>
          <TunnelWalkers />
        </Optional>
      )}
    </group>
  )
}
