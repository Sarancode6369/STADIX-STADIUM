import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import Ball from './Ball.jsx'
import Optional from '../components/Optional.jsx'
import Players, { clearPlayers } from './Players.jsx'
import { createMatch } from './sim.js'
import { crowdUniforms, matchStore } from './store.js'

/** The live match. It runs on its own clock, whatever the camera is doing. */
export default function MatchLayer({ kit, players }) {
  const [match] = useState(() => createMatch(Math.floor(Math.random() * 1e6) + 1))
  const since = useRef(1)

  const publish = () => {
    const { score, clock, phase, half, scorer } = match.state
    matchStore.set({ score: [...score], clock, phase, half, scorer: scorer && { team: scorer.team, number: scorer.number } })
  }

  useEffect(() => {
    publish()
    if (import.meta.env.DEV) window.__match = match
  })

  useFrame(({ clock }, delta) => {
    match.update(delta)
    crowdUniforms.uTime.value = clock.elapsedTime
    crowdUniforms.uCheer.value = match.state.cheer
    crowdUniforms.uTeam.value = match.state.scorer?.team ?? 0
    since.current += delta
    const shown = matchStore.get()
    if (since.current > 0.25 || shown.phase !== match.state.phase || shown.score[0] + shown.score[1] !== match.state.score[0] + match.state.score[1]) {
      since.current = 0
      publish()
    }
  }, -1)

  return (
    <group>
      <Ball match={match} />
      {players && (
        <Optional name="Players" clear={clearPlayers}>
          <Players match={match} kit={kit} />
        </Optional>
      )}
    </group>
  )
}
