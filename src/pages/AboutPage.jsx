import Button from '../components/Button.jsx'
import SectionHeading from '../components/SectionHeading.jsx'
import HowItWorks from '../sections/HowItWorks.jsx'
import WhyStadix from '../sections/WhyStadix.jsx'

export default function AboutPage() {
  return (
    <>
      <section className="container-page pt-32">
        <SectionHeading as="h1" title="About STADIX" text="STADIX is a concept for booking stadium seats by exploring the venue in 3D. This is a front-end demonstration only: there are no accounts, payments, backend or real tickets." />
        <Button to="/demo" className="mt-8">Start Demo</Button>
      </section>
      <WhyStadix />
      <HowItWorks />
    </>
  )
}
