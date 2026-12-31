import logoUrl from '../assets/stadix-logo-cutout.png'
import { seatsByRow } from './booking.js'
import { QR_SIZE, demoQrCells } from './demoQr.js'
import { formatCredits, formatDate, formatTime } from './format.js'

const INK = [12, 12, 14]
const DARK = [23, 23, 26]
const RED = [229, 9, 20]
const DEEP_RED = [176, 7, 16]
const GREY = [112, 112, 120]
const SOFT_RED = [255, 90, 96]
const WHITE = [255, 255, 255]

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })

/** The source logo is far larger than it prints, so scale it down to keep the file small. */
function shrink(image, width) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = Math.round((width * image.height) / image.width)
  const context = canvas.getContext('2d')
  context.fillStyle = `rgb(${INK.join(',')})`
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.92)
}

export const ticketFileName = (booking) => `STADIX-demo-ticket-${booking.bookingId}.pdf`

/** Draws an A4 ticket and summary, then downloads it. jsPDF loads only when needed. */
export async function downloadTicketPdf(booking) {
  const { jsPDF } = await import('jspdf')
  const logo = await loadImage(logoUrl).catch(() => null)
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
  const { match, stadium } = booking
  const date = formatDate(match.kickoff)
  const time = formatTime(match.kickoff)

  const text = (value, x, y, { size = 10, color = INK, bold = false, maxWidth, ...options } = {}) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(...color)
    // Shrink long values so they never run out of their column.
    while (maxWidth && size > 6 && pdf.getTextWidth(value) > maxWidth) pdf.setFontSize((size -= 0.5))
    pdf.text(value, x, y, options)
  }
  const box = (x, y, w, h, color, radius = 0) => {
    pdf.setFillColor(...color)
    if (radius) pdf.roundedRect(x, y, w, h, radius, radius, 'F')
    else pdf.rect(x, y, w, h, 'F')
  }

  text('DEMO BOOKING ONLY', 105, 17, { size: 22, bold: true, color: DEEP_RED, align: 'center' })
  text('Simulation. Not a real ticket, not valid for entry. Nothing was charged or reserved.', 105, 24, { color: GREY, align: 'center' })

  // Ticket body and stub
  box(12, 32, 186, 100, INK, 5)
  box(12, 32, 186, 3, RED, 1.5)
  pdf.setDrawColor(...RED).setLineWidth(0.6).roundedRect(12, 32, 186, 100, 5, 5, 'S')
  pdf.setDrawColor(72, 20, 24).setLineWidth(0.3)
  for (let i = 0; i < 4; i++) pdf.ellipse(78, 92, 30 + i * 9, 13 + i * 5, 'S')

  if (logo) pdf.addImage(shrink(logo, 520), 'JPEG', 36 - (16 * logo.width) / logo.height / 2, 41, (16 * logo.width) / logo.height, 16)
  else text('STADIX', 36, 51, { size: 14, bold: true, align: 'center' })
  box(100, 40, 40, 8, DEEP_RED, 4)
  text('DEMO BOOKING', 120, 45.4, { size: 9, bold: true, color: WHITE, align: 'center' })
  text(match.competition, 140, 55, { size: 8, color: GREY, align: 'right', maxWidth: 80 })

  text(match.home, 18, 70, { size: 20, bold: true, color: WHITE, maxWidth: 122 })
  text('VS', 18, 77, { size: 11, bold: true, color: RED })
  text(match.away, 18, 85, { size: 20, bold: true, color: WHITE, maxWidth: 122 })

  const field = (label, value, x, y, width) => {
    text(label, x, y, { size: 7, bold: true, color: SOFT_RED })
    text(value, x, y + 5.5, { size: 11, bold: true, color: WHITE, maxWidth: width })
  }
  field('DATE', date, 18, 95, 38)
  field('KICK-OFF', time, 60, 95, 24)
  field('STADIUM', stadium.name, 90, 95, 50)
  field('STAND', stadium.stand, 18, 108, 38)
  field('SECTION', booking.section.replace(' · ', ' / '), 60, 108, 80)
  field('ROW', booking.row, 18, 121, 38)
  field('SEATS', seatsByRow(booking.seats).map(([row, n]) => `R${row}: ${n.join(', ')}`).join('   '), 60, 121, 84)

  // Perforation
  pdf.setDrawColor(...GREY).setLineDashPattern([2, 2], 0).line(147, 37, 147, 127).setLineDashPattern([], 0)
  box(143, 28, 8, 8, WHITE, 4)
  box(143, 128, 8, 8, WHITE, 4)

  // Decorative QR
  const cell = 34 / QR_SIZE
  box(153, 40, 39, 39, WHITE, 2)
  for (const [x, y] of demoQrCells(booking.bookingId)) box(155.5 + x * cell, 42.5 + y * cell, cell + 0.03, cell + 0.03, INK)
  text('DEMO QR', 172.5, 60.8, { size: 10, bold: true, color: DEEP_RED, align: 'center' })
  text('Decorative only', 172.5, 84, { size: 7, color: GREY, align: 'center' })
  const stub = (label, value, y) => {
    text(label, 172.5, y, { size: 7, bold: true, color: SOFT_RED, align: 'center' })
    text(value, 172.5, y + 5.5, { size: 11, bold: true, color: WHITE, align: 'center', maxWidth: 42 })
  }
  stub('REFERENCE', booking.bookingId, 92)
  stub('TICKETS', String(booking.quantity), 105)
  stub('TOTAL (DEMO)', formatCredits(booking.totalAmount), 118)

  // Summary
  text('Booking summary', 12, 149, { size: 15, bold: true })
  const rows = [
    ['Reference', booking.bookingId],
    ['Status', booking.status],
    ['Match', `${match.home} vs ${match.away}`],
    ['Competition', match.competition],
    ['Date and time', `${date}, ${time}`],
    ['Stadium', stadium.name],
    ['Stand and section', `${stadium.stand}, ${booking.section}`],
    ...seatsByRow(booking.seats).map(([row, numbers]) => [`Row ${row}`, `Seat ${numbers.join(', ')}`]),
    ['Number of tickets', String(booking.quantity)],
    ['Price per ticket', formatCredits(booking.pricePerSeat)],
    ['Price breakdown', `${booking.quantity} x ${formatCredits(booking.pricePerSeat)} = ${formatCredits(booking.totalAmount)}`],
  ]
  let y = 158
  for (const [label, value] of rows) {
    text(label, 12, y, { color: GREY })
    text(value, 198, y, { bold: true, align: 'right', maxWidth: 130 })
    pdf.setDrawColor(225, 228, 236).setLineWidth(0.2).line(12, y + 2.5, 198, y + 2.5)
    y += 8
  }
  box(12, y, 186, 14, DARK, 3)
  text('Total demo amount', 18, y + 9, { size: 12, bold: true, color: WHITE })
  text(formatCredits(booking.totalAmount), 192, y + 9.5, { size: 16, bold: true, color: WHITE, align: 'right' })
  text('DC = demo credits, not money.', 12, y + 21, { size: 8, color: GREY })
  text('STADIX  ·  DEMO BOOKING ONLY', 105, 288, { size: 9, bold: true, color: DEEP_RED, align: 'center' })

  pdf.setProperties({ title: `STADIX demo ticket ${booking.bookingId}`, subject: 'DEMO BOOKING ONLY' })
  pdf.save(ticketFileName(booking))
}
