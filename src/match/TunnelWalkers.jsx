// Two short lines of players who walk out of the tunnel to the touchline, stand, and go back in.
// They stop short of the line, so the match in play is never disturbed.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import clips from './clips.json'
import { createActor, GROUND, play, useKits, releaseActor, useShadowTexture } from './Players.jsx'
import { TUNNEL } from '../three/tunnelPlan.js'
import { Object3D } from 'three'

const base = `${import.meta.env.BASE_URL}match/`
const SPEED = 1.45
const GAP = 1.5 // seconds between one pair and the next
const HOLD = 7 // standing on the touchline
const REST = 4 // out of sight in the tunnel
const PAIRS = 3

// Substitutes: numbers 12 to 17, side by side by team.
const SQUAD = Array.from({ length: PAIRS * 2 }, (_, i) => {
  const team = i % 2
  const pair = Math.floor(i / 2)
  const side = team ? 1 : -1
  // The first pair out walks furthest along the line.
  const spot = [-35.6, side * (1.1 + (PAIRS - 1 - pair) * 1.6)]
  const path = [[TUNNEL.back + 1, side * 0.75], [TUNNEL.mouth + 1, side * 0.75], spot]
  const legs = path.slice(1).map((p, k) => Math.hypot(p[0] - path[k][0], p[1] - path[k][1]))
  return { id: 30 + i, team, role: 'SUB', number: 12 + i, pair, path, legs, length: legs[0] + legs[1] }
})
const LONGEST = Math.max(...SQUAD.map((p) => p.length))
const OUT = LONGEST / SPEED + (PAIRS - 1) * GAP
const CYCLE = OUT * 2 + HOLD + REST

/** Position `d` metres along a walker's path. */
function place(player, d) {
  const first = d <= player.legs[0]
  const [a, b] = first ? [player.path[0], player.path[1]] : [player.path[1], player.path[2]]
  const k = first ? d / player.legs[0] : (d - player.legs[0]) / player.legs[1]
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[0] - a[0], b[1] - a[1])]
}

export default function TunnelWalkers() {
  const [a, b, motion] = useGLTF([`${base}player-a.glb`, `${base}player-b.glb`, `${base}animations.glb`])
  const materials = useKits(SQUAD, 512)
  const actors = useMemo(
    () => materials && SQUAD.map((p, i) => createActor((materials[i].mesh === 'a' ? a : b).scene, materials[i], motion.animations, p)),
    [materials, a, b, motion],
  )
  useEffect(() => () => actors?.forEach(releaseActor), [actors])
  const roots = useRef([])
  const shadows = useRef()
  const shadow = useShadowTexture()
  const dummy = useMemo(() => new Object3D(), [])
  const time = useRef(0)

  useEffect(() => () => actors?.forEach(releaseActor), [actors])

  useFrame((_, delta) => {
    if (!actors) return
    const dt = Math.min(delta, 0.1)
    time.current = (time.current + dt) % CYCLE
    const t = time.current
    SQUAD.forEach((player, i) => {
      const actor = actors[i]
      const delay = player.pair * GAP
      const back = OUT + HOLD + delay
      let d = Math.min(player.length, Math.max(0, (t - delay) * SPEED))
      let turned = false
      if (t > back) {
        d = Math.max(0, player.length - (t - back) * SPEED)
        turned = true
      }
      const [x, z, heading] = place(player, d)
      const moving = d > 0 && d < player.length
      // Waiting players face the pitch; those inside face the way out.
      const goal = moving ? heading + (turned ? Math.PI : 0) : Math.PI / 2
      const root = roots.current[i]
      root.position.set(x, GROUND, z)
      root.rotation.y += Math.atan2(Math.sin(goal - root.rotation.y), Math.cos(goal - root.rotation.y)) * Math.min(1, dt * 7)
      play(actor, moving ? 'walk' : 'idle', 0.3, (player.id * 0.17) % 1)
      actor.current.timeScale = moving ? SPEED / clips.walk.speed : 1
      actor.mixer.update(dt)
      dummy.position.set(x, GROUND + 0.06, z)
      dummy.rotation.set(-Math.PI / 2, 0, 0)
      dummy.updateMatrix()
      shadows.current.setMatrixAt(i, dummy.matrix)
    })
    shadows.current.instanceMatrix.needsUpdate = true
  })

  if (!actors) return null
  return (
    <group name="tunnel-players">
      {actors.map((actor, i) => (
        <group key={i} ref={(node) => { roots.current[i] = node }}>
          <group scale={[actor.width * actor.height, actor.height, actor.width * actor.height]}>
            <primitive object={actor.model} />
          </group>
        </group>
      ))}
      <instancedMesh ref={shadows} args={[null, null, actors.length]} frustumCulled={false} raycast={() => null}>
        <planeGeometry args={[1.1, 1.1]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} />
      </instancedMesh>
    </group>
  )
}
