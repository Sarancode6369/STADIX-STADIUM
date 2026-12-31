import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Download, House, Maximize2, RotateCcw } from 'lucide-react'
import backdrop from '../assets/aerial.webp'
import DigitalTicket from '../components/booking/DigitalTicket.jsx'
import TicketViewer from '../components/booking/TicketViewer.jsx'
import Button from '../components/Button.jsx'
import { seatsByRow } from '../utils/booking.js'
import { downloadTicketPdf } from '../utils/ticketPdf.js'
import { formatCredits, formatDate, formatTime } from '../utils/format.js'

const rise = (delay) => ({ initial: { opacity: 0, y: 28 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay, ease: 'easeOut' } })

function SuccessIcon() {
  return (
    <motion.div className="relative mx-auto size-20" initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 14 }} aria-hidden="true">
      {/* One pulse of light to mark the confirmation. */}
      <motion.span className="absolute inset-0 rounded-full border-2 border-brand" initial={{ scale: 1, opacity: 0.9 }} animate={{ scale: 1.7, opacity: 0 }} transition={{ duration: 1.1, delay: 0.35, ease: 'easeOut' }} />
      <span className="absolute inset-0 rounded-full bg-brand shadow-[0_0_36px_-4px_rgba(229,9,20,0.9)]" />
      <svg viewBox="0 0 48 48" className="relative size-full">
        <motion.path d="M13 25l8 8 15-17" fill="none" stroke="white" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.55, delay: 0.35 }} />
      </svg>
    </motion.div>
  )
}

function Backdrop() {
  return (
    <div className="pointer-events-none fixed inset-0" aria-hidden="true">
      <img src={backdrop} alt="" className="h-full w-full object-cover opacity-30" />
      <div className="absolute inset-0 bg-gradient-to-b from-ink/50 via-ink/90 to-ink" />
      <div className="ring-line absolute inset-x-0 top-0" />
    </div>
  )
}

function Panel({ title, rows }) {
  return (
    <section className="panel p-5 sm:p-6">
      <h3 className="border-b border-line pb-3 text-lg font-extrabold">{title}</h3>
      <dl className="mt-3 space-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="shrink-0 text-mist">{label}</dt>
            <dd className="text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export default function ConfirmationPage() {
  // The booking travels in router state, so it survives a refresh but is never sent anywhere.
  const booking = useLocation().state?.booking
  const [viewing, setViewing] = useState(false)
  const [download, setDownload] = useState('idle')

  // Braces matter: newer browsers return a promise from scrollTo, which React would treat as a cleanup.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  if (!booking) {
    return (
      <main className="grid min-h-dvh place-items-center p-6 text-center">
        <div>
          <h1 className="heading-section">No demo booking yet</h1>
          <p className="lede mt-3">Choose your seats first, then confirm the demo booking.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button to="/seats">Choose seats</Button>
            <Button to="/" variant="secondary">Back to stadium</Button>
          </div>
        </div>
      </main>
    )
  }

  const { match, stadium } = booking
  const save = async () => {
    setDownload('working')
    try {
      await downloadTicketPdf(booking)
      setDownload('done')
    } catch (error) {
      console.error(error)
      setDownload('failed')
    }
  }

  return (
    <main className="relative min-h-dvh overflow-x-clip px-4 py-10 sm:px-8 sm:py-14">
      <Backdrop />
      <div className="relative mx-auto max-w-4xl">
        <header className="text-center">
          <SuccessIcon />
          <motion.div {...rise(0.15)}>
            <h1 className="mt-6 text-3xl font-black leading-none sm:text-6xl">Booking confirmed!</h1>
            <p className="lede mt-3">Your stadium experience is ready.</p>
            <p className="mt-4 inline-block rounded-md border border-brand/70 bg-ink/70 px-5 py-2 text-sm font-bold uppercase">Demo booking only</p>
          </motion.div>
        </header>

        <motion.div className="mt-10" {...rise(0.35)}>
          <DigitalTicket booking={booking} />
        </motion.div>

        <motion.div className="mt-6 grid gap-3 sm:grid-cols-2" {...rise(0.5)}>
          <Button onClick={save} disabled={download === 'working'}>
            <Download className="size-4" />{download === 'working' ? 'Preparing PDF…' : 'Download demo ticket'}
          </Button>
          <Button variant="secondary" onClick={() => setViewing(true)}><Maximize2 className="size-4" />View my ticket</Button>
          <Button variant="secondary" to={`/seats?match=${match.id}`} replace><RotateCcw className="size-4" />Book another demo</Button>
          <Button variant="secondary" to="/"><House className="size-4" />Back to stadium</Button>
        </motion.div>
        <p role="status" className="mt-3 min-h-5 text-center text-sm text-mist">
          {download === 'done' && 'Your demo ticket PDF has been generated. Check your downloads.'}
          {download === 'failed' && <span className="text-amber-300">The PDF could not be created. Please try again.</span>}
        </p>

        <motion.div className="mt-6" {...rise(0.65)} data-testid="booking-summary">
          <h2 className="mb-4 text-2xl font-extrabold">Booking summary</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Panel title="Match" rows={[
              ['Fixture', `${match.home} vs ${match.away}`],
              ['Competition', match.competition],
              ['Date', formatDate(match.kickoff)],
              ['Kick-off', formatTime(match.kickoff)],
            ]} />
            <Panel title="Stadium" rows={[
              ['Venue', stadium.name],
              ['Stand', stadium.stand],
              ['Section', booking.section],
              ['Status', booking.status],
            ]} />
            <Panel title="Seats" rows={[
              ...seatsByRow(booking.seats).map(([row, numbers]) => [`Row ${row}`, `Seat ${numbers.join(', ')}`]),
              ['Ticket quantity', booking.quantity],
            ]} />
            <Panel title="Price" rows={[
              ['Price per ticket', formatCredits(booking.pricePerSeat)],
              ['Breakdown', `${booking.quantity} × ${formatCredits(booking.pricePerSeat)}`],
              ['Total demo amount', formatCredits(booking.totalAmount)],
            ]} />
          </div>
          <p className="mt-5 text-center text-xs text-mist">DC = demo credits, not money. Nothing was charged or reserved, and this is not a valid entry pass.</p>
        </motion.div>
      </div>
      <TicketViewer booking={booking} open={viewing} onClose={() => setViewing(false)} />
    </main>
  )
}
