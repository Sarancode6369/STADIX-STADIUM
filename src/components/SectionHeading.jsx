import Reveal from './Reveal.jsx'

export default function SectionHeading({ title, text, as: Title = 'h2' }) {
  return (
    <Reveal className="max-w-2xl">
      <Title className="heading-section">{title}</Title>
      {text && <p className="lede mt-4">{text}</p>}
    </Reveal>
  )
}
