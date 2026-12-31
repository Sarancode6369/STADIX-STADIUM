import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import logo from '../assets/stadix-logo-cutout.png'

const LENGTH = 2600 // ms the logo sequence runs
const PATIENCE = 6000 // the longest to hold for a slow stadium

/**
 * The opening: darkness, the STADIX logo, a red light sweep and a glow.
 * Calls `onDone` once the sequence has played and `ready` is true. The motion is all CSS, so it
 * stays smooth while the 3D scene is being built underneath.
 */
export default function CinematicIntro({ ready, reduced, onDone, onSkip }) {
  const [played, setPlayed] = useState(false)
  const skip = useRef(null)
  const done = useRef(onDone)
  useEffect(() => { done.current = onDone })

  useEffect(() => {
    skip.current?.focus({ preventScroll: true })
    const enough = setTimeout(() => setPlayed(true), reduced ? 1200 : LENGTH)
    const limit = setTimeout(() => done.current(), PATIENCE)
    return () => {
      clearTimeout(enough)
      clearTimeout(limit)
    }
  }, [reduced])

  useEffect(() => {
    if (played && ready) done.current()
  }, [played, ready])

  return createPortal(
    <motion.div data-testid="intro" role="dialog" aria-modal="true" aria-label="STADIX introduction"
      className="fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-black"
      exit={{ opacity: 0 }} transition={{ duration: 0.8, ease: 'easeInOut' }}>
      <div className="intro-ambient" />
      <div className="intro-sweep" />
      <motion.img src={logo} alt="STADIX Stadium" className="intro-logo relative w-[min(30rem,76vw)]" exit={{ scale: 1.12 }} transition={{ duration: 0.8 }} />
      <button ref={skip} type="button" onClick={onSkip}
        className="absolute bottom-8 right-6 cursor-pointer rounded-md border border-brand/50 bg-black/60 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-brand hover:bg-brand/20">
        Skip intro
      </button>
    </motion.div>,
    document.body,
  )
}
