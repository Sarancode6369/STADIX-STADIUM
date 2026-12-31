// Owns the camera: orbit views through CameraControls, and the flight into a seated, look-around view.
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CameraControls } from '@react-three/drei'
import { Box3, CubicBezierCurve3, Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { cameraPose } from './layout.js'
import { seatView } from './seatView.js'

const ORBIT_FOV = 40
const REVEAL_MS = 5500
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10)

/** A pose part-way along the opening flight: far out and low, swinging up and in to the aerial view. */
function revealPose(aspect, k) {
  const [px, py, pz, tx, ty, tz] = cameraPose('overview', 'aerial', null, aspect)
  const distance = Math.hypot(px - tx, py - ty, pz - tz)
  const elevation = Math.asin((py - ty) / distance)
  const azimuth = Math.atan2(px - tx, pz - tz)
  const d = distance * (2.1 - 1.1 * k)
  const e = 0.14 + (elevation - 0.14) * k
  const a = azimuth - 1.25 * (1 - k)
  return [tx + d * Math.cos(e) * Math.sin(a), ty + d * Math.sin(e), tz + d * Math.cos(e) * Math.cos(a), tx, ty, tz]
}
const UP = new Vector3(0, 1, 0)
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const clamp = (v, limit) => Math.max(-limit, Math.min(limit, v))
const facing = (yaw, pitch) => new Quaternion().setFromEuler(new Euler(pitch, yaw, 0, 'YXZ'))
const lookingAt = (from, to) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, to, UP))

/** Wide enough to feel like being there, on both landscape and portrait screens. */
const seatedFov = (aspect) => Math.max(62, Math.min(82, (2 * Math.atan(1 / aspect) * 180) / Math.PI))

