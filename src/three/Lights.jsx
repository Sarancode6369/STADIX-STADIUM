// Every real light source. The light count never changes, so switching modes does not recompile shaders.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, Object3D } from 'three'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import { p } from './geometry.js'
import { RED, breathe, power, smooth } from './rig.js'

RectAreaLightUniformsLib.init()

// Ring positions of the eight roof arrays that light the pitch (phones use every other one).
const SPOTS = [-0.16, -0.07, 0.07, 0.15, 0.35, 0.43, 0.57, 0.66]

const NIGHT_SKY = new Color('#02040a')
const DAY_SKY = new Color('#a9c8ea')
const NIGHT_HAZE = new Color('#070a14')
const DAY_HAZE = new Color('#b9d0ea')
const HEMI = { night: [new Color('#a9bbe6'), new Color('#22242c')], day: [new Color('#dcebff'), new Color('#7a7464')] }

function Flood({ s, order, shadow, target, lights }) {
  const [x, , z] = p(s, 12, 0)
  return (
    <spotLight
      ref={(l) => { lights.current[order] = l }}
      position={[x, 34, z]} target={target} angle={0.74} penumbra={0.75} decay={2} distance={260} intensity={0} color="#f3f8ff"
      castShadow={shadow} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.6}
      shadow-camera-near={8} shadow-camera-far={200}
    />
  )
}

export default function Lights({ rig, dark, quality, floodShadows }) {
  const scene = useThree((s) => s.scene)
  const hemi = useRef(null)
  const key = useRef(null)
  const fill = useRef(null)
  const floods = useRef([])
  const reds = useRef([])
  const warm = useRef(null)
  const areas = useRef([])
  const spots = quality.spots === 4 ? SPOTS.filter((_, i) => i % 2 === 0) : SPOTS
  const targets = useMemo(
    () => SPOTS.map((s) => {
      const [x, , z] = p(s, 0, 0)
      const object = new Object3D()
      // Cross-light: each array aims past the centre of the pitch.
      object.position.set(-x * 0.2, 0, z * 0.3)
      object.updateMatrixWorld()
      return object
    }),
    [],
  )
  const background = useMemo(() => new Color(), [])
  useEffect(() => {
    scene.background = background
    return () => { scene.background = null }
  }, [scene, background])

  useFrame(() => {
    const r = rig.current
    const m = smooth(r.mix)
    background.copy(DAY_SKY).lerp(NIGHT_SKY, m)
    scene.fog.color.copy(DAY_HAZE).lerp(NIGHT_HAZE, m)
    hemi.current.color.copy(HEMI.day[0]).lerp(HEMI.night[0], m)
    hemi.current.groundColor.copy(HEMI.day[1]).lerp(HEMI.night[1], m)
    hemi.current.intensity = 1.35 + (0.9 - 1.35) * m
    // Seat status colours must stay readable while booking, so ease the arrays down there.
    const booking = 1 - 0.55 * r.seats
    const flood = (quality.spots === 4 ? 8200 : 4100) * booking
    floods.current.forEach((light, i) => {
      if (light) light.intensity = flood * power(r, 0.2 + (i % 8) * 0.17, 0.7) * breathe(r, i * 1.7, 0.012)
    })
    key.current.intensity = r.mix > 0.5 ? (0.3 + 0.5 * power(r, 0.4, 2)) * booking : 2.5 * smooth((0.5 - r.mix) * 2) + 0.35 * r.mix * 2
    fill.current.intensity = 0.5 - 0.18 * m
    reds.current.forEach((light, i) => {
      if (light) light.intensity = (i === 0 ? 260 : 850) * power(r, 2 + i * 0.25, 1.4) * breathe(r, i, 0.08)
    })
    warm.current.intensity = 380 * power(r, 1.6, 1)
    areas.current.forEach((light, i) => {
      if (light) light.intensity = (i === 0 ? 4.5 : 2.2) * power(r, 2.2, 1.4) * breathe(r, i * 2, 0.06)
    })
  })

  return (
    <>
      <fog attach="fog" args={['#070a14', 620, 1400]} />
      <hemisphereLight ref={hemi} />
      {/* Keyed by shadow size: a shadow map cannot be resized, only replaced. */}
      <directionalLight
        key={quality.keyShadow}
        ref={key} position={dark ? [30, 190, 40] : [140, 170, 90]} color={dark ? '#e6efff' : '#fff2dc'} intensity={0}
        castShadow shadow-mapSize={[quality.keyShadow, quality.keyShadow]} shadow-camera-left={-140} shadow-camera-right={140}
        shadow-camera-top={140} shadow-camera-bottom={-140} shadow-camera-far={460} shadow-bias={-0.0005} shadow-normalBias={0.5}
      />
      <directionalLight ref={fill} position={[-150, 70, 110]} color="#8ea8e8" />
      {targets.map((t, i) => <primitive key={i} object={t} />)}
      {spots.map((s, i) => (
        <Flood key={s} s={s} order={i} lights={floods} target={targets[SPOTS.indexOf(s)]} shadow={floodShadows && i % 2 === 0} />
      ))}
      {/* Washes on the outer wall (red at the main entrance, white elsewhere), and a warm pool at the gate */}
      {[0.25, 0.04, 0.54, 0.75].slice(0, quality.washes).map((s, i) => (
        <pointLight key={s} ref={(l) => { reds.current[i] = l }} position={p(s, 52, 7)} color={s === 0.25 ? RED : '#dbe6ff'} distance={75} decay={2} intensity={0} />
      ))}
      <pointLight ref={warm} position={p(0.25, 55, 4)} color="#ffd9a6" distance={60} intensity={0} />
      {quality.areaLights && [[0.25, 30, 8], [0.12, 16, 12], [0.4, 16, 12]].map(([s, width, height], i) => (
        <rectAreaLight
          key={s} ref={(l) => { areas.current[i] = l }} position={p(s, 49, 4)} width={width} height={height} color={RED} intensity={0}
          onUpdate={(l) => l.lookAt(...p(s, 38, 14))}
        />
      ))}
    </>
  )
}
