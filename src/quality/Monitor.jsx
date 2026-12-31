// Watches the frame rate while Auto is on and asks for a lighter or fuller step.
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { createController } from './controller.js'
import { STEPS } from './profiles.js'
import { qualityStore } from './store.js'

const WINDOW = 2 // seconds

export default function Monitor({ active, tier }) {
  const controller = useRef(null)
  const sample = useRef({ time: 0, frames: 0, skip: 1 })

  useEffect(() => {
    controller.current = createController()
    sample.current = { time: 0, frames: 0, skip: 1 }
  }, [tier, active])

  useFrame((_, delta) => {
    const s = sample.current
    // A hidden tab or a long stall says nothing about how fast the device draws.
    if (!active || document.hidden || delta > 5) return
    s.time += delta
    s.frames += 1
    if (s.time < WINDOW || s.frames < 3) return
    const fps = s.frames / s.time
    s.time = s.frames = 0
    if (s.skip > 0) {
      s.skip -= 1
      return
    }
    const step = controller.current.sample(fps, performance.now())
    qualityStore.setStep(step)
    if (step === STEPS.length - 1 && fps < 20 && tier !== 'performance') qualityStore.struggled()
    if (import.meta.env.DEV) window.__fps = fps
  })
  return null
}
