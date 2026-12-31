import { useMemo, useSyncExternalStore } from 'react'
import { STEPS, sceneSettings } from './profiles.js'
import { activeTier, qualityStore } from './store.js'

export const useQualityState = () => useSyncExternalStore(qualityStore.subscribe, qualityStore.get)

/** Everything the scene needs to know. `scene` only changes when the tier does. */
export function useQuality(handheld) {
  const state = useQualityState()
  const tier = activeTier(state)
  // Manual choices are kept exactly as chosen; only Auto moves between steps.
  const step = state.mode === 'auto' ? state.step : 0
  return useMemo(() => {
    const scene = sceneSettings(tier, handheld)
    return { tier, step, mode: state.mode, scene, now: STEPS[step], liteAssets: state.liteAssets, retry: state.retry }
  }, [tier, step, handheld, state.mode, state.liteAssets, state.retry])
}
