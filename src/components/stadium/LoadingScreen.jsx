import { motion } from 'framer-motion'
import logo from '../../assets/stadix-logo-cutout.png'

/** `progress` is the share of the opening steps that are done, from 0 to 1. */
export default function LoadingScreen({ progress = 0.15 }) {
  return (
    <motion.div className="absolute inset-0 z-30 grid place-items-center bg-ink" role="status" data-testid="loading" exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
      <div className="text-center">
        <img src={logo} alt="" className="mx-auto h-24 w-auto" />
        <p className="mt-5 text-sm font-semibold text-mist">Loading stadium</p>
        <div className="mx-auto mt-3 h-0.5 w-52 overflow-hidden bg-white/10" role="progressbar" aria-label="Loading stadium" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <div className="h-full bg-brand shadow-[0_0_12px_#e50914] transition-[width] duration-700" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
    </motion.div>
  )
}
