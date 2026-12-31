import MatchCard from '../components/MatchCard.jsx'
import Reveal from '../components/Reveal.jsx'
import SectionHeading from '../components/SectionHeading.jsx'
import { MATCHES } from '../data/matches.js'

export default function MatchesPage() {
  return (
    <section className="container-page pb-24 pt-36">
      <SectionHeading as="h1" title="Matches" text="Every club and fixture here is made up. Choose one to start the demo." />
      <div className="mt-10 border-t border-line">
        {MATCHES.map((match, i) => (
          <Reveal key={match.id} delay={i * 0.04}>
            <MatchCard match={match} />
          </Reveal>
        ))}
      </div>
    </section>
  )
}
