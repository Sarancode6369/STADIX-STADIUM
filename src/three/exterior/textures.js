import { useEffect, useMemo } from 'react'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

/** Grainy asphalt or paving, generated once and tiled. */
export function useGrain(base, specks, { joints = 0 } = {}) {
  const texture = useMemo(() => {
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = base
    ctx.fillRect(0, 0, size, size)
    let seed = 11
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 5200; i += 1) {
      ctx.fillStyle = specks[Math.floor(random() * specks.length)]
      ctx.fillRect(random() * size, random() * size, 1 + random() * 2, 1 + random() * 2)
    }
    if (joints) {
      ctx.strokeStyle = 'rgba(0,0,0,0.28)'
      ctx.lineWidth = 2
      for (let k = 0; k <= size; k += size / joints) {
        ctx.strokeRect(k, 0, 0, size)
        ctx.strokeRect(0, k, size, 0)
      }
    }
    const made = new CanvasTexture(canvas)
    made.colorSpace = SRGBColorSpace
    made.wrapS = made.wrapT = RepeatWrapping
    made.anisotropy = 8
    return made
  }, [base, specks, joints])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

/** A transparent decal: painted arrows and road lettering. */
export function useDecal(kind) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 128
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#e8eaee'
    if (kind === 'arrow') {
      ctx.beginPath()
      for (const [x, y] of [[20, 52], [160, 52], [160, 24], [236, 64], [160, 104], [160, 76], [20, 76]]) ctx.lineTo(x, y)
      ctx.fill()
    } else {
      ctx.font = '800 62px "Barlow Condensed", "Arial Narrow", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(kind, 128, 66, 248)
    }
    const made = new CanvasTexture(canvas)
    made.colorSpace = SRGBColorSpace
    made.anisotropy = 8
    return made
  }, [kind])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}
