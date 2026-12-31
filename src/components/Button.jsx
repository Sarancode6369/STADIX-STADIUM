import { Link } from 'react-router-dom'
import { cn } from '../utils/cn.js'

const VARIANTS = {
  primary: 'bg-brand text-white shadow-[0_0_0_0_rgba(229,9,20,0)] hover:bg-brand-hover hover:shadow-[0_8px_32px_-8px_rgba(229,9,20,0.85)]',
  secondary: 'border border-white/30 bg-ink/40 text-white hover:border-white hover:bg-white/10',
}

export default function Button({ to, variant = 'primary', className, children, ...props }) {
  const classes = cn(
    'inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-md px-7 py-3.5 text-sm font-bold transition duration-200 active:translate-y-px disabled:pointer-events-none disabled:opacity-40',
    VARIANTS[variant],
    className,
  )
  if (to) return <Link to={to} className={classes} {...props}>{children}</Link>
  return <button type="button" className={classes} {...props}>{children}</button>
}
