import logo from '../../assets/stadix-logo-cutout.png'
import { seatsByRow } from '../../utils/booking.js'
import { formatCredits, formatDate, formatTime } from '../../utils/format.js'
import DemoQr from './DemoQr.jsx'

function Field({ label, children, className = '' }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="text-xs font-semibold text-brand-soft">{label}</dt>
      <dd className="mt-0.5 break-words font-display text-base font-bold uppercase leading-tight sm:text-lg">{children}</dd>
    </div>
  )
}

/** Faint bowl and pitch line art behind the ticket. */
function StadiumArt() {
  return (
    <svg viewBox="0 0 400 240" className="pointer-events-none absolute inset-0 h-full w-full opacity-25" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="#e50914" strokeWidth="0.8">
        {[0, 1, 2, 3, 4].map((i) => <ellipse key={i} cx="250" cy="130" rx={80 + i * 30} ry={48 + i * 20} opacity={1 - i * 0.16} />)}
        <rect x="200" y="100" width="100" height="60" />
        <path d="M250 100v60" />
        <circle cx="250" cy="130" r="11" />
      </g>
    </svg>
  )
}

// Half-circle bites where the stub tears off: top/bottom when wide, left/right when stacked.
const NOTCH = 'absolute size-7 rounded-full border border-brand/60 bg-ink'

export default function DigitalTicket({ booking }) {
  const { match, stadium } = booking
  const date = new Date(match.kickoff)

  return (
    <article data-testid="ticket" aria-label={`Demo ticket ${booking.bookingId}`}
      className="relative overflow-hidden rounded-xl border border-line border-t-4 border-t-brand bg-charcoal text-left shadow-[0_0_50px_-18px_rgba(229,9,20,0.75)] md:flex">
      <StadiumArt />

      <div className="relative min-w-0 flex-1 p-5 sm:p-7">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <img src={logo} alt="STADIX" className="h-14 w-auto" />
          <p className="rounded-md bg-brand px-3 py-1.5 text-xs font-bold uppercase">Demo booking</p>
        </header>

        <p className="mt-5 text-xs uppercase tracking-[0.2em] text-mist">{match.competition}</p>
        <div className="mt-2 flex items-center gap-4 sm:gap-6">
          <p className="border-r border-white/15 pr-4 text-center font-display font-extrabold uppercase leading-none sm:pr-6">
            <span className="block text-5xl text-brand">{date.getDate()}</span>
            <span className="block text-xl">{date.toLocaleString('en-GB', { month: 'short' })}</span>
          </p>
          <h2 className="min-w-0 text-2xl font-extrabold leading-none sm:text-3xl">
            <span className="block">{match.home}</span>
            <span className="my-1 block text-base text-brand">vs</span>
            <span className="block">{match.away}</span>
          </h2>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-white/10 pt-5 sm:grid-cols-4">
          <Field label="Date" className="sm:col-span-2">{formatDate(match.kickoff)}</Field>
          <Field label="Kick-off">{formatTime(match.kickoff)}</Field>
          <Field label="Stadium">{stadium.name}</Field>
          <Field label="Stand">{stadium.stand}</Field>
          <Field label="Section">{booking.section}</Field>
          <Field label="Row">{booking.row}</Field>
          <Field label="Seats">
            {seatsByRow(booking.seats).map(([row, numbers]) => (
              <span key={row} className="block">{booking.row.includes(',') && <span className="text-mist">R{row}: </span>}{numbers.join(', ')}</span>
            ))}
          </Field>
        </dl>
      </div>

      <div className="relative border-t-2 border-dashed border-white/25 md:border-l-2 md:border-t-0" aria-hidden="true">
        <span className={`${NOTCH} -left-3.5 -top-3.5 md:-left-[15px]`} />
        <span className={`${NOTCH} -right-3.5 -top-3.5 md:-bottom-3.5 md:-left-[15px] md:right-auto md:top-auto`} />
      </div>

      <div className="relative flex flex-col items-center justify-center gap-4 p-5 text-center sm:p-7 md:w-64 md:shrink-0">
        <DemoQr seed={booking.bookingId} />
        <dl className="w-full space-y-3">
          <Field label="Booking reference"><span className="text-lg" data-testid="reference">{booking.bookingId}</span></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Tickets">{booking.quantity}</Field>
            <Field label="Per ticket">{formatCredits(booking.pricePerSeat)}</Field>
          </div>
          <Field label="Total (demo)"><span className="text-3xl">{formatCredits(booking.totalAmount)}</span></Field>
        </dl>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand">Demo booking only</p>
      </div>
    </article>
  )
}
