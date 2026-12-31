import Reveal from '../components/Reveal.jsx'
import SectionHeading from '../components/SectionHeading.jsx'
import { STEPS } from '../data/content.js'

export default function HowItWorks() {
  return (
    <section className="section bg-charcoal">
      <div className="container-page">
        <SectionHeading title="Four steps to match day" />
        <ol className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ title, text }, i) => (
            <li key={title}>
              <Reveal delay={i * 0.08}>
                <div className="flex items-center gap-4">
                  <span className="font-display text-4xl font-black text-brand">{i + 1}</span>
                  <span className="h-px flex-1 bg-gradient-to-r from-brand to-transparent" />
                </div>
                <h3 className="mt-4 text-xl font-bold">{title}</h3>
                <p className="mt-2 text-mist">{text}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
