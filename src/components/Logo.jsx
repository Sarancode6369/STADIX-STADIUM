import { Link } from 'react-router-dom'
import logo from '../assets/stadix-logo-cutout.png'
import { cn } from '../utils/cn.js'

export default function Logo({ className = 'h-12 sm:h-16' }) {
  return (
    <Link to="/" className="flex min-w-0 shrink-0 items-center" aria-label="STADIX home">
      <img src={logo} alt="STADIX Stadium" className={cn('w-auto max-w-full object-contain', className)} />
    </Link>
  )
}
