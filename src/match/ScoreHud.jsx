import { useSyncExternalStore } from 'react'
import { clockLabel, matchStore, statusLabel, TEAM_KITS } from './store.js'

/** The broadcast-style scoreboard laid over the 3D view. */
export default function ScoreHud({ match, className }) {
  const state = useSyncExternalStore(matchStore.subscribe, matchStore.get)
  const team = (name, code, side) => (
    <span className={side ? 'scorebug-team flex-row-reverse text-right' : 'scorebug-team'}>
      <span className="scorebug-flag" style={{ background: TEAM_KITS[side].shirt }} />
      <span className="scorebug-name font-display">
        <span className="scorebug-full">{name}</span>
        <span className="scorebug-code">{code}</span>
      </span>
    </span>
  )
  return (
    <div data-testid="scoreboard" className={`pointer-events-none absolute inset-x-3 z-20 flex justify-center ${className}`}>
      <div className="scorebug rounded-md border border-line border-t-2 border-t-brand bg-ink/90">
        <div className="scorebug-row" aria-label={`${match.home} ${state.score[0]}, ${match.away} ${state.score[1]}`}>
          {team(match.home, match.homeCode, 0)}
          <span className="scorebug-score font-display">{state.score[0]} - {state.score[1]}</span>
          {team(match.away, match.awayCode, 1)}
        </div>
        <p className="scorebug-info text-mist">
          <span className="font-semibold tabular-nums text-white">{clockLabel(state.clock)}</span> · {statusLabel(state)}
          {state.phase === 'goal' && <span className="ml-2 font-bold text-[#ff4d55]">Goal! No. {state.scorer?.number}</span>}
        </p>
      </div>
    </div>
  )
}
