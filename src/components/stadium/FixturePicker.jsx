import { ChevronDown } from 'lucide-react'
import { MATCHES } from '../../data/matches.js'
import { LOWEST_PRICE } from '../../data/seats.js'
import { formatCredits, formatDate, formatTime } from '../../utils/format.js'

/** A small floating chip: which fixture is on, and the control for changing it. */
export default function FixturePicker({ match, onChange }) {
  return (
    <div data-testid="match-header" className="pointer-events-auto w-full max-w-72 rounded-md border border-brand/35 bg-ink/80 p-2">
      <h1 className="sr-only">STADIX 3D stadium</h1>
      <label className="relative block">
        <span className="sr-only">Fixture</span>
        <select value={match.id} onChange={(e) => onChange(e.target.value)}
          className="block w-full cursor-pointer appearance-none truncate rounded bg-transparent py-1 pl-1.5 pr-7 text-sm font-bold text-white">
          {MATCHES.map((m) => <option key={m.id} value={m.id} className="bg-charcoal">{m.home} vs {m.away}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-1 top-1/2 size-4 -translate-y-1/2 text-brand-hover" />
      </label>
      <p className="truncate px-1.5 text-xs text-mist">{formatDate(match.kickoff)}, {formatTime(match.kickoff)} · from {formatCredits(LOWEST_PRICE)}</p>
    </div>
  )
}
