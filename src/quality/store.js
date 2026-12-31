// What the graphics system currently knows. A tiny external store, so both the page and the 3D scene
// can read it without passing it through every component.
import { chooseTier, readSignals } from './detect.js'
import { readNetwork } from './network.js'

const MODE_KEY = 'stadix-graphics'
const HINT_KEY = 'stadix-graphics-hint'
export const MODES = ['auto', 'ultra', 'high', 'performance']

const read = (key) => {
  try { return localStorage.getItem(key) } catch { return null }
}
const write = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch { /* storage blocked: the choice lasts for this visit */ }
}

let state = null
const listeners = new Set()
const emit = (patch) => {
  state = { ...state, ...patch }
  listeners.forEach((listener) => listener())
}

function initial() {
  const signals = readSignals()
  const found = chooseTier(signals)
  // A device that could not keep up last time starts one tier lower.
  if (read(HINT_KEY) === 'performance' && found.tier !== 'performance') {
    found.tier = 'performance'
    found.reasons = [...found.reasons, 'it ran slowly on the last visit']
  }
  const saved = read(MODE_KEY)
  const network = readNetwork()
  return {
    signals, network, detected: found.tier, reasons: found.reasons, step: 0,
    mode: MODES.includes(saved) ? saved : 'auto',
    // Which downloads to use is settled once, so switching profile never fetches everything again.
    // A saved manual choice outranks what was detected; a slow link outranks both.
    liteAssets: network.slow || (MODES.includes(saved) && saved !== 'auto' ? saved : found.tier) === 'performance',
    loading: {}, // name → 0..1 for files on their way
    failed: {}, // name → true once every try has failed
    retry: 0,
  }
}

export const qualityStore = {
  get: () => (state ??= initial()),
  subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  setMode(mode) {
    write(MODE_KEY, mode === 'auto' ? null : mode)
    write(HINT_KEY, null)
    emit({ mode, step: 0 })
  },
  setStep(step) {
    if (step !== qualityStore.get().step) emit({ step })
  },
  /** Remember that even the lightest step of a higher tier was too slow. */
  struggled() {
    write(HINT_KEY, 'performance')
  },
  setNetwork(network) {
    emit({ network })
  },
  progress(name, value) {
    const loading = { ...qualityStore.get().loading }
    if (value >= 1) delete loading[name]
    else if (Math.abs((loading[name] ?? -1) - value) < 0.02) return
    else loading[name] = value
    emit({ loading })
  },
  fail(name) {
    const loading = { ...qualityStore.get().loading }
    delete loading[name]
    emit({ loading, failed: { ...qualityStore.get().failed, [name]: true } })
  },
  retryFailed() {
    emit({ failed: {}, retry: qualityStore.get().retry + 1 })
  },
}

export const activeTier = (s) => (s.mode === 'auto' ? s.detected : s.mode)
