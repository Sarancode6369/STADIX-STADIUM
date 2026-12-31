// Small canvas textures for the night lighting: ground pools, wall washes and what metal reflects.
import { useEffect, useMemo } from 'react'
import { CanvasTexture, EquirectangularReflectionMapping, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

function useCanvas(width, height, draw, setup) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    draw(canvas.getContext('2d'), width, height)
    const made = new CanvasTexture(canvas)
    setup?.(made)
    return made
  }, [width, height, draw, setup])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

function drawPool(ctx) {
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  glow.addColorStop(0, 'rgba(255,255,255,0.95)')
  glow.addColorStop(0.45, 'rgba(255,255,255,0.42)')
  glow.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 64, 64)
}
/** A round, soft-edged disc: tinted white for light, black for shadow. */
export const usePool = () => useCanvas(64, 64, drawPool)

/** Light thrown up a wall from a fitting at its foot (canvas bottom = foot). */
function drawWash(ctx, w, h) {
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, w, h)
  ctx.save()
  ctx.translate(w / 2, h)
  ctx.scale(1, (h / w) * 2)
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, w / 2)
  glow.addColorStop(0, 'rgba(255,255,255,1)')
  glow.addColorStop(0.55, 'rgba(255,255,255,0.3)')
  glow.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = glow
  ctx.fillRect(-w / 2, -w / 2, w, w / 2)
  ctx.restore()
}
const repeating = (t) => { t.wrapS = RepeatWrapping }
export const useWash = () => useCanvas(64, 128, drawWash, repeating)

/** A night sky with lamps on the horizon: gives glass and metal something to mirror. */
function drawSurroundings(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#0b1224')
  sky.addColorStop(0.45, '#46536f')
  sky.addColorStop(0.52, '#6d6a70')
  sky.addColorStop(0.6, '#1b1d24')
  sky.addColorStop(1, '#090a0d')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  for (let x = 4; x < w; x += 19) {
    ctx.fillStyle = x % 76 === 4 ? '#ff4048' : '#ffffff'
    ctx.fillRect(x, h * 0.45 + ((x * 7) % 11), 5, 4)
  }
}
const mirrored = (t) => {
  t.mapping = EquirectangularReflectionMapping
  t.colorSpace = SRGBColorSpace
}
export const useSurroundingsMap = () => useCanvas(512, 256, drawSurroundings, mirrored)

/** Many flat discs on the ground in one mesh. Each item: { x, z, y, w, d, yaw? } */
export function useDiscs(items) {
  const geometry = useMemo(
    () => mergeGeometries(items.map(({ x, y = 0, z, w, d = w, yaw = 0 }) => new PlaneGeometry(w, d).rotateX(-Math.PI / 2).rotateY(yaw).translate(x, y, z))),
    [items],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  return geometry
}
