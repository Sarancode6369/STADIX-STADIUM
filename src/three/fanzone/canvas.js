// Canvas artwork for the fan zone: signs, banners, menus and floor graphics.
import { DISPLAY_FONT } from '../textures.js'

export function words(ctx, text, x, y, size, color = '#ffffff', max, weight = 800) {
  ctx.font = `${weight} ${size}px ${DISPLAY_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(text, x, y, max)
}

export function panel(ctx, w, h, top = '#1b0b10', bottom = '#07070b') {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, top)
  g.addColorStop(1, bottom)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

/** Large paving flags with a little variation from one to the next. */
export function drawPaving(ctx, w, h) {
  ctx.fillStyle = '#6e6a66'
  ctx.fillRect(0, 0, w, h)
  const tile = w / 8
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let row = 0; row < 8; row += 1) {
    for (let col = -1; col < 8; col += 1) {
      const shade = 138 + Math.floor(random() * 34)
      ctx.fillStyle = `rgb(${shade + 8},${shade + 2},${shade - 6})`
      ctx.fillRect(col * tile + (row % 2 ? tile / 2 : 0) + 1, row * tile + 1, tile - 2, tile - 2)
    }
  }
  for (let i = 0; i < 2600; i += 1) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.1)'
    ctx.fillRect(random() * w, random() * h, 2, 2)
  }
}
