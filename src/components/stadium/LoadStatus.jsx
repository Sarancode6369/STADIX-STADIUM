import { useEffect, useSyncExternalStore } from 'react'
import { connection, readNetwork } from '../../quality/network.js'
import { qualityStore } from '../../quality/store.js'
import { useQualityState } from '../../quality/useQuality.js'

const subscribeOnline = (notify) => {
  window.addEventListener('online', notify)
  window.addEventListener('offline', notify)
  return () => {
    window.removeEventListener('online', notify)
    window.removeEventListener('offline', notify)
  }
}
const card = 'pointer-events-auto rounded-md border border-brand/35 bg-ink/85 px-3 py-1.5 text-xs font-semibold text-white'

/** What is still on its way, what failed, and whether the connection has dropped. */
export default function LoadStatus({ stage }) {
  const { loading, failed } = useQualityState()
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine)
  useEffect(() => {
    const info = connection()
    const changed = () => qualityStore.setNetwork(readNetwork(info))
    info?.addEventListener?.('change', changed)
    return () => info?.removeEventListener?.('change', changed)
  }, [])

  const files = Object.entries(loading)
  const broken = Object.keys(failed)
  return (
    <div className="flex flex-col items-center gap-1.5" role="status">
      {!online && <p className={card}>You are offline. The demo keeps working with what is already saved.</p>}
      {broken.length > 0 && (
        <div className={`${card} flex items-center gap-3`} data-testid="load-error">
          <span>Could not load: {broken.join(', ').toLowerCase()}.</span>
          <button type="button" className="cursor-pointer rounded border border-brand bg-brand px-2 py-1 font-bold" onClick={qualityStore.retryFailed}>Try again</button>
        </div>
      )}
      {(stage || files.length > 0) && (
        <p className={`${card} text-mist`} data-testid="stage-progress">
          {files.length ? files.map(([file, part]) => `${file} ${Math.round(part * 100)}%`).join(' · ') : stage}
        </p>
      )}
    </div>
  )
}
