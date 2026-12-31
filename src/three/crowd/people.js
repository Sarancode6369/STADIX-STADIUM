// Who sits where: a fixed, seeded crowd, so the same faces are in the same seats every visit.
import { Color, Matrix4, Object3D } from 'three'
import { BLOCKS, SEATS } from '../geometry.js'
import { TEAM_KITS } from '../../match/store.js'
import { isLetter, isLetterBand } from '../lettering.js'

const AWAY = new Set(['S3', 'S4'])
const CASUAL = ['#2b2f38', '#d7d9de', '#59606c', '#8d8578', '#3f5d4a', '#7a2b30', '#c9a86a', '#1f2c4a', '#111216', '#a8b6c8', '#e0a93b', '#5b3f6e']

export function makeRandom(seed) {
  let value = seed
  return () => (value = (value * 16807) % 2147483647) / 2147483647
}

/**
 * One spectator for a seat. `calm` people stay seated; `recent` holds the faces nearby,
 * which are not repeated; `turn` angles someone towards a neighbour they are talking to.
 */
export function makeFan(seat, block, random, models, { calm = false, recent = [], turn = 0 } = {}) {
  const stand = block.section.stand
  const letter = block.tier === 'U' && stand === 'north' && isLetterBand(seat)
  const team = AWAY.has(block.section.id) ? 1 : random() < 0.1 ? 2 : 0
  let jersey = team !== 2 && random() < 0.62
  let shirt = jersey ? TEAM_KITS[team].shirt : CASUAL[Math.floor(random() * CASUAL.length)]
  if (jersey && random() < 0.14) shirt = '#eef0f4'
  // Half of those in their own clothes keep them as photographed; the rest get another colour.
  if (!jersey && random() < 0.5) jersey = true
  // The word STADIX stays readable: its seats wear white, the ones around it wear dark.
  if (letter) {
    jersey = true
    shirt = isLetter(seat) ? '#ffffff' : '#0d2c3a'
  }
  const roll = random()
  let role = calm ? 1 : turn ? 4 : 0
  if (!role && !letter && team !== 2 && roll < 0.05) role = 2
  if (!role && !letter && team !== 2 && roll > 0.993) role = 3
  // Scarves and flags are always in team colours.
  if (role === 2 || role === 3) {
    jersey = true
    shirt = TEAM_KITS[team].shirt
  }
  // Children are about one in ten.
  const wanted = random() < 0.1
  const pool = models.filter((m) => m.child === wanted && !recent.includes(m.index))
  const person = pool[Math.floor(random() * pool.length)] ?? models[Math.floor(random() * models.length)]
  recent.push(person.index)
  if (recent.length > 7) recent.shift()

  const yaw = seat.yaw + (turn || (random() - 0.5) * 0.3)
  const dummy = new Object3D()
  dummy.position.set(...seat.position)
  dummy.rotation.set(0, yaw, 0)
  const size = 0.94 + random() * 0.1
  dummy.scale.set(size * (0.93 + random() * 0.14), size, size)
  dummy.updateMatrix()
  const colour = new Color(shirt)
  return {
    block: block.key,
    model: person.index,
    position: seat.position,
    yaw,
    size,
    role,
    team: Math.min(team, 1),
    matrix: new Float32Array(new Matrix4().copy(dummy.matrix).elements),
    fan: new Float32Array([random(), team, jersey ? 1 : 0, role]),
    shirt: new Float32Array([colour.r, colour.g, colour.b]),
  }
}

/** How far to turn from `seat` to face `other`. */
function towards(seat, other) {
  const want = Math.atan2(-(other.position[0] - seat.position[0]), -(other.position[2] - seat.position[2]))
  const delta = Math.atan2(Math.sin(want - seat.yaw), Math.cos(want - seat.yaw))
  return Math.sign(delta) * 0.6
}

export function fillStadium(models, share) {
  const random = makeRandom(7)
  const people = []
  for (const block of BLOCKS) {
    const seats = SEATS[block.key]
    const recent = []
    for (let i = 0; i < seats.length; i += 1) {
      const seat = seats[i]
      const next = seats[i + 1]
      const letter = block.tier === 'U' && block.section.stand === 'north' && isLetterBand(seat)
      if (!letter && random() >= share) continue
      // Now and then two neighbours turn to each other.
      if (next && next.row === seat.row && random() < 0.05) {
        people.push(makeFan(seat, block, random, models, { recent, turn: towards(seat, next) }))
        people.push(makeFan(next, block, random, models, { recent, turn: towards(next, seat) }))
        i += 1
      } else {
        people.push(makeFan(seat, block, random, models, { recent }))
      }
    }
  }
  return people
}
