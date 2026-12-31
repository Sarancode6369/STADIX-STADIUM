// Fixtures around the pitch: LED boards, tunnel and dugouts.
import { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { matchStore } from '../match/store.js'
import { DISPLAY_FONT, useCanvasTexture } from './textures.js'

const noRaycast = () => null

function drawBoard(ctx, w, h) {
  ctx.fillStyle = '#0c0506'
  ctx.fillRect(0, 0, w, h)
  ctx.font = `800 92px ${DISPLAY_FONT}`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  ctx.fillText('S T A D I X', w * 0.27, h / 2 + 4)
  ctx.fillStyle = '#ff3b41'
  ctx.fillText('FEEL THE GAME', w * 0.75, h / 2 + 4)
  ctx.fillStyle = '#e50914'
  ctx.fillRect(w * 0.5 - 8, 24, 16, h - 48)
}

function drawGoalBoard(ctx, w, h) {
  ctx.fillStyle = '#b00710'
  ctx.fillRect(0, 0, w, h)
  ctx.font = `800 100px ${DISPLAY_FONT}`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  ctx.fillText('G O A L !', w * 0.27, h / 2 + 4)
  ctx.fillText('S T A D I X', w * 0.75, h / 2 + 4)
}

export function Boards({ animate }) {
  const long = useCanvasTexture(1024, 128, drawBoard)
  const short = useCanvasTexture(1024, 128, drawBoard)
  useLayoutEffect(() => {
    long.repeat.set(6, 1)
    short.repeat.set(3.5, 1)
  }, [long, short])
  const celebrating = useRef(false)
  useFrame(({ clock }, delta) => {
    // The boards switch to a goal animation while the teams celebrate.
    const goal = matchStore.get().phase === 'goal'
    if (goal !== celebrating.current) {
      celebrating.current = goal
      for (const texture of [long, short]) {
        ;(goal ? drawGoalBoard : drawBoard)(texture.image.getContext('2d'), 1024, 128)
        texture.needsUpdate = true
      }
    }
    if (!animate) return
    const speed = goal ? 0.3 : 0.06
    long.offset.x += delta * speed
    short.offset.x += delta * speed
    const flash = goal ? 0.75 + 0.25 * Math.sign(Math.sin(clock.elapsedTime * 9)) : 1
    for (const material of materials.current) material?.color.setScalar(flash)
  })
  const materials = useRef([])
  const board = (slot, position, rotation, width, map) => (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.65, 0]} raycast={noRaycast}>
        <boxGeometry args={[width, 1.15, 0.2]} />
        <meshStandardMaterial color="#10131b" />
      </mesh>
      <mesh position={[0, 0.65, 0.11]} raycast={noRaycast}>
        <planeGeometry args={[width, 1]} />
        <meshBasicMaterial ref={(m) => { materials.current[slot] = m }} map={map} toneMapped={false} />
      </mesh>
    </group>
  )
  return (
    <group>
      {board(0, [-38.6, 0, -30], Math.PI / 2, 46, long)}
      {board(1, [-38.6, 0, 30], Math.PI / 2, 46, long)}
      {board(2, [38.6, 0, 0], -Math.PI / 2, 100, long)}
      {board(3, [0, 0, -57.6], 0, 60, short)}
      {board(4, [0, 0, 57.6], Math.PI, 60, short)}
    </group>
  )
}

export function Dugouts() {
  const box = (position, size, color, extra) => (
    <mesh position={position} castShadow raycast={noRaycast}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} {...extra} />
    </mesh>
  )
  return (
    <group position={[-7.2, 0, 0]}>
      {/* Dugouts either side */}
      {[-13, 13].map((z) => (
        <group key={z} position={[-35.5, 0, z]}>
          {box([-0.6, 1, 0], [0.2, 2, 9], '#1c1c1f')}
          {box([0, 2.1, 0], [1.7, 0.15, 9], '#d7dbe0', { transparent: true, opacity: 0.55 })}
          {[-3, -1.5, 0, 1.5, 3].map((s) => (
            <group key={s}>{box([-0.1, 0.55, s], [0.7, 0.9, 0.7], '#c40812')}</group>
          ))}
        </group>
      ))}
    </group>
  )
}
