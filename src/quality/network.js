// The browser's own guess about the connection. It exists in Chromium only and is a hint, not a
// measurement of 4G or 5G speed; where it is missing the connection is treated as normal.
export const connection = () => (typeof navigator === 'undefined' ? undefined : navigator.connection)

export function readNetwork(info = connection()) {
  if (!info) return { known: false, slow: false }
  const { effectiveType, downlink, saveData } = info
  const slow = Boolean(saveData) || ['slow-2g', '2g', '3g'].includes(effectiveType) || (downlink > 0 && downlink < 2)
  return { known: true, slow, effectiveType, downlink, saveData: Boolean(saveData) }
}
