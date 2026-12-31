import Button from '../components/Button.jsx'

export default function NotFoundPage() {
  return (
    <section className="container-page py-44 text-center">
      <p className="eyebrow">Error 404</p>
      <h1 className="heading-display mt-4">Off the pitch</h1>
      <p className="lede mt-4">That page does not exist.</p>
      <Button to="/" className="mt-8">Back to stadium</Button>
    </section>
  )
}
