import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { AnimationMixer, CanvasTexture, DoubleSide, LoopOnce, MeshStandardMaterial, Object3D, Quaternion, SRGBColorSpace, TextureLoader, Vector3 } from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import faces from './faces.json'
import clips from './clips.json'
import { loadImage, paintKit } from './kits.js'
import { TEAM_KITS } from './store.js'
import { retrying } from '../quality/assets.js'
import { qualityStore } from '../quality/store.js'
import { useQualityState } from '../quality/useQuality.js'

const base = `${import.meta.env.BASE_URL}match/`
export const GROUND = 0.05
const HIP = 0.95
const GAITS = ['idle', 'walk', 'jog', 'run', 'sprint']
const UP_FROM = [0.25, 1.9, 2.9, 4.5] // speed at which each next gait takes over

/** Loads the textures the players share and paints their individual ones. */
/** Stops an actor and frees the bone texture its skeleton uploaded. */
export function releaseActor(actor) {
  actor.mixer.stopAllAction()
  actor.model.traverse((part) => part.skeleton?.dispose())
}

export function useKits(players, size) {
  const [materials, setMaterials] = useState(null)
  const { retry } = useQualityState()
  useEffect(() => {
    let live = true
    const made = []
    const release = () => made.forEach((item) => item.dispose())
    const loader = new TextureLoader()
    const texture = async (file, srgb = true) => {
      const t = await retrying(() => loader.loadAsync(base + file))
      t.flipY = false
      if (srgb) t.colorSpace = SRGBColorSpace
      made.push(t)
      return t
    }
    async function build() {
      await document.fonts.load('800 64px "Barlow Condensed"')
      const [body, mask, normal, hair, ...heads] = await Promise.all([
        loadImage(`${base}body.jpg`),
        loadImage(`${base}kit-mask.png`),
        texture('body-normal.jpg', false),
        texture('hair-b.png'),
        ...faces.map((_, i) => texture(`face${i}.jpg`)),
      ])
      const hairMaterial = new MeshStandardMaterial({ map: hair, alphaTest: 0.4, side: DoubleSide, roughness: 0.8 })
      const list = players.map((p) => {
        const face = (p.id * 7 + 3) % faces.length
        const map = paintKit({ body, mask, size, kit: TEAM_KITS[p.team], number: p.number, keeper: p.role === 'GK', tint: faces[face].tint })
        made.push(map)
        return {
          mesh: faces[face].mesh,
          body: new MeshStandardMaterial({ map, normalMap: normal, roughness: 0.72 }),
          head: new MeshStandardMaterial({ map: heads[face], roughness: 0.62 }),
          opacity: hairMaterial,
        }
      })
      made.push(hairMaterial, ...list.flatMap((m) => [m.body, m.head]))
      if (live) setMaterials({ list, release })
      else release()
    }
    build().catch((error) => {
      console.warn(error)
      if (live) qualityStore.fail('Players')
    })
    return () => { live = false }
  }, [players, size, retry])
  useEffect(() => () => materials?.release(), [materials])
  return materials?.list ?? null
}

// ---- posing individual bones on top of the captured clips ----
const qa = new Quaternion()
const qb = new Quaternion()
const identity = new Quaternion()
const from = new Vector3()
const to = new Vector3()
const dir = new Vector3()
const axis = new Vector3()

/** Applies a rotation given in world space to one bone. */
function turnBone(bone, world) {
  bone.parent.getWorldQuaternion(qa)
  bone.quaternion.premultiply(qa).premultiply(world).premultiply(qa.invert())
  bone.updateMatrixWorld(true)
}

/** Swings a bone so the segment down to `child` points along `target`. */
function pointBone(bone, child, target, weight) {
  bone.getWorldPosition(from)
  child.getWorldPosition(to)
  qb.setFromUnitVectors(to.sub(from).normalize(), target)
  turnBone(bone, qb.slerp(identity, 1 - weight))
}

function bend(bone, worldAxis, angle) {
  turnBone(bone, qb.setFromAxisAngle(worldAxis, angle))
}

const ramp = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)))
const ease = (v) => v * v * (3 - 2 * v)

export function createActor(template, materials, animations, player) {
  const model = clone(template)
  model.traverse((node) => {
    if (!node.isMesh) return
    node.material = materials[node.material.name] ?? node.material
    node.frustumCulled = false
    node.raycast = () => {}
  })
  const bone = (name) => model.getObjectByName(`Bip01_${name}`)
  const mixer = new AnimationMixer(model)
  const actions = Object.fromEntries(animations.map((clip) => [clip.name, mixer.clipAction(clip)]))
  actions.kick.setLoop(LoopOnce, 1)
  actions.kick.clampWhenFinished = true
  return {
    model,
    mixer,
    actions,
    current: null,
    gait: 0,
    act: null,
    // Different heights and builds.
    height: (player.role === 'GK' ? 1.05 : 0.955) + ((player.id * 37) % 11) * 0.0075,
    width: 0.95 + ((player.id * 53) % 9) * 0.0125,
    bones: Object.fromEntries(['Spine1', 'L_UpperArm', 'L_Forearm', 'L_Hand', 'R_UpperArm', 'R_Forearm', 'R_Hand', 'L_Thigh', 'L_Calf', 'L_Foot', 'R_Thigh', 'R_Calf', 'R_Foot'].map((n) => [n, bone(n)])),
  }
}

