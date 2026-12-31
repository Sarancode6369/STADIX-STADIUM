import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { NAV_LINKS } from '../data/navigation.js'
import { cn } from '../utils/cn.js'
import DemoBadge from './DemoBadge.jsx'
import Logo from './Logo.jsx'

const linkClass = ({ isActive }) =>
  cn(
    // A red light strip under the current page, brightening in from the centre.
    'relative px-4 py-2.5 text-sm font-semibold transition-colors after:absolute after:inset-x-4 after:bottom-0 after:h-0.5 after:bg-brand after:shadow-[0_0_10px_rgba(229,9,20,0.9)] after:transition-transform after:duration-300',
    isActive ? 'text-white after:scale-x-100' : 'text-white/70 after:scale-x-0 hover:text-white hover:after:scale-x-100',
  )

export default function Navbar() {
  const { pathname } = useLocation()
  // Remember which page the menu was opened on, so navigating closes it.
  const [openPath, setOpenPath] = useState(null)
  const open = openPath === pathname
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && setOpenPath(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <header className={cn('fixed inset-x-0 top-0 z-50 border-b transition-colors duration-300', scrolled || open ? 'border-line bg-ink/95' : 'border-transparent bg-gradient-to-b from-ink/90 via-ink/60 to-transparent')}>
      <nav aria-label="Main" className="relative px-3 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-3">
          <Logo className="h-11 sm:h-12" />
          <ul className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((link) => (
              <li key={link.to}>
                <NavLink to={link.to} end className={linkClass}>{link.label}</NavLink>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <DemoBadge />
            <button
              type="button"
              className="cursor-pointer rounded-md border border-brand/40 bg-ink/60 p-1.5 transition hover:border-brand"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              aria-controls="site-menu"
              onClick={() => setOpenPath(open ? null : pathname)}
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
        {open && (
          <ul id="site-menu" className="absolute right-3 top-full flex w-56 flex-col rounded-md border border-line bg-ink/95 p-1.5 sm:right-6">
            {[...NAV_LINKS, { label: 'Start Demo', to: '/demo' }].map((link) => (
              <li key={link.to}>
                <Link to={link.to} aria-current={link.to === pathname ? 'page' : undefined} onClick={() => setOpenPath(null)}
                  className="block rounded px-3 py-2.5 text-sm font-semibold text-white/75 transition hover:bg-brand/15 hover:text-white aria-[current]:text-brand-hover">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </nav>
    </header>
  )
}
