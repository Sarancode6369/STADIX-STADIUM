import { CanvasTexture, SRGBColorSpace } from 'three'
import { DISPLAY_FONT } from '../three/textures.js'

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Could not load ${src}`))
    image.src = src
  })
}

/** Paints one player's kit, number and skin tone onto the shared body texture. */
export function paintKit({ body, mask, size, kit, number, keeper, tint }) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(mask, 0, 0, size, size)
  const zones = ctx.getImageData(0, 0, size, size).data
  ctx.drawImage(body, 0, 0, size, size)
  const image = ctx.getImageData(0, 0, size, size)
  const px = image.data

  const shirt = rgb(keeper ? kit.keeper : kit.shirt)
  const shorts = keeper ? shirt : rgb(kit.shorts)
  const socks = keeper ? shirt : rgb(kit.socks)
  const k = size / 800 // the layout below is measured on an 800px version of the texture

  for (let i = 0; i < px.length; i += 4) {
    const colour = zones[i] > 128 ? shirt : zones[i + 1] > 128 ? shorts : zones[i + 2] > 128 ? socks : null
    const r = px[i]
    const g = px[i + 1]
    const b = px[i + 2]
    if (colour) {
      const shade = (r + g + b) / 3 / 128
      for (let c = 0; c < 3; c += 1) px[i + c] = colour[c] * shade
      continue
    }
    if (r > 70 && r - b > 22 && r > g && g >= b * 0.9 && g > r * 0.45) {
      const x = (i / 4) % size
      const y = Math.floor(i / 4 / size)
      // Keepers wear gloves.
      if (keeper && y > 680 * k && (x < 200 * k || x > 600 * k)) {
        const shade = (r + g + b) / 3 / 150
        px[i] = px[i + 1] = px[i + 2] = 225 * shade
      } else for (let c = 0; c < 3; c += 1) px[i + c] *= tint[c]
    }
  }
  ctx.putImageData(image, 0, 0)

  ctx.fillStyle = keeper ? '#101418' : kit.number
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const write = (text, x, y, height, flip) => {
    ctx.save()
    ctx.translate(x * k, y * k)
    if (flip) ctx.rotate(Math.PI)
    ctx.font = `800 ${height * k}px ${DISPLAY_FONT}`
    ctx.fillText(text, 0, 0)
    ctx.restore()
  }
  write(number, 400, 195, 110, true) // back of the shirt
  write('STADIX', 381, 522, 42)
  write(number, 381, 568, 40)
  ctx.fillStyle = keeper ? '#101418' : number && kit.shorts === '#f4f4f4' ? '#b3101a' : '#ffffff'
  write(number, 137, 135, 44)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.flipY = false
  texture.anisotropy = 4
  return texture
}
