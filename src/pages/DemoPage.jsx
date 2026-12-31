import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { getMatch, MATCHES } from '../data/matches.js'
import { formatDate, formatTime } from '../utils/format.js'

export default function DemoPage() {
  const [params] = useSearchParams()
  const requested = getMatch(params.get('match'))
  if (requested) return <Navigate to={`/seats?match=${requested.id}`} replace />

  return (
    <section className="container-page max-w-4xl pb-24 pt-32">
      <p className="eyebrow">Demo experience</p>
      <h1 className="heading-section mt-3">Pick a match</h1>
      <p className="lede mt-4">Then choose a stand and your seats in the 3D stadium. No sign-up and no payment.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {MATCHES.map((m) => (
          <Link key={m.id} to={`/seats?match=${m.id}`} className="glass card-hover block p-5">
            <span className="block font-display text-2xl font-bold uppercase">{m.home} vs {m.away}</span>
            <span className="mt-1 block text-sm text-mist">{formatDate(m.kickoff)} · {formatTime(m.kickoff)}</span>
          </Link>
        ))}
      </div>
    </section>
  )
}
