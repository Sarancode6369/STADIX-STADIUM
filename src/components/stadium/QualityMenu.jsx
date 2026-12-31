import { useEffect, useRef, useState } from 'react'
import { Check, SlidersHorizontal } from 'lucide-react'
import { PROFILES } from '../../quality/profiles.js'
import { MODES, activeTier, qualityStore } from '../../quality/store.js'
import { useQualityState } from '../../quality/useQuality.js'
import { cn } from '../../utils/cn.js'

const NOTES = {
  auto: 'Picks for this device and adjusts if it slows down',
  ultra: 'Sharpest picture and every effect',
  high: 'Balanced detail and speed',
  performance: 'Lightest, for older devices',
}
const name = (mode) => (mode === 'auto' ? 'Auto' : PROFILES[mode].label)

/** Graphics settings, in the floating dock under the stadium. */
export default function QualityMenu({ compactLabel, className }) {
  const state = useQualityState()
  const [open, setOpen] = useState(false)
  const [fromLeft, setFromLeft] = useState(false)
  const root = useRef(null)
  const button = useRef(null)
  const tier = activeTier(state)

  useEffect(() => {
    if (!open) return undefined
    const outside = (event) => !root.current.contains(event.target) && setOpen(false)
    // Caught before the page's own Escape handling, so only the menu closes.
    const escape = (event) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      setOpen(false)
      button.current.focus()
    }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('keydown', escape, true)
    return () => {
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('keydown', escape, true)
    }
  }, [open])

  const toggle = () => {
    // Open towards whichever side has room: on phones the button sits near the left edge.
    setFromLeft(button.current.getBoundingClientRect().right < 268)
    setOpen(!open)
  }

  return (
    <div ref={root} className="pointer-events-auto relative">
      <button ref={button} type="button" className={className} aria-expanded={open} aria-controls="graphics-menu" onClick={toggle}>
        <SlidersHorizontal className="size-4" />
        <span className={cn(compactLabel && 'max-sm:sr-only')}>Graphics: {state.mode === 'auto' ? `Auto (${name(tier)})` : name(tier)}</span>
      </button>
      {open && (
        <fieldset id="graphics-menu" className={cn(fromLeft ? 'left-0' : 'right-0', 'absolute bottom-full z-50 mb-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-md border border-brand/40 border-t-2 border-t-brand bg-ink/95 p-2 shadow-[0_0_34px_-12px_rgba(229,9,20,0.9)]')}>
          <legend className="sr-only">Graphics quality</legend>
          {MODES.map((mode) => (
            <label key={mode} className={cn('flex cursor-pointer items-start gap-2 rounded-md border px-2.5 py-2 text-left transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-white', state.mode === mode ? 'border-brand bg-brand/20' : 'border-transparent hover:border-brand/50')}>
              <input type="radio" name="graphics" value={mode} checked={state.mode === mode} className="sr-only"
                onChange={() => qualityStore.setMode(mode)} />
              <Check className={cn('mt-0.5 size-4 shrink-0 text-brand-soft', state.mode !== mode && 'invisible')} aria-hidden="true" />
              <span>
                <span className="block text-xs font-bold uppercase text-white">{name(mode)}</span>
                <span className="block text-[11px] font-normal text-mist">{NOTES[mode]}</span>
              </span>
            </label>
          ))}
          {state.liteAssets && tier !== 'performance' && (
            <p className="px-2.5 pt-1 text-[11px] text-mist">Smaller textures are loaded. Reload the page for full-size ones{state.network.slow ? ' once your connection is faster' : ''}.</p>
          )}
        </fieldset>
      )}
    </div>
  )
}
