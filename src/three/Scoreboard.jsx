// Two giant LED screens hung beneath the roof, at opposite corners of the bowl.
import { useEffect, useMemo } from 'react'
import { AdditiveBlending, CanvasTexture } from 'three'
import { at } from './geometry.js'
import { noRaycast } from './shapes.jsx'
import { drawCrest } from '../match/crests.js'
import { clockLabel, matchStore, statusLabel, TEAM_KITS } from '../match/store.js'
import { DISPLAY_FONT, useCanvasTexture } from './textures.js'

const W = 1536
const H = 540
// Above the heads of the back rows, under the roof.
const WIDTH = 24
const HEIGHT = (WIDTH * H) / W
const SPOTS = [0.66, 0.095]
const V = 30
const Y = 30.8

function text(ctx, value, x, y, size, color, maxWidth, weight = 800) {
  ctx.font = `${weight} ${size}px ${DISPLAY_FONT}`
  ctx.fillStyle = color
  ctx.fillText(value, x, y, maxWidth)
}

/** A dark line every few pixels, so that the face of the screen reads as rows of lamps. */
let grid
function ledGrid(ctx) {
  if (!grid) {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 5
    const t = tile.getContext('2d')
    t.fillStyle = 'rgba(0,0,0,0.38)'
    t.fillRect(4, 0, 1, 5)
    t.fillRect(0, 4, 5, 1)
    grid = tile
  }
  ctx.fillStyle = ctx.createPattern(grid, 'repeat')
  ctx.fillRect(0, 0, W, H)
}

function drawScreen(ctx, match, state) {
  const goal = state.phase === 'goal'
  const back = ctx.createLinearGradient(0, 0, 0, H)
  back.addColorStop(0, goal ? '#7a0810' : '#1a0b12')
  back.addColorStop(1, goal ? '#2b0307' : '#05060b')
  ctx.fillStyle = back
  ctx.fillRect(0, 0, W, H)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  ctx.fillStyle = '#e50914'
  ctx.fillRect(0, 0, W, 92)
  text(ctx, goal ? 'G O A L !' : 'STADIX STADIUM', W / 2, 50, 64, '#ffffff')

  const codes = [match.homeCode, match.awayCode]
  ;[match.home, match.away].forEach((name, side) => {
    const x = side ? W - 240 : 240
    // A soft wash of the club colour behind its crest.
    const wash = ctx.createRadialGradient(x, 250, 10, x, 250, 260)
    wash.addColorStop(0, `${TEAM_KITS[side].shirt}88`)
    wash.addColorStop(1, `${TEAM_KITS[side].shirt}00`)
    ctx.fillStyle = wash
    ctx.fillRect(x - 260, 92, 520, 340)
    drawCrest(ctx, codes[side], x, 244, 190)
    text(ctx, name.toUpperCase(), x, 392, 60, '#ffffff', 430)
    ctx.fillStyle = TEAM_KITS[side].shirt
    ctx.fillRect(x - 180, 424, 360, 14)
  })

  ctx.shadowColor = '#ffffff'
  ctx.shadowBlur = 24
  text(ctx, `${state.score[0]} - ${state.score[1]}`, W / 2, 224, 250, '#ffffff', 560)
  ctx.shadowColor = '#ffc53d'
  ctx.shadowBlur = 16
  text(ctx, clockLabel(state.clock), W / 2, 388, 110, '#ffd35a', 420)
  ctx.shadowBlur = 0

  ctx.fillStyle = '#10131d'
  ctx.fillRect(0, H - 78, W, 78)
  text(ctx, statusLabel(state).toUpperCase(), W / 2, H - 37, 48, '#ffffff', 600, 700)
  text(ctx, match.competition.toUpperCase(), 240, H - 37, 38, '#9aa4b8', 440, 700)
  text(ctx, 'DEMO MODE', W - 240, H - 37, 38, '#ff6a70', 440, 700)
  ledGrid(ctx)
}

function useHalo() {
  const halo = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 112
    const ctx = canvas.getContext('2d')
    ctx.filter = 'blur(14px)'
    ctx.fillStyle = 'rgba(255,90,100,0.9)'
    ctx.fillRect(30, 26, 196, 60)
    return new CanvasTexture(canvas)
  }, [])
  useEffect(() => () => halo.dispose(), [halo])
  return halo
}

export function Scoreboard({ match, seat, night }) {
  const texture = useCanvasTexture(W, H, (ctx) => drawScreen(ctx, match, matchStore.get()), [match.id])
  const halo = useHalo()
  // Redraw only when what is on the screen changes.
  useEffect(() => {
    let shown = ''
    const redraw = () => {
      const state = matchStore.get()
      const key = `${state.score}|${clockLabel(state.clock)}|${state.phase}|${state.half}`
      if (key === shown) return
      shown = key
      drawScreen(texture.image.getContext('2d'), match, state)
      texture.needsUpdate = true
    }
    redraw()
    return matchStore.subscribe(redraw)
  }, [texture, match])

  // A screen hanging right in front of the viewer's seat is left out.
  const near = (s) => seat && seat.position[1] > 17 && Math.abs(((seat.s - s + 1.5) % 1) - 0.5) < 0.07
  return SPOTS.filter((s) => !near(s)).map((s) => {
    const { point, yaw } = at(s, V, Y)
    return (
      <group key={s} position={point} rotation={[0, yaw + Math.PI, 0]}>
        <mesh position={[0, 0, -0.55]} castShadow raycast={noRaycast}>
          <boxGeometry args={[WIDTH + 1.1, HEIGHT + 1.1, 1]} />
          <meshStandardMaterial color="#141925" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh raycast={noRaycast}>
          <planeGeometry args={[WIDTH, HEIGHT]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
        {/* Red light bars above and below, and the hangers up into the roof */}
        {[-1, 1].map((edge) => (
          <mesh key={edge} position={[0, edge * (HEIGHT / 2 + 0.34), 0.02]} raycast={noRaycast}>
            <boxGeometry args={[WIDTH + 0.6, 0.18, 0.1]} />
            <meshBasicMaterial color="#ff2530" toneMapped={false} />
          </mesh>
        ))}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * WIDTH * 0.36, HEIGHT / 2 + 1.9, -0.55]} raycast={noRaycast}>
            <boxGeometry args={[0.28, 2.8, 0.28]} />
            <meshStandardMaterial color="#8d97a8" metalness={0.8} roughness={0.35} />
          </mesh>
        ))}
        {night && (
          <mesh position={[0, 0, 0.12]} raycast={noRaycast}>
            <planeGeometry args={[WIDTH * 1.3, HEIGHT * 1.9]} />
            <meshBasicMaterial map={halo} transparent opacity={0.16} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
        )}
      </group>
    )
  })
}
