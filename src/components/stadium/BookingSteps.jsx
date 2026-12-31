import { cn } from '../../utils/cn.js'

const STEPS = ['Section', 'Seats', 'Confirm']

/** Where you are in the booking: `current` is the index of the step in progress. */
export default function BookingSteps({ current }) {
  return (
    <ol className="mb-3 grid grid-cols-3 gap-2" aria-label="Booking progress">
      {STEPS.map((step, i) => (
        <li key={step} aria-current={i === current ? 'step' : undefined}
          className={cn('border-t-2 pt-2 text-xs font-bold transition-colors duration-500', i < current ? 'border-brand/60 text-white/70' : i === current ? 'border-brand text-white shadow-[0_-4px_14px_-4px_rgba(229,9,20,0.9)]' : 'border-line text-mist')}>
          {i + 1}. {step}
        </li>
      ))}
    </ol>
  )
}
