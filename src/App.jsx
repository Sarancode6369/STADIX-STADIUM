import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import Layout from './components/Layout.jsx'
import MatchesPage from './pages/MatchesPage.jsx'
import ConfirmationPage from './pages/ConfirmationPage.jsx'
import AboutPage from './pages/AboutPage.jsx'
import DemoPage from './pages/DemoPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import StadiumPage from './pages/StadiumPage.jsx'

// Older links keep working.
function OldStadiumLink() {
  const { search } = useLocation()
  return <Navigate to={{ pathname: '/', search }} replace />
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Routes>
        <Route path="booking-confirmed" element={<ConfirmationPage />} />
        <Route element={<Layout />}>
          <Route element={<StadiumPage />}>
            <Route index element={null} />
            <Route path="seats" element={null} />
          </Route>
          <Route path="stadium" element={<OldStadiumLink />} />
          <Route path="matches" element={<MatchesPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="demo" element={<DemoPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </MotionConfig>
  )
}
