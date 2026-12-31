import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace, Vector3 } from 'three'
import { GROUND } from './Players.jsx'
import { BALL_R } from './sim.js'

/** A classic panelled ball: twelve dark pentagons and twenty white hexagons. */
function ballTexture() {
  const phi = (1 + Math.sqrt(5)) / 2
  const v = []
  for (const a of [-1, 1]) for (const b of [-phi, phi]) v.push([0, a, b], [a, b, 0], [b, 0, a])
  const pentagons = v.map((p) => new Vector3(...p).normalize())
  const hexagons = []
  const edge = pentagons[0].angleTo(pentagons.slice(1).reduce((a, b) => (pentagons[0].angleTo(a) < pentagons[0].angleTo(b) ? a : b)))
  const close = (a, b) => Math.abs(a.angleTo(b) - edge) < 0.01
  for (let i = 0; i < 12; i += 1) {
    for (let j = i + 1; j < 12; j += 1) {
      for (let k = j + 1; k < 12; k += 1) {
        const [a, b, c] = [pentagons[i], pentagons[j], pentagons[k]]
        if (close(a, b) && close(b, c) && close(a, c)) hexagons.push(a.clone().add(b).add(c).normalize())
      }
    }
  }
  const w = 512
  const h = 256
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(w, h)
  const d = new Vector3()
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      d.setFromSphericalCoords(1, ((y + 0.5) / h) * Math.PI, ((x + 0.5) / w) * Math.PI * 2)
      let first = -2
      let second = -2
      let dark = false
      for (let i = 0; i < pentagons.length + hexagons.length; i += 1) {
        const pent = i < pentagons.length
        // Pentagons are weighted to come out a little smaller than the hexagons.
        const score = d.dot(pent ? pentagons[i] : hexagons[i - pentagons.length]) - (pent ? 0.012 : 0)
        if (score > first) {
          second = first
          first = score
          dark = pent
        } else if (score > second) second = score
      }
      const value = first - second < 0.006 ? 90 : dark ? 24 : 244
      image.data.set([value, value, value + 4, 255], (y * w + x) * 4)
    }
  }
  ctx.putImageData(image, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export default function Ball({ match }) {
  const texture = useMemo(() => ballTexture(), [])
  const mesh = useRef()
  const shadow = useRef()
  const last = useRef(null)
  const axis = useMemo(() => new Vector3(), [])

  useFrame(() => {
    const { ball } = match.state
    const node = mesh.current
    node.position.set(ball.x, GROUND + ball.y, ball.z)
    if (last.current) {
      // Roll by the distance travelled.
      const dx = ball.x - last.current.x
      const dz = ball.z - last.current.z
      const d = Math.hypot(dx, dz)
      if (d > 1e-4 && d < 3) node.rotateOnWorldAxis(axis.set(dz / d, 0, -dx / d), d / BALL_R)
    }
    last.current = { x: ball.x, z: ball.z }
    shadow.current.position.set(ball.x, GROUND + 0.015, ball.z)
    shadow.current.scale.setScalar(1 / (1 + ball.y * 0.25))
  })

  return (
    <group>
      <mesh ref={mesh} name="match-ball" raycast={() => null}>
        <sphereGeometry args={[BALL_R * 1.15, 24, 16]} />
        {/* A touch of self-light so the ball can be followed from the upper tiers. */}
        <meshStandardMaterial map={texture} roughness={0.45} emissive="#ffffff" emissiveMap={texture} emissiveIntensity={0.25} />
      </mesh>
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <circleGeometry args={[0.2, 20]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.4} depthWrite={false} />
      </mesh>
    </group>
  )
}
