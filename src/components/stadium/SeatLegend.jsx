import { SEAT_STATUS } from '../../data/seats.js'

export default function SeatLegend() {
  return (
    <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs font-semibold" aria-label="Seat legend">
      {Object.entries(SEAT_STATUS).map(([key, { label, color }]) => (
        <li key={key} className="flex items-center gap-1.5">
          <span className="grid size-3.5 place-items-center rounded-t-[5px] rounded-b-[2px] text-[11px] leading-none ring-1 ring-white/25" style={{ background: color }}>
            {key === 'booked' || key === 'unavailable' ? '/' : ''}
          </span>
          {label}
        </li>
      ))}
    </ul>
  )
}
