import { SEAT_STATUS } from '../../data/seats.js'
import { cn } from '../../utils/cn.js'

/** Flat seat map: easier on small screens, with keyboards and screen readers. */
export default function SeatMap2D({ seats, selected, onToggle }) {
  const rows = Map.groupBy ? [...Map.groupBy(seats, (s) => s.row).values()] : Object.values(seats.reduce((all, s) => ({ ...all, [s.row]: [...(all[s.row] ?? []), s] }), {}))
  return (
    <div className="absolute inset-0 bg-ink pb-20 pt-28 sm:pb-16 sm:pt-36" data-testid="seat-map-2d">
      <div className="h-full overflow-auto px-3 pt-3">
      <div className="mx-auto w-max">
        <p className="mb-5 border-b-2 border-emerald-500/80 bg-gradient-to-t from-emerald-900/60 to-transparent py-2 text-center text-xs font-bold text-emerald-200">Pitch side</p>
        {rows.map((row) => (
          <div key={row[0].row} className="mb-1.5 flex items-center justify-center gap-1">
            <span className="w-6 text-xs font-bold text-mist">{row[0].row}</span>
            {row.map((seat) => {
              const isSelected = selected.has(seat.id)
              const status = isSelected ? 'selected' : seat.status
              return (
                <button key={seat.id} type="button" disabled={seat.status !== 'available'} aria-pressed={isSelected}
                  aria-label={`Row ${seat.row} seat ${seat.number}, ${SEAT_STATUS[status].label}`}
                  title={`Row ${seat.row} · Seat ${seat.number} · ${SEAT_STATUS[status].label}`}
                  onClick={() => onToggle(seat)}
                  style={{ background: SEAT_STATUS[status].color }}
                  className={cn('size-7 cursor-pointer rounded-t-lg rounded-b-sm text-[11px] font-bold transition duration-150 enabled:hover:-translate-y-0.5 enabled:active:scale-90 disabled:cursor-not-allowed',
                    status === 'selected' ? 'text-white shadow-[0_0_14px_1px_rgba(229,9,20,0.95)]' : status === 'available' ? 'text-ink' : 'text-white/60 line-through')}>
                  {seat.number}
                </button>
              )
            })}
            <span className="w-6 text-right text-xs font-bold text-mist">{row[0].row}</span>
          </div>
        ))}
      </div>
      </div>
    </div>
  )
}