export function play(actor, name, fade, offset) {
  const next = actor.actions[name]
  if (actor.current === next) return
  const previous = actor.current
  next.reset()
  if (offset !== undefined) next.time = offset * next.getClip().duration
  next.play()
  if (previous) next.crossFadeFrom(previous, fade, false)
  actor.current = next
}

function animate(actor, player, match, delta) {
  const speed = Math.hypot(player.vx, player.vz)
  const action = player.action
  const kind = action?.kind
  const started = action && action !== actor.act
  actor.act = action

  if (kind === 'kick' || kind === 'tackle') {
    if (started) {
      actor.current?.fadeOut(0.1)
      const kickAction = actor.actions.kick
      actor.current = null
      kickAction.reset().setEffectiveTimeScale(clips.kick.contact / 0.3).fadeIn(0.1).play()
      actor.current = kickAction
    }
  } else if (kind === 'cheer') {
    play(actor, ['cheer', 'cheer2', 'clap'][player.id % 3], 0.35, started ? (player.id * 0.13) % 1 : undefined)
    actor.current.timeScale = 1
  } else {
    // Gait by speed, with a little hysteresis so it does not flicker.
    let gait = actor.gait
    while (gait < 4 && speed > UP_FROM[gait] * 1.08) gait += 1
    while (gait > 0 && speed < UP_FROM[gait - 1] * 0.92) gait -= 1
    if (kind) gait = 0
    const previous = actor.current
    // Keep the stride phase when changing between walking and running.
    const phase = previous && actor.gait > 0 && gait > 0 ? (previous.time / previous.getClip().duration) % 1 : (player.id * 0.17) % 1
    actor.gait = gait
    play(actor, GAITS[gait], 0.22, phase)
    // Stride rate follows ground speed so the feet do not skate; backpedalling plays in reverse.
    const forward = Math.sin(player.heading) * player.vx + Math.cos(player.heading) * player.vz
    actor.current.timeScale = gait === 0 ? 1 : Math.max(0.55, Math.min(1.7, speed / clips[GAITS[gait]].speed)) * (forward < -0.3 ? -1 : 1)
  }
  actor.mixer.update(delta)
}

