import { useState } from 'react'
import { Armchair, ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import { blockPrice } from '../../data/seats.js'
import { STANDS, getStand } from '../../data/stands.js'
import { BLOCKS, SECTIONS, TIERS, getBlock } from '../../three/geometry.js'
import { cn } from '../../utils/cn.js'
import { formatCredits } from '../../utils/format.js'
import Button from '../Button.jsx'

function Chooser({ availability, onSelect, onHover }) {
  const [standId, setStandId] = useState('east')
  return (
    <div className="panel p-5">
      <h2 className="text-xl font-extrabold">Choose a section</h2>
      <p className="mt-1 text-sm text-mist">Click the seats in the 3D view or pick from the list.</p>
      <div className="mt-4 grid grid-cols-2 gap-2" role="group" aria-label="Stand">
        {STANDS.map((s) => (
          <button key={s.id} type="button" aria-label={s.name} aria-pressed={s.id === standId} onClick={() => setStandId(s.id)}
            className={cn('cursor-pointer rounded-md border border-l-4 px-3 py-2.5 text-left transition duration-200', s.id === standId ? 'border-brand bg-brand/15 shadow-[0_0_22px_-8px_rgba(229,9,20,0.9)]' : 'border-line bg-charcoal-2 hover:border-white/40')}>
            <span className="block font-display text-base font-bold uppercase leading-tight">{s.id}</span>
            <span className="block text-xs text-mist">from {formatCredits(Math.min(...Object.keys(TIERS).map((t) => blockPrice(`${s.id[0].toUpperCase()}1-${t}`))))}</span>
          </button>
        ))}
      </div>
      <p className="mt-4 text-sm font-semibold">{getStand(standId).view}</p>
      <p className="text-xs text-mist">Seats available in each section, by tier</p>
      <table className="mt-2 w-full text-center text-sm">
        <thead>
          <tr className="text-xs text-mist">
            <th className="py-1 text-left font-medium">Section</th>
            {Object.entries(TIERS).map(([id, t]) => <th key={id} className="font-medium">{t.name.replace(' tier', '')}</th>)}
          </tr>
        </thead>
        <tbody>
          {SECTIONS.filter((s) => s.stand === standId).map((section) => (
            <tr key={section.id}>
              <th scope="row" className="text-left font-display text-base font-bold">{section.id}</th>
              {Object.entries(TIERS).map(([tier, t]) => {
                const key = `${section.id}-${tier}`
                return (
                  <td key={tier} className="p-0.5">
                    <button type="button" aria-label={`Section ${section.id} ${t.name}, ${availability[key]} available`}
                      onClick={() => onSelect(key)} onMouseEnter={() => onHover(key)} onMouseLeave={() => onHover(null)} onFocus={() => onHover(key)} onBlur={() => onHover(null)}
                      className="w-full cursor-pointer rounded-md border border-line bg-charcoal-2 py-2.5 font-semibold tabular-nums transition hover:border-brand hover:bg-brand/20">
                      {availability[key]}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Side panel: the section chooser, or details of the selected section. */
export default function StandPanel({ blockKey, availability, onSelect, onHover, onViewSeats, onBack }) {
  if (!blockKey) return <Chooser availability={availability} onSelect={onSelect} onHover={onHover} />

  const { section, tier } = getBlock(blockKey)
  const stand = getStand(section.stand)
  const index = BLOCKS.findIndex((b) => b.key === blockKey)
  // Step to the same tier in the neighbouring section.
  const neighbour = (step) => BLOCKS[(index + step * 3 + BLOCKS.length) % BLOCKS.length].key

  return (
    <div className="panel border-t-2 border-t-brand p-6" data-testid="stand-panel">
      <p className="eyebrow">{stand.name}</p>
      <h2 className="mt-1 text-3xl font-extrabold">Section {section.id}</h2>
      <p className="mt-1 text-sm text-mist">{TIERS[tier].name} · {stand.view}</p>
      <dl className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-md bg-charcoal-2 p-4">
          <dt className="text-xs text-mist">Available seats</dt>
          <dd className="font-display text-4xl font-bold">{availability[blockKey]}</dd>
        </div>
        <div className="rounded-md bg-charcoal-2 p-4">
          <dt className="text-xs text-mist">Demo price</dt>
          <dd className="font-display text-4xl font-bold text-brand-soft">{formatCredits(blockPrice(blockKey))}</dd>
        </div>
      </dl>
      <div className="mt-3 flex gap-2" role="group" aria-label="Tier">
        {Object.entries(TIERS).map(([id, t]) => (
          <button key={id} type="button" aria-pressed={id === tier} onClick={() => onSelect(`${section.id}-${id}`)}
            className={cn('flex-1 cursor-pointer rounded-md border px-2 py-1.5 text-xs font-semibold', id === tier ? 'border-brand bg-brand/20' : 'border-line text-mist hover:text-white')}>
            {t.name.replace(' tier', '')}
          </button>
        ))}
      </div>
      <Button className="mt-5 w-full" onClick={onViewSeats}><Armchair className="size-4" />View seats</Button>
      <Button variant="secondary" className="mt-3 w-full" onClick={onBack}><ArrowLeft className="size-4" />Back to full stadium</Button>
      <div className="mt-4 flex justify-between border-t border-line pt-4 text-sm">
        <button type="button" className="flex cursor-pointer items-center gap-1 text-mist hover:text-white" onClick={() => onSelect(neighbour(-1))}><ChevronLeft className="size-4" />Previous section</button>
        <button type="button" className="flex cursor-pointer items-center gap-1 text-mist hover:text-white" onClick={() => onSelect(neighbour(1))}>Next<ChevronRight className="size-4" /></button>
      </div>
    </div>
  )
}
