import { QR_SIZE, demoQrCells } from '../../utils/demoQr.js'

export default function DemoQr({ seed }) {
  return (
    <figure className="w-32 shrink-0">
      <div className="rounded-xl bg-white p-2">
        <svg viewBox={`0 0 ${QR_SIZE} ${QR_SIZE}`} className="block w-full" role="img" aria-label="Decorative demo QR graphic, not scannable">
          {demoQrCells(seed).map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1.03" height="1.03" fill="#0a0a0b" />)}
          <text x={QR_SIZE / 2} y="13.7" textAnchor="middle" fontSize="3.2" fontWeight="800" fill="#c40812">DEMO QR</text>
        </svg>
      </div>
      <figcaption className="mt-1.5 text-center text-[10px] uppercase tracking-widest text-mist">Not valid for entry</figcaption>
    </figure>
  )
}
