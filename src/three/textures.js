import { useEffect, useMemo } from 'react'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { PITCH } from './layout.js'

/** Draws into a canvas and returns it as a texture, redrawing once web fonts are ready. */
export function useCanvasTexture(width, height, draw, deps = []) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    draw(canvas.getContext('2d'), width, height)
    const t = new CanvasTexture(canvas)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 8
    t.wrapS = t.wrapT = RepeatWrapping
    return t
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => {
    let live = true
    document.fonts.load('800 64px "Barlow Condensed"').then(() => {
      if (!live) return
      const ctx = texture.image.getContext('2d')
      ctx.clearRect(0, 0, width, height)
      draw(ctx, width, height)
      texture.needsUpdate = true
    })
    return () => {
      live = false
      texture.dispose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texture])

  return texture
}

export const DISPLAY_FONT = '"Barlow Condensed", "Arial Narrow", sans-serif'

export function drawPitch(ctx, w, h) {
  const margin = 4 // metres of grass beyond the lines
  const sx = w / (PITCH.width + margin * 2)
  const sz = h / (PITCH.length + margin * 2)
  const X = (m) => (m + PITCH.width / 2 + margin) * sx
  const Z = (m) => (m + PITCH.length / 2 + margin) * sz

  const stripes = 18
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 ? '#2d7a35' : '#358a3d'
    ctx.fillRect(0, (i * h) / stripes, w, h / stripes + 1)
  }
  // The same density of blades whatever the texture size.
  for (let i = 0; i < (26000 * w * h) / (1024 * 1536); i += 1) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,220,0.05)' : 'rgba(0,30,0,0.09)'
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 5)
  }

  ctx.strokeStyle = ctx.fillStyle = 'rgba(244,250,255,0.92)'
  ctx.lineWidth = 0.22 * sx
  const rect = (x, z, rw, rl) => ctx.strokeRect(X(x), Z(z), rw * sx, rl * sz)
  const arc = (x, z, r, a, b) => {
    ctx.beginPath()
    ctx.ellipse(X(x), Z(z), r * sx, r * sz, 0, a, b)
    ctx.stroke()
  }
  const spot = (x, z) => {
    ctx.beginPath()
    ctx.arc(X(x), Z(z), 0.3 * sx, 0, Math.PI * 2)
    ctx.fill()
  }
  const hw = PITCH.width / 2
  const hl = PITCH.length / 2
  rect(-hw, -hl, PITCH.width, PITCH.length)
  ctx.beginPath()
  ctx.moveTo(X(-hw), Z(0))
  ctx.lineTo(X(hw), Z(0))
  ctx.stroke()
  arc(0, 0, 9.15, 0, Math.PI * 2)
  spot(0, 0)
  const bulge = Math.asin(5.5 / 9.15) // where the penalty arc meets the box
  for (const s of [-1, 1]) {
    rect(-20.16, s < 0 ? -hl : hl - 16.5, 40.32, 16.5)
    rect(-9.16, s < 0 ? -hl : hl - 5.5, 18.32, 5.5)
    spot(0, s * (hl - 11))
    if (s < 0) arc(0, -hl + 11, 9.15, bulge, Math.PI - bulge)
    else arc(0, hl - 11, 9.15, Math.PI + bulge, Math.PI * 2 - bulge)
  }
  arc(-hw, -hl, 1, 0, Math.PI / 2)
  arc(hw, -hl, 1, Math.PI / 2, Math.PI)
  arc(hw, hl, 1, Math.PI, Math.PI * 1.5)
  arc(-hw, hl, 1, Math.PI * 1.5, Math.PI * 2)
}
