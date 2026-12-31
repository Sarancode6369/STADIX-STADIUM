// Shared lighting clock. One object is updated per frame and read by every light and glow.
import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

export const RED = '#e50914'

const clamp = (v) => Math.min(1, Math.max(0, v))
export const smooth = (v) => {
  const k = clamp(v)
  return k * k * (3 - 2 * k)
}

/** Night effect level (0..1) for something that switches on `delay` seconds into the introduction. */
export const power = (rig, delay = 0, duration = 1) => smooth((rig.intro - delay) / duration) * clamp(rig.mix * 2 - 1)

/** A very slow, very small swell. Never a blink. */
export const breathe = (rig, phase = 0, depth = 0.03) => (rig.animate ? 1 + Math.sin(rig.time * 0.9 + phase) * depth : 1)

/**
 * Advances the rig: the day/night cross-fade and the introduction sequence.
 * Returns the rig and whether scenery should currently use its night materials.
 */
export function useLightingRig({ night, mode, animate, ready, reveal }) {
  const rig = useRef({ mix: night ? 1 : 0, intro: 0, time: 0, focus: 1, seats: 0, animate })
  const [dark, setDark] = useState(night)
  return { rig, dark, setDark, night, mode, animate, ready, reveal }
}

export function Director({ control }) {
  const { rig, setDark, night, mode, animate, ready, reveal } = control
  const gl = useThree((s) => s.gl)
  const started = useRef(null)
  const ease = useRef({ night, animate, mode, ready, reveal })
  // During the opening flight the lights come up at half speed, out of near darkness.
  const flight = useRef(Boolean(reveal))
  useEffect(() => {
    ease.current = { night, animate, mode, ready, reveal }
  }, [night, animate, mode, ready, reveal])

  useFrame((state, delta) => {
    const want = ease.current
    const r = rig.current
    const step = Math.min(delta, 0.1)
    r.animate = want.animate
    r.time = state.clock.elapsedTime
    const goal = want.night ? 1 : 0
    r.mix = want.animate ? r.mix + Math.sign(goal - r.mix) * Math.min(Math.abs(goal - r.mix), step / 1.4) : goal
    if (want.reveal === 'wait') started.current = null
    else if (want.ready && started.current === null) started.current = performance.now()
    const since = started.current === null ? 0 : (performance.now() - started.current) / 1000
    // Skipping the flight brings everything straight up.
    if (flight.current && !want.reveal) {
      flight.current = false
      started.current = performance.now() - 60000
    }
    r.intro = !want.animate && started.current !== null ? 60 : since * (flight.current ? 0.55 : 1)
    const toward = (value, target) => value + (target - value) * Math.min(1, step * 4)
    r.focus = toward(r.focus, want.mode === 'overview' ? 1 : 0)
    r.seats = toward(r.seats, want.mode === 'seats' ? 1 : 0)
    // Dip the exposure mid-transition so the change of sky is not a hard cut.
    const dawn = flight.current ? 0.16 + 0.84 * smooth(since / 3.5) : 1
    gl.toneMappingExposure = dawn * (1 - 0.55 * (1 - Math.abs(r.mix * 2 - 1)) ** 2)
    setDark(r.mix > 0.5)
  })
  return null
}
