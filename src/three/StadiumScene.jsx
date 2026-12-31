import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import CameraRig from './CameraRig.jsx'
import SeatGlow from './SeatGlow.jsx'
import Bowl from './Bowl.jsx'
import Lights from './Lights.jsx'
import NightFx from './NightFx.jsx'
import Facade from './Facade.jsx'
import { SEATS, TIERS, at, getBlock } from './geometry.js'
import Pitch from './Pitch.jsx'
import MatchLayer from '../match/MatchLayer.jsx'
import Roof from './Roof.jsx'
import { Director, useLightingRig } from './rig.js'
import Seating from './Seating.jsx'
import Surroundings from './Surroundings.jsx'
import { Boards, Dugouts } from './Venue.jsx'
import PlayerTunnel from './PlayerTunnel.jsx'
import VipBoxes from './VipBoxes.jsx'
import Entrance from './fanzone/index.jsx'
import { Scoreboard } from './Scoreboard.jsx'
import Monitor from '../quality/Monitor.jsx'
import { pixelRatio } from '../quality/profiles.js'
import { qualityStore } from '../quality/store.js'
import { useQuality } from '../quality/useQuality.js'

// Reports readiness, and bakes the static shadows once per lighting setup.
function Ready({ version, onReady }) {
  const frames = useRef(0)
  const dirty = useRef(true)
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    dirty.current = true
    frames.current = 0
  }, [version])
  useFrame(() => {
    if (!dirty.current) return
    frames.current += 1
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    if (frames.current === 3) {
      dirty.current = false
      onReady()
    }
  })
  return null
}

// Development-only helper so automated tests can find objects on screen.
function TestProbe() {
  const get = useThree((s) => s.get)
  useEffect(() => {
    window.__stadix = {
      project(point) {
        const { camera, size, gl } = get()
        const v = new Vector3(...point).project(camera)
        const box = gl.domElement.getBoundingClientRect()
        return [box.left + ((v.x + 1) / 2) * size.width, box.top + ((1 - v.y) / 2) * size.height]
      },
      block(key) {
        const { section, tier } = getBlock(key)
        const t = TIERS[tier]
        return at(section.mid, t.v0 + (t.rows * t.depth) / 2, t.y0 + (t.rows * t.rise) / 2 + 0.6).point
      },
      seat(key, row, number) {
        const seat = SEATS[key].find((s) => s.row === row && s.number === number)
        // Aim at the backrest: the middle of a seat has a gap between base and back.
        const [x, y, z] = seat.position
        return [x + Math.sin(seat.yaw) * 0.22, y + 0.72, z + Math.cos(seat.yaw) * 0.22]
      },
      spot(key, row, number) {
        return SEATS[key].find((s) => s.row === row && s.number === number).position
      },
      camera: () => get().camera.position.toArray(),
      look: () => ({ direction: get().camera.getWorldDirection(new Vector3()).toArray(), fov: get().camera.fov }),
      info: () => ({ ...get().gl.info.render }),
      memory: () => ({ ...get().gl.info.memory }),
      quality: () => ({ ...qualityStore.get(), dpr: get().viewport.dpr, shadows: get().gl.shadowMap.enabled }),
    }
    return () => delete window.__stadix
  }, [get])
  return null
}

// How long the loading screen waits for the spectators before showing the ground without them.
const PATIENCE = 4000

/** Resolution to render at, kept in step with the window. */
function useDpr(tier, step) {
  const measure = useCallback(
    () => pixelRatio(tier, step, { width: window.innerWidth, height: window.innerHeight, devicePixelRatio: window.devicePixelRatio }),
    [tier, step],
  )
  const subscribe = useCallback((notify) => {
    window.addEventListener('resize', notify)
    return () => window.removeEventListener('resize', notify)
  }, [])
  return useSyncExternalStore(subscribe, measure)
}

export default function StadiumScene({ match, mode, view, night, blockKey, hoveredKey, seats, price, selected, seat, resetSignal, compact, animate, reveal, onRevealed, onHover, onSelect, onToggle, onReady, onStage }) {
  const quality = useQuality(compact)
  const { scene, now, tier } = quality
  const dpr = useDpr(tier, quality.step)
  // Sitting down shows the whole stadium as it really is: solid roof, full lights, nothing dimmed.
  const seated = Boolean(seat)
  const focused = mode !== 'overview' && !seated
  // The introduction starts once the loading screen has gone.
  const [ready, setReady] = useState(false)
  // The stadium is revealed once the crowd is in its seats.
  const [crowdIn, setCrowdIn] = useState(false)
  const onCrowd = useCallback(() => setCrowdIn(true), [])
  // Loading order: the ground itself, then the spectators, then everyone else, then the extras.
  const [patient, setPatient] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setPatient(false), PATIENCE)
    return () => clearTimeout(timer)
  }, [])
  const people = ready && crowdIn
  const [extras, setExtras] = useState(false)
  useEffect(() => {
    if (!people) return undefined
    const timer = setTimeout(() => setExtras(true), 1500)
    return () => clearTimeout(timer)
  }, [people])
  useEffect(() => { onStage?.(extras ? null : people ? 'Adding players and visitors' : 'Adding spectators') }, [people, extras, onStage])
  const control = useLightingRig({ night, mode: seated ? 'overview' : mode, animate, ready, reveal })
  const { rig, dark } = control
  return (
    <Canvas
      shadows="percentage"
      dpr={dpr}
      camera={{ fov: 40, near: 0.5, far: 3000, position: [20, 240, 260] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <Director control={control} />
      <Lights rig={rig} dark={dark} quality={scene} floodShadows={scene.floodShadows && now.floodShadows} />
      <NightFx rig={rig} compact={scene.compact} beams={extras && scene.effects && now.effects} />
      <Surroundings compact={scene.compact} night={dark} sun={[140, 170, 90]} />
      <Pitch detail={tier === 'ultra' ? 2048 : tier === 'high' ? 1024 : 512} anisotropy={scene.anisotropy} />
      <MatchLayer kit={scene.kit} players={people} />
      <Boards animate={animate} />
      <Dugouts />
      <PlayerTunnel players={people} />
      <Bowl night={dark} />
      <Seating
        mode={mode} blockKey={blockKey} hoveredKey={hoveredKey} seats={seats} price={price} selected={selected}
        compact={scene.compact} limits={scene.crowd} lod={now.lod} night={dark} seat={seat} onHover={onHover} onSelect={onSelect} onToggle={onToggle}
      onCrowd={onCrowd} />
      <VipBoxes night={dark} compact={scene.compact} people={people} />
      <Facade night={dark} />
      <Entrance match={match} compact={scene.compact} night={dark} animate={animate} people={people} />
      <Roof faded={focused} night={dark} />
      {!focused && <Scoreboard match={match} seat={seat} night={dark} />}
      {seat && <SeatGlow seat={seat} />}
      <CameraRig mode={mode} view={view} blockKey={blockKey} resetSignal={resetSignal} animate={animate} seat={seat} reveal={reveal} onRevealed={onRevealed} />
      {(crowdIn || !patient) && <Ready version={`${dark}-${tier}-${crowdIn}-${extras}`} onReady={() => { setReady(true); onReady() }} />}
      <Monitor active={extras && quality.mode === 'auto' && !reveal} tier={tier} />
      {import.meta.env.DEV && <TestProbe />}
    </Canvas>
  )
}