/** Jumps, slides and dives are posed here, on top of whatever clip is running. */
function pose(actor, player, pivot, root, ball) {
  const action = player.action
  const t = player.t
  const b = actor.bones
  let y = 0
  let pitch = 0
  let roll = 0
  if (action?.kind === 'header') {
    y = Math.sin(Math.PI * ramp(t, 0.02, 0.62)) * 0.48
  } else if (action?.kind === 'slide') {
    const w = ease(ramp(t, 0, 0.22)) * (1 - ease(ramp(t, 0.95, 1.5)))
    pitch = -1.22 * w
    y = -0.7 * w
  } else if (action?.kind === 'dive') {
    const w = ease(ramp(t, 0, 0.24)) * (1 - ease(ramp(t, 1.0, 1.5)))
    const fall = ease(ramp(t, 0.38, 0.85))
    roll = -action.side * action.amount * 1.45 * w
    const reachY = Math.max(0.45, Math.min(1.35, action.height * 0.8))
    y = (reachY + (0.28 - reachY) * fall * action.amount - HIP) * w * Math.max(0.35, action.amount)
  }
  pivot.position.y = HIP + y
  pivot.rotation.set(pitch, 0, roll)
  if (!action && !(player.role === 'GK' && ball.owner === player)) return
  root.updateMatrixWorld(true)

  if (action?.kind === 'header') {
    const air = Math.sin(Math.PI * ramp(t, 0.02, 0.62))
    axis.set(Math.cos(player.heading), 0, -Math.sin(player.heading)) // the player's left-to-right axis
    bend(b.L_Calf, axis, 1.1 * air)
    bend(b.R_Calf, axis, 0.8 * air)
    // Arch back on take-off, then snap the head through the ball.
    bend(b.Spine1, axis, -0.35 * air + 0.7 * Math.sin(Math.PI * ramp(t, 0.24, 0.5)))
  } else if (action?.kind === 'slide') {
    const w = ease(ramp(t, 0, 0.22)) * (1 - ease(ramp(t, 0.95, 1.5)))
    const fx = Math.sin(player.heading)
    const fz = Math.cos(player.heading)
    // Leading leg stretched along the grass, the other folded underneath.
    dir.set(fx, -0.06, fz).normalize()
    pointBone(b.R_Thigh, b.R_Calf, dir, w)
    pointBone(b.R_Calf, b.R_Foot, dir, w)
    pointBone(b.L_Thigh, b.L_Calf, dir.set(fx * 0.9, 0.3, fz * 0.9).normalize(), w)
    pointBone(b.L_Calf, b.L_Foot, dir.set(-fx * 0.3, -0.7, -fz * 0.3).normalize(), w)
    for (const [side, sign] of [['L', 1], ['R', -1]]) {
      dir.set(fz * sign * 0.8 - fx * 0.4, -0.35, -fx * sign * 0.8 - fz * 0.4).normalize()
      pointBone(b[`${side}_UpperArm`], b[`${side}_Forearm`], dir, w)
    }
  } else if (action?.kind === 'dive') {
    const w = ease(ramp(t, 0, 0.2)) * (1 - ease(ramp(t, 1.0, 1.5)))
    // Both arms stretch past the head towards the ball.
    pivot.getWorldQuaternion(qa)
    const overhead = new Vector3(0, 1, 0).applyQuaternion(qa)
    const ahead = new Vector3(Math.sin(player.heading), 0.15, Math.cos(player.heading))
    const target = overhead.lerp(ahead, Math.max(0, 0.75 - action.amount)).normalize()
    for (const side of ['L', 'R']) {
      pointBone(b[`${side}_UpperArm`], b[`${side}_Forearm`], target, w)
      pointBone(b[`${side}_Forearm`], b[`${side}_Hand`], target, w)
    }
  } else if (!action) {
    // Keeper cradling the ball.
    for (const [side, sign] of [['L', 1], ['R', -1]]) {
      const fx = Math.sin(player.heading)
      const fz = Math.cos(player.heading)
      pointBone(b[`${side}_UpperArm`], b[`${side}_Forearm`], dir.set(fx * 0.4 + fz * sign * 0.3, -0.9, fz * 0.4 - fx * sign * 0.3).normalize(), 1)
      pointBone(b[`${side}_Forearm`], b[`${side}_Hand`], dir.set(fx - fz * sign * 0.3, 0.1, fz + fx * sign * 0.3).normalize(), 1)
    }
  }
}

export function useShadowTexture() {
  return useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const ctx = canvas.getContext('2d')
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32)
    g.addColorStop(0, 'rgba(0,0,0,0.55)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
    return new CanvasTexture(canvas)
  }, [])
}

const PLAYER_FILES = [`${base}player-a.glb`, `${base}player-b.glb`, `${base}animations.glb`]
export const clearPlayers = () => useGLTF.clear(PLAYER_FILES)

export default function Players({ match, kit }) {
  const [a, b, motion] = useGLTF(PLAYER_FILES)
  const materials = useKits(match.state.players, kit)
  const actors = useMemo(
    () => materials && match.state.players.map((p, i) => createActor((materials[i].mesh === 'a' ? a : b).scene, materials[i], motion.animations, p)),
    [materials, match, a, b, motion],
  )
  const roots = useRef([])
  const pivots = useRef([])
  const shadows = useRef()
  const shadow = useShadowTexture()
  const dummy = useMemo(() => new Object3D(), [])

  useEffect(() => () => actors?.forEach(releaseActor), [actors])

  useFrame((_, delta) => {
    if (!actors) return
    const dt = Math.min(delta, 0.1)
    const { players, ball } = match.state
    players.forEach((player, i) => {
      const root = roots.current[i]
      const pivot = pivots.current[i]
      if (!root) return
      root.position.set(player.x, GROUND, player.z)
      root.rotation.y = player.heading
      animate(actors[i], player, match.state, dt)
      pose(actors[i], player, pivot, root, ball)
      const sliding = player.action?.kind === 'slide' || player.action?.kind === 'dive'
      dummy.position.set(player.x, GROUND + 0.012, player.z)
      dummy.rotation.set(-Math.PI / 2, 0, 0)
      dummy.scale.setScalar(sliding ? 1.9 : 1.15)
      dummy.updateMatrix()
      shadows.current.setMatrixAt(i, dummy.matrix)
    })
    shadows.current.instanceMatrix.needsUpdate = true
  })

  if (!actors) return null
  return (
    <group name="match-players">
      {actors.map((actor, i) => (
        <group key={i} ref={(node) => { roots.current[i] = node }}>
          <group ref={(node) => { pivots.current[i] = node }} position={[0, HIP, 0]}>
            <group position={[0, -HIP, 0]} scale={[actor.width * actor.height, actor.height, actor.width * actor.height]}>
              <primitive object={actor.model} />
            </group>
          </group>
        </group>
      ))}
      <instancedMesh ref={shadows} args={[null, null, actors.length]} frustumCulled={false} raycast={() => null}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} />
      </instancedMesh>
    </group>
  )
}
