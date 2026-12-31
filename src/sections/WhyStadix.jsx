import Reveal from '../components/Reveal.jsx'
import SectionHeading from '../components/SectionHeading.jsx'
import { REASONS } from '../data/content.js'

export default function WhyStadix() {
  return (
    <section className="section">
      <div className="container-page grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <SectionHeading title="Sports tech that puts you inside" />
        <ul className="border-t border-line">
          {REASONS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="border-b border-line">
              <Reveal className="flex gap-5 py-6">
                <Icon className="mt-0.5 size-7 shrink-0 text-brand" strokeWidth={1.75} />
                <div>
                  <h3 className="text-xl font-bold">{title}</h3>
                  <p className="mt-1.5 text-mist">{text}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
