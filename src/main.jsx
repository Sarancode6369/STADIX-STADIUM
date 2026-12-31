import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/archivo/wdth.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import '@fontsource/barlow-condensed/800.css'
import './styles/index.css'
import App from './App.jsx'

// Saves the site's files on this device, for quicker return visits and for use without a connection.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((error) => console.warn(error)))
  // Files fetched before the worker took charge are handed to it, so one visit is enough for offline use.
  const keep = () => navigator.serviceWorker.ready.then((worker) => worker.active.postMessage({ type: 'keep', urls: performance.getEntriesByType('resource').map((entry) => entry.name) }))
  window.addEventListener('load', () => setTimeout(keep, 20000))
  window.addEventListener('pagehide', keep)
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
