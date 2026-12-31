import { useEffect, useState } from 'react'
import { qualityStore } from './store.js'
import { useQualityState } from './useQuality.js'

/**
 * Loads something in the background. On failure the scene carries on without it, the page says so,
 * and "Try again" runs the loader once more.
 */
export function useAsset(name, loader, onFailure) {
  const [asset, setAsset] = useState(null)
  const { retry } = useQualityState()
  useEffect(() => {
    if (asset) return undefined
    let live = true
    loader().then((loaded) => live && setAsset(() => loaded)).catch((error) => {
      console.warn(error)
      if (!live) return
      qualityStore.fail(name)
      onFailure?.()
    })
    return () => { live = false }
  }, [asset, name, loader, onFailure, retry])
  return asset
}
