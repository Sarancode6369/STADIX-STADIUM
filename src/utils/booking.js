import { MAX_SEATS, getStand } from '../data/stands.js'
import { TIERS, getBlock } from '../three/geometry.js'

export const STADIUM_NAME = 'STADIX Stadium'

/** STX-DEMO-YYYYMMDD-NNN. The counter is per browser and per day; nothing is sent anywhere. */
export function nextBookingId(now = new Date()) {
  const pad = (n, size = 2) => String(n).padStart(size, '0')
  const day = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  let count = memory.day === day ? memory.count : 0
  try {
    const stored = JSON.parse(localStorage.getItem('stadix-demo-counter'))
    if (stored?.day === day) count = Math.max(count, stored.count)
  } catch { /* storage blocked: the in-memory counter still works */ }
  memory = { day, count: count + 1 }
  try {
    localStorage.setItem('stadix-demo-counter', JSON.stringify(memory))
  } catch { /* ignore */ }
  return `STX-DEMO-${day}-${pad(memory.count, 3)}`
}
let memory = { day: '', count: 0 }

/** Builds the booking from the real selection. Throws if the selection is not bookable. */
export function createBooking({ match, blockKey, seats, price }) {
  if (!match || !blockKey) throw new Error('Choose a match and a section first.')
  if (!seats.length) throw new Error('Select at least one seat first.')
  if (seats.length > MAX_SEATS) throw new Error(`The demo allows up to ${MAX_SEATS} seats.`)
  if (seats.some((s) => s.status !== 'available')) throw new Error('One of those seats is no longer available.')

  const { section, tier } = getBlock(blockKey)
  const picked = seats.map(({ id, row, number }) => ({ id, row, number })).sort((a, b) => a.row - b.row || a.number - b.number)
  return {
    bookingId: nextBookingId(),
    bookingType: 'DEMO',
    match: { ...match },
    stadium: { name: STADIUM_NAME, stand: getStand(section.stand).name },
    section: `${section.id} · ${TIERS[tier].name}`,
    row: [...new Set(picked.map((s) => s.row))].join(', '),
    seats: picked,
    quantity: picked.length,
    pricePerSeat: price,
    totalAmount: picked.length * price,
    status: 'DEMO CONFIRMED',
  }
}

/** [[row, [numbers]], …] */
export const seatsByRow = (seats) =>
  [...seats.reduce((rows, s) => rows.set(s.row, [...(rows.get(s.row) ?? []), s.number]), new Map())]

export const seatLabel = (seats) => seatsByRow(seats).map(([row, numbers]) => `Row ${row}: ${numbers.join(', ')}`).join(' | ')
