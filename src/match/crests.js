// Original crests for the six fictional clubs, drawn straight onto a canvas.
const STYLE = {
  NGF: { base: '#c4101a', trim: '#ffffff', mark: 'falcon' },
  HBC: { base: '#1c4fd6', trim: '#ffd34d', mark: 'comet' },
  IVT: { base: '#2f3640', trim: '#ff8a1f', mark: 'peak' },
  CDW: { base: '#14603a', trim: '#e9f5ec', mark: 'wolf' },
  SPX: { base: '#7a1fa2', trim: '#ffb300', mark: 'flame' },
  MRV: { base: '#0b6e78', trim: '#f2f6f7', mark: 'compass' },
}

const poly = (ctx, points) => {
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
  ctx.fill()
}

// Emblems are drawn in a box running from -50 to 50.
const MARKS = {
  falcon: (ctx) => {
    poly(ctx, [[-46, -24], [-10, -6], [0, -26], [10, -6], [46, -24], [28, 6], [10, 10], [0, 32], [-10, 10], [-28, 6]])
  },
  comet: (ctx) => {
    ctx.beginPath()
    ctx.arc(16, 10, 18, 0, Math.PI * 2)
    ctx.fill()
    poly(ctx, [[2, -2], [-44, -30], [8, -8]])
    poly(ctx, [[-2, 12], [-46, 2], [0, 4]])
    poly(ctx, [[8, -6], [-20, -34], [20, -8]])
  },
  peak: (ctx) => poly(ctx, [[-46, 28], [-18, -18], [-8, -2], [8, -32], [46, 28]]),
  wolf: (ctx) => poly(ctx, [[-34, -34], [-14, -14], [14, -14], [34, -34], [30, 4], [0, 34], [-30, 4]]),
  flame: (ctx) => poly(ctx, [[0, -38], [14, -10], [26, -22], [32, 10], [16, 30], [0, 34], [-16, 30], [-32, 10], [-22, -16], [-10, -4]]),
  compass: (ctx) => poly(ctx, [[0, -40], [9, -9], [40, 0], [9, 9], [0, 40], [-9, 9], [-40, 0], [-9, -9]]),
}

/** Draws the crest for a club code, centred on (x, y), `size` wide. */
export function drawCrest(ctx, code, x, y, size) {
  const style = STYLE[code] ?? STYLE.NGF
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 120, size / 120)
  const shield = () => {
    ctx.beginPath()
    ctx.moveTo(-60, -68)
    ctx.lineTo(60, -68)
    ctx.lineTo(60, 14)
    ctx.quadraticCurveTo(54, 56, 0, 76)
    ctx.quadraticCurveTo(-54, 56, -60, 14)
    ctx.closePath()
  }
  shield()
  ctx.fillStyle = style.base
  ctx.fill()
  ctx.lineWidth = 8
  ctx.strokeStyle = style.trim
  ctx.stroke()
  ctx.save()
  ctx.translate(0, -18)
  ctx.fillStyle = style.trim
  MARKS[style.mark](ctx)
  ctx.restore()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffffff'
  ctx.font = '800 36px "Barlow Condensed", "Arial Narrow", sans-serif'
  ctx.fillText(code, 0, 40)
  ctx.restore()
}
