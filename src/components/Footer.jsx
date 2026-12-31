import { Link } from 'react-router-dom'
import { NAV_LINKS } from '../data/navigation.js'
import Logo from './Logo.jsx'

export default function Footer() {
  return (
    <footer className="bg-charcoal">
      <div className="ring-line opacity-70" />
      <div className="container-page flex flex-col gap-8 py-12 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
          <Logo className="h-16" />
          <p className="max-w-xs text-sm leading-relaxed text-mist">
            A demo of 3D stadium ticket booking. No real tickets, accounts or payments.
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-7 gap-y-3">
            {[...NAV_LINKS, { label: 'Start Demo', to: '/demo' }].map((link) => (
              <li key={link.to}>
                <Link to={link.to} className="text-sm font-semibold text-white/70 transition-colors hover:text-brand-soft">{link.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <p className="container-page border-t border-line py-5 text-xs text-mist">
        © {new Date().getFullYear()} STADIX. Demo project; all teams and fixtures are fictional.
      </p>
    </footer>
  )
}
