import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Crowd from './crowd/Crowd.jsx'
import { isLetter } from './lettering.js'
import { Html } from '@react-three/drei'
import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Object3D, PlaneGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { SEAT_STATUS } from '../data/seats.js'
import { BLOCKS, SEATS, TIERS, at, lengthAt } from './geometry.js'
import { noRaycast, sweep } from './shapes.jsx'
import { DISPLAY_FONT, useCanvasTexture } from './textures.js'

// Seat base plus a curved backrest. The back faces away from the pitch (+z).
function seatGeometry(detail) {
  const base = new BoxGeometry(0.54, 0.09, 0.46).translate(0, 0.42, -0.02)
  const back = new CylinderGeometry(0.46, 0.46, 0.46, detail, 1, true, -0.6, 1.2).translate(0, 0.72, -0.21)
  return mergeGeometries([base, back])
}

const TEAL = '#168f93'
const DEEP = '#13557a'

function paletteColor(block, seat) {
  if (block.tier === 'U' && block.section.stand === 'north' && isLetter(seat)) return '#f1fbff'
  if (block.tier === 'M') return '#173a66'
  const index = Number(block.section.id.slice(1))
  return index === 1 || index === 4 ? DEEP : TEAL
}

function Block({ block, geometry, mode, night }) {
  const mesh = useRef(null)
  const seats = SEATS[block.key]

  useLayoutEffect(() => {
    const dummy = new Object3D()
    seats.forEach((seat, i) => {
      dummy.position.set(...seat.position)
      dummy.rotation.set(0, seat.yaw, 0)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
    mesh.current.computeBoundingSphere()
  }, [seats, geometry])

  useLayoutEffect(() => {
    const color = new Color()
    seats.forEach((seat, i) => {
      color.set(mode === 'selected' ? '#e50914' : paletteColor(block, seat))
      if (mode === 'hover') color.offsetHSL(0, 0, 0.18)
      if (mode === 'dim') color.multiplyScalar(0.22)
      mesh.current.setColorAt(i, color)
    })
    mesh.current.instanceColor.needsUpdate = true
  }, [block, seats, mode, geometry])

  const emissive = mode === 'selected' ? '#57040a' : night && mode !== 'dim' ? '#06222a' : '#000000'

  return (
    <instancedMesh ref={mesh} args={[geometry, undefined, seats.length]} raycast={noRaycast}>
      <meshStandardMaterial roughness={0.38} metalness={0.05} emissive={emissive} side={DoubleSide} />
    </instancedMesh>
  )
}

// Invisible sloped shell over a block, used for hover and click.
function HitArea({ block, onHover, onSelect }) {
  const geometry = useMemo(() => {
    const { rows, v0, y0, depth, rise } = TIERS[block.tier]
    return sweep((t) => [v0 + t * rows * depth, y0 + t * rows * rise + 0.6], { from: block.section.start, to: block.section.end, segments: 8 })
  }, [block])
  return (
    <mesh
      geometry={geometry}
      onClick={(e) => {
        e.stopPropagation()
        if (e.delta < 6) onSelect(block.key)
      }}
      onPointerMove={(e) => {
        e.stopPropagation()
        onHover(block.key, e.nativeEvent)
      }}
      onPointerOut={() => onHover(null)}
    >
      <meshBasicMaterial visible={false} side={DoubleSide} />
    </mesh>
  )
}

// ---- Bookable seats: the block's real seats, coloured by status ----
const COLS = 10
const CELL = 96

function drawAtlas(ctx, dark) {
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `800 70px ${DISPLAY_FONT}`
  for (let i = 0; i < 100; i += 1) {
    const x = (i % COLS) * CELL + CELL / 2
    const y = Math.floor(i / COLS) * CELL + CELL / 2 + 3
    ctx.lineWidth = 10
    if (!dark) {
      ctx.strokeStyle = 'rgba(0,0,0,0.75)'
      ctx.strokeText(String(i + 1), x, y)
    }
    ctx.fillStyle = dark ? '#0c0c0e' : '#ffffff'
    ctx.fillText(String(i + 1), x, y)
  }
}

function label(value, position, yaw, size) {
  const plane = new PlaneGeometry(size, size).rotateY(Math.PI).rotateY(yaw).translate(...position)
  const col = (value - 1) % COLS
  const row = Math.floor((value - 1) / COLS)
  const uv = plane.attributes.uv
  const next = []
  for (let i = 0; i < uv.count; i += 1) next.push((col + uv.getX(i)) / COLS, 1 - (row + 1 - uv.getY(i)) / COLS)
  plane.setAttribute('uv', new Float32BufferAttribute(next, 2))
  return plane
}

const towardPitch = (seat, distance, lift) => [
  seat.position[0] - Math.sin(seat.yaw) * distance,
  seat.position[1] + lift,
  seat.position[2] - Math.cos(seat.yaw) * distance,
]

function Bookable({ block, seats, price, selected, onToggle, geometry, seated }) {
  const mesh = useRef(null)
  const [hovered, setHovered] = useState(null)
  const atlas = useCanvasTexture(COLS * CELL, COLS * CELL, (ctx) => drawAtlas(ctx, false))
  const darkAtlas = useCanvasTexture(COLS * CELL, COLS * CELL, (ctx) => drawAtlas(ctx, true))

  // Seat numbers sit just in front of each backrest: dark on the white seats, white on the rest.
  const [lightLabels, darkLabels] = useMemo(() => {
    const onLight = (seat) => seat.status === 'available' && !selected.has(seat.id)
    const number = (seat) => label(seat.number, towardPitch(seat, -0.14, 0.9), seat.yaw, 0.4)
    const parts = seats.filter((seat) => !onLight(seat)).map(number)
    // Row numbers at both ends of each row.
    for (let row = 1; row <= TIERS[block.tier].rows; row += 1) {
      const line = seats.filter((s) => s.row === row)
      for (const [seat, side] of [[line[0], -1], [line.at(-1), 1]]) {
        const { point } = at(seat.s + (side * 0.85) / lengthAt(TIERS[block.tier].v0 + row), TIERS[block.tier].v0 + (row - 1) * TIERS[block.tier].depth + 0.55, seat.position[1] + 0.7)
        parts.push(label(row, point, seat.yaw, 0.7))
      }
    }
    return [parts, seats.filter(onLight).map(number)].map((list) => (list.length ? mergeGeometries(list) : new BufferGeometry()))
  }, [block, seats, selected])
  useEffect(() => () => { lightLabels.dispose(); darkLabels.dispose() }, [lightLabels, darkLabels])

  useLayoutEffect(() => {
    const dummy = new Object3D()
    const color = new Color()
    seats.forEach((seat, i) => {
      dummy.position.set(...seat.position)
      dummy.rotation.set(0, seat.yaw, 0)
      dummy.scale.setScalar(1.12)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
      // From a seat the block looks like any other; only your own picks stay red.
      const natural = selected.has(seat.id) ? SEAT_STATUS.selected.color : paletteColor(block, seat)
      color.set(seated ? natural : SEAT_STATUS[selected.has(seat.id) ? 'selected' : seat.status].color)
      // A pale red answers the pointer on a seat that can be taken.
      if (hovered === i && seat.status === 'available' && !selected.has(seat.id)) color.set('#ff8b90')
      mesh.current.setColorAt(i, color)
    })
    mesh.current.instanceMatrix.needsUpdate = true
    mesh.current.instanceColor.needsUpdate = true
    mesh.current.computeBoundingSphere()
  }, [block, seats, selected, hovered, seated])

  useEffect(() => () => { document.body.style.cursor = '' }, [])
  const tip = hovered === null ? null : seats[hovered]

  return (
    <group>
      <instancedMesh
        ref={mesh}
        args={[geometry, undefined, seats.length]}
        onPointerMove={(e) => {
          e.stopPropagation()
          setHovered(e.instanceId)
          document.body.style.cursor = seats[e.instanceId].status === 'available' ? 'pointer' : 'not-allowed'
        }}
        onPointerOut={() => {
          setHovered(null)
          document.body.style.cursor = ''
        }}
        onClick={(e) => {
          e.stopPropagation()
          if (e.delta < 6) onToggle(seats[e.instanceId])
        }}
      >
        {seated
          ? <meshStandardMaterial key="real" roughness={0.38} metalness={0.05} side={DoubleSide} />
          : <meshBasicMaterial key="status" side={DoubleSide} toneMapped={false} />}
      </instancedMesh>
      {[[lightLabels, atlas], [darkLabels, darkAtlas]].map(([geometry, map], i) => (
        <mesh key={i} geometry={geometry} raycast={noRaycast} visible={!seated}>
          <meshBasicMaterial map={map} transparent alphaTest={0.25} toneMapped={false} />
        </mesh>
      ))}
      {tip && (
        <Html position={towardPitch(tip, 0, 1.7)} center zIndexRange={[20, 10]} style={{ pointerEvents: 'none' }}>
          <div className="w-max -translate-y-4 rounded-md border border-line border-t-2 border-t-brand bg-ink/95 px-3 py-2 text-xs shadow-xl" data-testid="seat-tooltip">
            <strong>Row {tip.row} · Seat {tip.number}</strong>
            <span className="block text-mist">{SEAT_STATUS[selected.has(tip.id) ? 'selected' : tip.status].label}{tip.status === 'available' && ` · ${price} DC`}</span>
          </div>
        </Html>
      )}
    </group>
  )
}

const NOBODY = []

export default function Seating({ mode, blockKey, hoveredKey, seats, price, selected, compact, limits, lod, night, seat, onHover, onSelect, onToggle, onCrowd }) {
  const geometry = useMemo(() => seatGeometry(compact ? 2 : 4), [compact])

  const seated = Boolean(seat)
  const neighbours = useMemo(
    () => (seated ? seats.filter((s) => s.status === 'booked' && s.id !== seat.id) : NOBODY),
    [seated, seats, seat],
  )

  const toneFor = (key) => {
    if (seated) return 'normal'
    if (key === hoveredKey) return 'hover'
    if (mode === 'overview') return 'normal'
    if (key === blockKey) return 'selected'
    return 'dim'
  }

  return (
    <group>
      {BLOCKS.map((block) =>
        mode === 'seats' && block.key === blockKey ? (
          <Bookable key={block.key} block={block} seats={seats} price={price} selected={selected} onToggle={onToggle} geometry={geometry} seated={seated} />
        ) : (
          <Block key={block.key} block={block} geometry={geometry} mode={toneFor(block.key)} night={night} />
        ),
      )}
      {mode !== 'seats' && BLOCKS.map((block) => <HitArea key={block.key} block={block} onHover={onHover} onSelect={onSelect} />)}
      <Crowd exclude={mode === 'overview' ? null : blockKey} limits={limits} lod={lod} neighbours={neighbours} onLoaded={onCrowd} />
    </group>
  )
}
