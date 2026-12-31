import { Link } from 'react-router-dom'
import { LOWEST_PRICE } from '../data/seats.js'
import { formatCredits, formatDate, formatTime } from '../utils/format.js'

/** One fixture as a match-day listing row. The whole row opens the stadium for that match. */
export default function MatchCard({ match }) {
  const date = new Date(match.kickoff)
  return (
    <Link
      to={`/seats?match=${match.id}`}
      className="group relative grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 overflow-hidden border-b border-line px-1 py-6 transition-colors hover:bg-white/[0.04] sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:gap-x-8 sm:px-5"
    >
      <span className="absolute inset-y-0 left-0 w-0.5 origin-center scale-y-0 bg-brand shadow-[0_0_14px_2px_rgba(229,9,20,0.8)] transition-transform duration-300 group-hover:scale-y-100 group-focus-visible:scale-y-100" />
      <span className="text-center font-display leading-none">
        <span className="block text-3xl font-extrabold sm:text-4xl">{date.getDate()}</span>
        <span className="mt-1 block text-sm font-semibold text-brand-soft">{date.toLocaleString('en-GB', { month: 'short' })}</span>
      </span>
      <span className="min-w-0">
        <h3 className="text-lg font-bold leading-tight sm:text-2xl">{match.home} <span className="font-medium text-mist">v</span> {match.away}</h3>
        <span className="mt-1.5 block text-sm text-mist">{match.competition}. {formatDate(match.kickoff)}, {formatTime(match.kickoff)}</span>
        <span className="mt-1 block text-sm font-semibold text-white">{match.tag}</span>
      </span>
      <span className="col-start-2 flex items-center justify-between gap-6 sm:col-start-3 sm:justify-end">
        <span className="text-sm text-mist">From <strong className="font-display text-xl text-white">{formatCredits(LOWEST_PRICE)}</strong></span>
        <span className="rounded-md border border-white/25 px-4 py-2.5 text-sm font-bold transition group-hover:border-brand group-hover:bg-brand">Choose seats</span>
      </span>
    </Link>
  )
}
