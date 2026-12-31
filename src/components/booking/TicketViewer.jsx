import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import DigitalTicket from './DigitalTicket.jsx'

/** The ticket alone, filling the screen. Escape or Close returns to the confirmation. */
export default function TicketViewer({ booking, open, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    if (open && !ref.current.open) ref.current.showModal()
    if (!open && ref.current.open) ref.current.close()
  }, [open])

  return (
    <dialog ref={ref} onClose={onClose} aria-label="Your demo ticket"
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-ink/95 p-4 text-snow backdrop-blur-xl sm:p-8">
      {open && (
        <div className="mx-auto flex min-h-full max-w-4xl flex-col justify-center gap-5">
          <button type="button" onClick={onClose} className="inline-flex cursor-pointer items-center gap-2 self-end rounded-md border border-white/25 px-4 py-2 text-sm font-semibold hover:border-brand">
            <X className="size-4" />Close
          </button>
          <DigitalTicket booking={booking} />
          <p className="text-center text-sm font-bold uppercase text-brand">Demo booking only</p>
        </div>
      )}
    </dialog>
  )
}
