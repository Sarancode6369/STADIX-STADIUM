export const QR_SIZE = 25

/**
 * A QR-style pattern for decoration only. It is pseudo-random noise with a blank centre
 * and has no format data or real finder patterns, so it encodes nothing.
 */
export function demoQrCells(seed) {
  let state = [...seed].reduce((hash, c) => Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
  const cells = []
  for (let y = 0; y < QR_SIZE; y++) {
    for (let x = 0; x < QR_SIZE; x++) {
      const corner = (x < 7 && (y < 7 || y >= QR_SIZE - 7)) || (x >= QR_SIZE - 7 && y < 7)
      const centre = y >= 10 && y <= 14 && x >= 5 && x <= 19
      // Corner markers are deliberately plain rings with a single dot.
      const cx = x < 7 ? x : x - (QR_SIZE - 7)
      const cy = y < 7 ? y : y - (QR_SIZE - 7)
      const marker = corner && (((cx === 0 || cx === 6) && cy > 0 && cy < 6) || ((cy === 0 || cy === 6) && cx > 0 && cx < 6) || (cx === 3 && cy === 3))
      if (corner ? marker : !centre && random() > 0.52) cells.push([x, y])
    }
  }
  return cells
}
