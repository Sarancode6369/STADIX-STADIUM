import { BLOCKS, SEATS, TIERS, getBlock } from '../three/geometry.js'
import { getStand } from './stands.js'

export const SEAT_STATUS = {
  available: { label: 'Available', color: '#ececf0' },
  selected: { label: 'Selected', color: '#e50914' },
  booked: { label: 'Booked', color: '#63636d' },
  unavailable: { label: 'Unavailable', color: '#2e2e35' },
}

// Small seeded generator so a fixture always shows the same demo occupancy.
function seeded(text) {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

export function generateSeats(blockKey, matchId) {
  const random = seeded(`${matchId}:${blockKey}`)
  return SEATS[blockKey].map((seat) => {
    const roll = random()
    return { ...seat, status: roll < 0.24 ? 'booked' : roll < 0.31 ? 'unavailable' : 'available' }
  })
}

export const countAvailable = (seats) => seats.filter((s) => s.status === 'available').length

/** Demo price for a block: the stand's base price scaled by tier, to the nearest 5. */
export function blockPrice(blockKey) {
  const { section, tier } = getBlock(blockKey)
  return Math.round((getStand(section.stand).price * TIERS[tier].price) / 5) * 5
}

/** The cheapest seat in the ground: what every "from" price on the site shows. */
export const LOWEST_PRICE = Math.min(...BLOCKS.map((b) => blockPrice(b.key)))

