// Turns frame-rate samples into a step number. Slow to act in both directions, so the picture does
// not flicker between settings.
import { STEPS } from './profiles.js'

export const RULES = { low: 28, high: 52, lowRuns: 3, highRuns: 8, rest: 10000, veryLow: 14 }

export function createController({ step = 0, rules = RULES } = {}) {
  const state = { step, low: 0, high: 0, changedAt: -Infinity, first: true, failures: STEPS.map(() => 0) }
  const move = (to, now) => {
    state.step = to
    state.low = state.high = 0
    state.changedAt = now
    return to
  }
  return {
    state,
    /** `fps` is the average over one window of about two seconds. Returns the step to use. */
    sample(fps, now) {
      const last = STEPS.length - 1
      // A very poor opening window is acted on at once, two steps together.
      if (state.first) {
        state.first = false
        if (fps < rules.veryLow) return move(Math.min(last, state.step + 2), now)
      }
      if (now - state.changedAt < rules.rest) return state.step
      state.low = fps < rules.low ? state.low + 1 : 0
      state.high = fps > rules.high ? state.high + 1 : 0
      if (state.low >= rules.lowRuns && state.step < last) {
        state.failures[state.step] += 1
        return move(state.step + 1, now)
      }
      // A step that has already failed twice is not tried again.
      if (state.high >= rules.highRuns && state.step > 0 && state.failures[state.step - 1] < 2) return move(state.step - 1, now)
      return state.step
    },
  }
}
