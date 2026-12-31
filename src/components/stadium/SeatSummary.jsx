import { motion } from 'framer-motion'
import { X } from 'lucide-react'
import { MAX_SEATS } from '../../data/stands.js'
import { formatCredits } from '../../utils/format.js'
import Button from '../Button.jsx'

export default function SeatSummary({ stand, chosen, notice, onRemove, onClear, onConfirm }) {
  // Group seat numbers by row for a compact read-out.
  const rows = new Map()
  chosen.forEach((seat) => rows.set(seat.row, [...(rows.get(seat.row) ?? []), seat]))
  const total = formatCredits(chosen.length * stand.price)

  return (
    <div className="panel border-t-2 border-t-brand" data-testid="summary">
      <div className="border-b border-line p-5">
        <p className="eyebrow">Your selection</p>
        <h2 className="mt-1 text-xl font-extrabold leading-tight">{stand.name}</h2>
        <p className="mt-2 text-sm text-mist"><strong className="font-display text-2xl text-white">{formatCredits(stand.price)}</strong> per seat</p>
      </div>

      <div className="p-5">
        {chosen.length === 0 ? (
          <p className="rounded-md border border-dashed border-line px-4 py-6 text-center text-sm text-mist">Click a white seat to select it. You can choose up to {MAX_SEATS}.</p>
        ) : (
          <ul className="space-y-3">
            {[...rows].sort((a, b) => a[0] - b[0]).map(([row, seats]) => (
              <li key={row} className="flex items-start gap-3">
                <span className="w-14 shrink-0 pt-2 text-sm font-semibold text-mist">Row {row}</span>
                <span className="flex flex-wrap gap-2">
                  {seats.sort((a, b) => a.number - b.number).map((seat) => (
                    <motion.button key={seat.id} type="button" onClick={() => onRemove(seat)} aria-label={`Remove row ${row} seat ${seat.number}`}
                      initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-brand px-3 py-2 text-sm font-bold shadow-[0_0_16px_-4px_rgba(229,9,20,0.9)] hover:bg-brand-hover">
                      Seat {seat.number}<X className="size-3.5" />
                    </motion.button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p role="status" className="mt-3 min-h-5 text-sm text-amber-300">{notice}</p>

        <dl className="space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><dt className="text-mist">Seats selected</dt><dd className="font-semibold" data-testid="count">{chosen.length}</dd></div>
          <div className="flex justify-between"><dt className="text-mist">Price per seat</dt><dd className="font-semibold">{formatCredits(stand.price)}</dd></div>
          <div className="flex items-baseline justify-between pt-1">
            <dt className="font-semibold">Total price</dt>
            {/* A new key on every change replays the flash. */}
            <motion.dd key={total} initial={{ color: '#ff5a60' }} animate={{ color: '#ffffff' }} transition={{ duration: 0.7 }} className="font-display text-4xl font-extrabold" data-testid="total">{total}</motion.dd>
          </div>
        </dl>
        <p className="mt-1 text-xs text-mist">DC = demo credits, not money.</p>
        <Button className="mt-5 w-full" disabled={!chosen.length} onClick={onConfirm}>Confirm demo booking</Button>
        {chosen.length > 0 && (
          <button type="button" onClick={onClear} className="mt-3 w-full cursor-pointer text-sm text-mist hover:text-white">Clear selection</button>
        )}
      </div>
    </div>
  )
}
