// Digital boards: two animated advertising walls beside the gate, and match information in each plaza.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { at, p } from '../geometry.js'
import { noRaycast } from '../shapes.jsx'
import { useCanvasTexture } from '../textures.js'
import { drawCrest } from '../../match/crests.js'
import { clockLabel, matchStore, statusLabel } from '../../match/store.js'
import { panel, words } from './canvas.js'
import { SIDES } from './plan.js'

const SLIDES = [
  ['FEEL THE GAME', 'STADIX STADIUM', '#e50914'],
  ['MATCH NIGHT', 'Gates A to E now open', '#1c4fd6'],
  ['FAN ZONE', 'Food, drinks and fan shop', '#c77700'],
]

/** One frame of the advert: a slogan over moving stripes and a ball in flight. */
function drawAdvert(ctx, w, h, time) {
  const [title, line, colour] = SLIDES[Math.floor(time / 5) % SLIDES.length]
  const t = (time % 5) / 5
  panel(ctx, w, h, '#160a12', '#05050a')
  ctx.save()
  ctx.globalAlpha = 0.85
  ctx.fillStyle = colour
  for (let i = -2; i < 9; i += 1) {
    const x = i * 90 + ((time * 40) % 90)
    ctx.globalAlpha = 0.14 + (i % 3) * 0.08
    ctx.beginPath()
    ctx.moveTo(x, h)
    ctx.lineTo(x + 46, h)
    ctx.lineTo(x + 176, 0)
    ctx.lineTo(x + 130, 0)
    ctx.fill()
  }
  ctx.restore()
  // The ball.
  const bx = -40 + (w + 80) * t
  const by = h * 0.3 - Math.sin(Math.PI * t) * h * 0.14
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(bx, by, 20, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#15151c'
  for (let k = 0; k < 5; k += 1) {
    const a = time * 4 + (k * Math.PI * 2) / 5
    ctx.beginPath()
    ctx.arc(bx + Math.cos(a) * 12, by + Math.sin(a) * 12, 4, 0, Math.PI * 2)
    ctx.fill()
  }
  const rise = Math.min(1, t * 6)
  ctx.globalAlpha = rise
  words(ctx, title, w / 2, h * 0.55 + (1 - rise) * 30, h * 0.24, '#ffffff', w * 0.92)
  words(ctx, line.toUpperCase(), w / 2, h * 0.78, h * 0.09, '#ffd2d4', w * 0.88, 700)
  ctx.globalAlpha = 1
  words(ctx, 'STADIX', w / 2, h * 0.93, h * 0.09, '#ff3b41', w * 0.5)
}

function drawInfo(ctx, w, h, match) {
  const state = matchStore.get()
  panel(ctx, w, h, '#170b12', '#06070c')
  ctx.fillStyle = '#e50914'
  ctx.fillRect(0, 0, w, 74)
  words(ctx, 'STADIX MATCH CENTRE', w / 2, 40, 44, '#ffffff', w - 30)
  drawCrest(ctx, match.homeCode, w * 0.18, h * 0.43, 130)
  drawCrest(ctx, match.awayCode, w * 0.82, h * 0.43, 130)
  words(ctx, `${state.score[0]} - ${state.score[1]}`, w / 2, h * 0.39, 120, '#ffffff', w * 0.42)
  words(ctx, `${clockLabel(state.clock)}  ${statusLabel(state).toUpperCase()}`, w / 2, h * 0.58, 36, '#ffd35a', w * 0.46, 700)
  words(ctx, `${match.home.toUpperCase()}  v  ${match.away.toUpperCase()}`, w / 2, h * 0.73, 36, '#ffffff', w - 40, 700)
  words(ctx, `${match.competition.toUpperCase()}  |  DEMO MODE`, w / 2, h * 0.89, 30, '#9aa4b8', w - 40, 700)
}

function Frame({ position, yaw, size, map, legs }) {
  const [w, h] = size
  return (
    <group position={position} rotation={[0, yaw, 0]}>
      <mesh position={[0, 0, -0.22]} castShadow raycast={noRaycast}>
        <boxGeometry args={[w + 0.5, h + 0.5, 0.4]} />
        <meshStandardMaterial color="#12151d" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh raycast={noRaycast}>
        <planeGeometry args={size} />
        <meshBasicMaterial map={map} toneMapped={false} />
      </mesh>
      <mesh position={[0, -h / 2 - 0.34, 0]} raycast={noRaycast}>
        <boxGeometry args={[w + 0.5, 0.12, 0.1]} />
        <meshBasicMaterial color="#ff1f2b" toneMapped={false} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * w * 0.36, -h / 2 - legs / 2, -0.25]} castShadow raycast={noRaycast}>
          <boxGeometry args={[0.28, legs, 0.28]} />
          <meshStandardMaterial color="#8d97a8" metalness={0.85} roughness={0.3} />
        </mesh>
      ))}
    </group>
  )
}

export default function Screens({ match, animate }) {
  const advert = useCanvasTexture(640, 384, (ctx, w, h) => drawAdvert(ctx, w, h, 2))
  const info = useCanvasTexture(640, 384, (ctx, w, h) => drawInfo(ctx, w, h, match), [match.id])
  const drawn = useRef(0)
  useFrame((state) => {
    // Ten pictures a second is plenty for a billboard.
    const now = state.clock.elapsedTime
    if (!animate || now - drawn.current < 0.1) return
    drawn.current = now
    drawAdvert(advert.image.getContext('2d'), 640, 384, now)
    advert.needsUpdate = true
  })
  useEffect(() => {
    let shown = ''
    const redraw = () => {
      const state = matchStore.get()
      const key = `${state.score}|${clockLabel(state.clock).slice(0, 4)}|${state.phase}|${state.half}`
      if (key === shown) return
      shown = key
      drawInfo(info.image.getContext('2d'), 640, 384, match)
      info.needsUpdate = true
    }
    redraw()
    return matchStore.subscribe(redraw)
  }, [info, match])

  const walls = useMemo(() => SIDES.map((side) => {
    const s = 0.25 - side * 0.037
    return { side, position: p(s, 45, 6.8), yaw: at(s, 45).yaw }
  }), [])

  return (
    <group name="screens">
      {walls.map((wall) => <Frame key={wall.side} position={wall.position} yaw={wall.yaw} size={[10, 6]} legs={3.8} map={advert} />)}
      {SIDES.map((side) => <Frame key={side} position={[side * 33, 4.6, 212]} yaw={-side * 0.2} size={[7, 4.2]} legs={2.5} map={info} />)}
    </group>
  )
}