export default function CameraRig({ mode, view, blockKey, resetSignal, animate, seat, reveal, onRevealed }) {
  const controls = useRef(null)
  const { camera, gl, size } = useThree()
  const aspect = size.width / size.height
  const inside = mode === 'overview' && (view === 'pitch' || view === 'spectator')
  const placed = useRef(false)
  // phase: 'orbit' | 'flying' (to a seat) | 'seated' | 'leaving'
  const state = useRef({ phase: 'orbit', flight: null, look: { yaw: 0, pitch: 0 }, base: null })
  const latest = useRef(null)
  useEffect(() => {
    latest.current = { mode, view, blockKey, aspect, inside, animate, seat }
  })

  // A new flight always starts from wherever the camera is now, so rapid picks replace each other.
  const fly = (phase, to, quaternion, fov, c1, c2) => {
    state.current.phase = phase
    state.current.flight = {
      curve: new CubicBezierCurve3(camera.position.clone(), c1, c2, to),
      from: camera.quaternion.clone(),
      to: quaternion,
      fov: [camera.fov, fov],
      start: performance.now(),
      duration: latest.current.animate ? 2000 : 0,
    }
  }

  const setLimits = (c) => {
    const now = latest.current
    // Set limits first, otherwise a close view is clamped to the previous minimum.
    c.minDistance = now.inside ? 1 : now.mode === 'seats' ? 8 : 20
    c.maxPolarAngle = Math.PI * (now.inside ? 0.64 : 0.49)
  }

  const leave = () => {
    const now = latest.current
    const pose = cameraPose(now.mode, now.view, now.blockKey, now.aspect)
    const to = new Vector3(...pose.slice(0, 3))
    const { approach } = state.current
    const lift = approach.clone().lerp(to, 0.5)
    lift.y = Math.max(lift.y, 22)
    fly('leaving', to, lookingAt(to, new Vector3(...pose.slice(3))), ORBIT_FOV, approach.clone(), lift)
    state.current.pose = pose
  }

  // Development only: lets the automated checks look from any point.
  useEffect(() => {
    if (import.meta.env.DEV) window.__look = (...pose) => controls.current?.setLookAt(...pose, false)
  }, [])

  useEffect(() => {
    const c = controls.current
    const s = state.current
    // The opening flight owns the camera until it ends or is skipped.
    if (!c || latest.current.seat || reveal) return
    if (s.phase === 'flying' || s.phase === 'seated' || s.phase === 'leaving') {
      leave()
      return
    }
    c.setBoundary(new Box3(new Vector3(-160, 0, -190), new Vector3(160, 60, 190)))
    setLimits(c)
    c.setLookAt(...cameraPose(mode, view, blockKey, aspect), placed.current && animate)
    placed.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, view, blockKey, aspect, resetSignal, animate, inside, seat?.id, reveal])

  const opening = useRef(null)
  useEffect(() => {
    const c = controls.current
    if (!c) return undefined
    c.enabled = !reveal
    opening.current = reveal === 'play' ? { t: 0 } : null
    return () => { opening.current = null }
  }, [reveal])

  useFrame((_, delta) => {
    if (!reveal) return
    // Advance by frames, capped, so a slow first frame cannot swallow the flight.
    const length = (import.meta.env.DEV && window.__revealMs) || REVEAL_MS
    if (opening.current) opening.current.t = Math.min(1, opening.current.t + (Math.min(delta, 0.05) * 1000) / length)
    const t = opening.current?.t ?? 0
    controls.current.setLookAt(...revealPose(latest.current?.aspect ?? aspect, smoother(t)), false)
    controls.current.update(0)
    if (t === 1 && opening.current) {
      opening.current = null
      placed.current = true
      onRevealed()
    }
  })

  useEffect(() => {
    if (!seat) return
    const s = state.current
    controls.current.enabled = false
    const { eye, yaw, pitch, approach } = seatView(seat)
    const toEye = new Vector3(...eye)
    const near = new Vector3(...approach)
    // Dip below the roof line over the pitch side before going in, so the path never cuts the structure.
    const first = camera.position.clone().lerp(near, 0.45)
    first.x *= 0.7
    first.z *= 0.7
    first.y = Math.max(near.y + 3, Math.min(first.y, 24))
    s.base = { yaw, pitch }
    s.look = { yaw: 0, pitch: 0 }
    s.approach = near
    s.eye = toEye
    fly('flying', toEye, facing(yaw, pitch), seatedFov(latest.current.aspect), first, near)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seat?.id])

  // Turning your head: drag or arrow keys, only while seated.
  useEffect(() => {
    const element = gl.domElement
    let last = null
    const turn = (yaw, pitch) => {
      const s = state.current
      if (s.phase !== 'seated') return
      s.look.yaw = clamp(s.look.yaw + yaw, 1.75)
      s.look.pitch = Math.max(-0.55 - s.base.pitch, Math.min(0.7 - s.base.pitch, s.look.pitch + pitch))
    }
    const down = (e) => { last = [e.clientX, e.clientY] }
    const move = (e) => {
      if (!last || !e.buttons) return
      const speed = (camera.fov * Math.PI) / 180 / element.clientHeight
      // Dragging pulls the scene, as with a photo sphere.
      turn((e.clientX - last[0]) * speed, (e.clientY - last[1]) * speed)
      last = [e.clientX, e.clientY]
    }
    const up = () => { last = null }
    const key = (e) => {
      const step = { ArrowLeft: [0.1, 0], ArrowRight: [-0.1, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key]
      if (!step || state.current.phase !== 'seated' || e.target.closest?.('select, input, textarea')) return
      e.preventDefault()
      turn(...step)
    }
    element.addEventListener('pointerdown', down)
    element.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('keydown', key)
    return () => {
      element.removeEventListener('pointerdown', down)
      element.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('keydown', key)
    }
  }, [camera, gl])

  // Runs after CameraControls (priority -1), so it has the last word while the controls are off.
  useFrame(() => {
    const s = state.current
    if (s.phase === 'orbit') return
    const { flight } = s
    let fov
    if (flight) {
      const t = flight.duration ? Math.min(1, (performance.now() - flight.start) / flight.duration) : 1
      const k = ease(t)
      flight.curve.getPoint(k, camera.position)
      // Turn towards the pitch a little ahead of the movement.
      camera.quaternion.slerpQuaternions(flight.from, flight.to, ease(Math.min(1, t * 1.15)))
      fov = flight.fov[0] + (flight.fov[1] - flight.fov[0]) * k
      if (t === 1) {
        s.flight = null
        if (s.phase === 'flying') s.phase = 'seated'
        else {
          s.phase = 'orbit'
          const c = controls.current
          setLimits(c)
          c.setLookAt(...s.pose, false)
          c.enabled = true
        }
      }
    } else {
      // Hold the head still: CameraControls rewrites the position every frame.
      camera.position.copy(s.eye)
      camera.quaternion.copy(facing(s.base.yaw + s.look.yaw, s.base.pitch + s.look.pitch))
      fov = seatedFov(latest.current.aspect)
    }
    const near = s.phase === 'orbit' || s.phase === 'leaving' ? 0.5 : 0.12
    if (camera.fov !== fov || camera.near !== near) {
      camera.fov = fov
      camera.near = near
      camera.updateProjectionMatrix()
    }
  })

  return <CameraControls ref={controls} makeDefault smoothTime={0.5} maxDistance={reveal ? 2000 : 700} />
}
