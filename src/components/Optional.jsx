import { Component, Fragment, Suspense } from 'react'
import { qualityStore } from '../quality/store.js'

const TRIES = 3

/**
 * For parts of the 3D scene that need a download. A failed one is tried again, then left out, so one
 * missing file never takes the stadium down with it. `clear` empties the loader's cached failure.
 */
export default class Optional extends Component {
  state = { failed: false, attempt: 1, retry: qualityStore.get().retry }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.warn(error)
    this.props.clear?.()
    if (this.state.attempt < TRIES) {
      this.timer = setTimeout(() => this.setState((s) => ({ failed: false, attempt: s.attempt + 1 })), 1000 * 2 ** (this.state.attempt - 1))
    } else qualityStore.fail(this.props.name)
  }

  componentDidMount() {
    this.unsubscribe = qualityStore.subscribe(() => {
      const { retry } = qualityStore.get()
      if (retry !== this.state.retry) this.setState({ retry, failed: false, attempt: 1 })
    })
  }

  componentWillUnmount() {
    clearTimeout(this.timer)
    this.unsubscribe?.()
  }

  render() {
    if (this.state.failed) return null
    return (
      <Suspense fallback={null}>
        <Fragment key={`${this.state.retry}-${this.state.attempt}`}>{this.props.children}</Fragment>
      </Suspense>
    )
  }
}
