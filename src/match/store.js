// What the rest of the page needs to know about the match, published by the simulation.
let state = { score: [0, 0], clock: 0, phase: 'kickoff', half: 1, scorer: null, teams: null }
const listeners = new Set()

export const matchStore = {
  get: () => state,
  set(next) {
    state = { ...state, ...next }
    listeners.forEach((listener) => listener())
  },
  subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}

/** Read by the crowd shader every frame. */
export const crowdUniforms = { uTime: { value: 0 }, uCheer: { value: 0 }, uTeam: { value: 0 } }

export const TEAM_KITS = [
  { shirt: '#d4141f', shorts: '#f4f4f4', socks: '#c0101a', number: '#ffffff', keeper: '#1f9d4d' },
  { shirt: '#1c4fd6', shorts: '#152a6b', socks: '#f1f3f8', number: '#ffffff', keeper: '#e8b414' },
]

export const HALF_LABEL = { 1: 'First half', 2: 'Second half' }

export function statusLabel({ phase, half }) {
  if (phase === 'halftime') return 'Half time'
  if (phase === 'fulltime') return 'Full time'
  return HALF_LABEL[half]
}

export const clockLabel = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
