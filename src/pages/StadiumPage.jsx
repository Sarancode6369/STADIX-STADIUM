import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { Armchair, ArrowLeft, Box, Grid3x3, Moon, RotateCcw, Sun, X } from 'lucide-react'
import ErrorBoundary from '../components/ErrorBoundary.jsx'
import BookingSteps from '../components/stadium/BookingSteps.jsx'
import LoadingScreen from '../components/stadium/LoadingScreen.jsx'
import FixturePicker from '../components/stadium/FixturePicker.jsx'
import SeatLegend from '../components/stadium/SeatLegend.jsx'
import SeatMap2D from '../components/stadium/SeatMap2D.jsx'
import SeatSummary from '../components/stadium/SeatSummary.jsx'
import StandPanel from '../components/stadium/StandPanel.jsx'
import { MATCHES, getMatch } from '../data/matches.js'
import { blockPrice, countAvailable, generateSeats } from '../data/seats.js'
import { MAX_SEATS, getStand } from '../data/stands.js'
import { useMediaQuery } from '../hooks/useMediaQuery.js'
import { BLOCKS, TIERS, getBlock } from '../three/geometry.js'
import { VIEWS } from '../three/layout.js'
import { createBooking } from '../utils/booking.js'
import { cn } from '../utils/cn.js'
import { formatCredits } from '../utils/format.js'
import ScoreHud from '../match/ScoreHud.jsx'
import CinematicIntro from '../intro/CinematicIntro.jsx'
import { introSeen, markIntroSeen } from '../intro/session.js'
import LoadStatus from '../components/stadium/LoadStatus.jsx'
import QualityMenu from '../components/stadium/QualityMenu.jsx'
import { retrying } from '../quality/assets.js'
import { qualityStore } from '../quality/store.js'
import { useQualityState } from '../quality/useQuality.js'

// Three.js is large, so it loads separately while the page shell is already usable.
const StadiumScene = lazy(() => retrying(() => import('../three/StadiumScene.jsx')))

const toolButton = 'pointer-events-auto inline-flex cursor-pointer items-center gap-2 rounded-md border border-brand/35 bg-ink/80 px-3 py-2 text-xs font-bold text-white transition duration-200 hover:border-brand hover:shadow-[0_0_18px_-4px_rgba(229,9,20,0.9)] active:translate-y-px'
const EMPTY = new Set()

function Experience({ match, onFixture }) {
  const [blockKey, setBlockKey] = useState(null)
  const [mode, setMode] = useState('overview')
  const [view, setView] = useState('aerial')
  const [night, setNight] = useState(true)
  const [hover, setHover] = useState(null)
  const [selections, setSelections] = useState({})
  const [resetSignal, setResetSignal] = useState(0)
  // The seat being viewed from, remembered with its block because seat ids repeat between blocks.
  const [sitting, setSitting] = useState(null)
  const [flat, setFlat] = useState(false)
  const [ready, setReady] = useState(false)
  // The 3D view could not start at all, or stopped working.
  const [broken, setBroken] = useState(false)
  const [stage, setStage] = useState(null)
  const { signals } = useQualityState()
  const no3d = broken || !signals.webgl
  const [notice, setNotice] = useState('')
  const navigate = useNavigate()
  const viewer = useRef(null)
  const { pathname, key: visit, search } = useLocation()
  const choosing = pathname === '/seats'
  // Logo intro, then the camera flight, then the stadium is yours. Once per browser session.
  const [opening, setOpening] = useState(() => (introSeen() || !qualityStore.get().signals.webgl ? 'done' : 'logo'))
  const finishOpening = useCallback(() => {
    markIntroSeen()
    setOpening('done')
  }, [])

  // A different fixture has its own seats; the scene itself stays mounted.
  const [fixture, setFixture] = useState(match.id)
  if (fixture !== match.id) {
    setFixture(match.id)
    setSelections({})
    setSitting(null)
    setNotice('')
    if (mode === 'seats') setMode('section')
  }

  // Choosing "Stadium" in the navigation returns to the whole ground.
  const [seen, setSeen] = useState(visit)
  if (seen !== visit) {
    setSeen(visit)
    if (pathname === '/' && mode !== 'overview') {
      setMode('overview')
      setBlockKey(null)
      setSitting(null)
      setFlat(false)
    }
  }

  const compact = useMediaQuery('(max-width: 768px), (pointer: coarse)')
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')

  const maps = useMemo(() => Object.fromEntries(BLOCKS.map((b) => [b.key, generateSeats(b.key, match.id)])), [match.id])
  const availability = useMemo(() => Object.fromEntries(BLOCKS.map((b) => [b.key, countAvailable(maps[b.key])])), [maps])

  const block = blockKey ? getBlock(blockKey) : null
  // The summary shows the block as a named area with its own price.
  const area = block && {
    name: `${getStand(block.section.stand).name} · ${block.section.id} ${TIERS[block.tier].name}`,
    price: blockPrice(blockKey),
  }
  const selected = selections[blockKey] ?? EMPTY
  const chosen = block ? maps[blockKey].filter((s) => selected.has(s.id)) : []

  // Only ever a seat that is still selected in the block on screen.
  const seat = (mode === 'seats' && !flat && sitting?.block === blockKey && chosen.find((s) => s.id === sitting.id)) || null
  const standUp = () => setSitting(null)

  // Without 3D there is nothing to fly over: go straight to the page, where the 2D seat map works.
  const give3dUp = useCallback(() => {
    setBroken(true)
    finishOpening()
  }, [finishOpening])
  const go = useCallback((nextMode, nextBlock) => {
    setMode(nextMode)
    setBlockKey(nextBlock)
    setHover(null)
    setSitting(null)
    setNotice('')
    setFlat(false)
    document.body.style.cursor = ''
  }, [])

  const selectBlock = useCallback((key) => go('section', key), [go])

  const showView = (id) => {
    go('overview', null)
    setView(id)
    setResetSignal((n) => n + 1)
  }

  const onHover = useCallback((key, event) => {
    if (!key) {
      setHover(null)
      document.body.style.cursor = ''
      return
    }
    const box = viewer.current.getBoundingClientRect()
    setHover(event ? { key, x: Math.min(event.clientX - box.left + 16, box.width - 200), y: Math.max(event.clientY - box.top - 90, 8) } : { key })
    if (event) document.body.style.cursor = 'pointer'
  }, [])

  useEffect(() => () => { document.body.style.cursor = '' }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || mode === 'overview') return
      if (seat) setSitting(null)
      else if (mode === 'seats') go('section', blockKey)
      else go('overview', null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, blockKey, seat, go])

  const setSelected = (next) => setSelections((all) => ({ ...all, [blockKey]: next }))

  const toggle = (seat) => {
    if (seat.status !== 'available') {
      setNotice(`Row ${seat.row} seat ${seat.number} is ${seat.status}.`)
      return
    }
    const next = new Set(selected)
    if (next.has(seat.id)) next.delete(seat.id)
    else if (next.size >= MAX_SEATS) {
      setNotice(`The demo allows up to ${MAX_SEATS} seats.`)
      return
    } else next.add(seat.id)
    setNotice('')
    setSelected(next)
  }

  // Picking a seat in 3D selects it and takes you there. The 2D map and the summary only select.
  const pick = (target) => {
    const adding = target.status === 'available' && !selected.has(target.id) && selected.size < MAX_SEATS
    toggle(target)
    if (!adding) return
    setSitting({ block: blockKey, id: target.id })
    setHover(null)
    document.body.style.cursor = ''
  }

  // Leaving the page discards the selection, so the next demo starts clean.
  const confirm = () => {
    try {
      const booking = createBooking({ match, blockKey, seats: chosen, price: area.price })
      navigate('/booking-confirmed', { state: { booking } })
    } catch (error) {
      setNotice(error.message)
    }
  }

  const tip = hover?.x !== undefined ? getBlock(hover.key) : null
  const panel = choosing || mode !== 'overview'
  const live = opening === 'done' || no3d
  const map2d = flat || no3d
  const closePanel = () => {
    go('overview', null)
    navigate({ pathname: '/', search })
  }

  return (
    <div className="fixed inset-0 flex flex-col bg-ink lg:flex-row">
      <div ref={viewer} data-testid="viewer" className="relative min-h-0 flex-1 overflow-hidden">
        <div className="absolute inset-0 touch-none" onContextMenu={(e) => e.preventDefault()} onPointerLeave={() => onHover(null)}>
          {!signals.webgl ? <p className="grid h-full place-items-center p-8 text-center text-mist">The 3D view is unavailable in this browser. You can still choose a section from the panel and use the 2D seat map.</p> : (
            <ErrorBoundary onError={give3dUp} fallback={<p className="grid h-full place-items-center p-8 text-center text-mist">The 3D view is unavailable in this browser. You can still choose a section from the panel and use the 2D seat map.</p>}>
              <Suspense fallback={<LoadingScreen progress={0.2} />}>
                <StadiumScene
                  match={match} mode={mode} view={view} night={night} blockKey={blockKey} hoveredKey={hover?.key}
                  seats={block ? maps[blockKey] : null} price={area?.price} selected={selected} seat={seat}
                  resetSignal={resetSignal} compact={compact} animate={!reduced}
                  reveal={reduced || opening === 'done' ? null : opening === 'logo' || !ready ? 'wait' : 'play'} onRevealed={finishOpening}
                  onHover={onHover} onSelect={selectBlock} onToggle={pick} onReady={() => setReady(true)} onStage={setStage}
                />
                <AnimatePresence>{!ready && <LoadingScreen progress={0.65} />}</AnimatePresence>
              </Suspense>
            </ErrorBoundary>
          )}
        </div>

        {live && (
          <>
            {mode === 'seats' && map2d && <SeatMap2D seats={maps[blockKey]} selected={selected} onToggle={toggle} />}

            {/* Below the fixture picker until there is room beside it (or the picker is hidden). */}
            {ready && !map2d && <ScoreHud match={match} className={seat ? 'top-[8.75rem] max-sm:hidden sm:top-[4.5rem]' : panel ? 'top-36 max-sm:hidden' : 'top-[8.75rem] lg:top-[4.5rem]'} />}

            <div className="pointer-events-none absolute inset-x-3 top-[4.5rem] z-40 flex flex-wrap items-start justify-between gap-2">
              <div className={cn('flex w-full flex-col items-start gap-2 sm:w-72', mode === 'seats' && 'max-sm:hidden')}>
                {(no3d ? mode !== 'seats' : !flat && !seat) && <FixturePicker match={match} onChange={onFixture} />}
              </div>
              <div className="ml-auto flex flex-wrap justify-end gap-2 max-sm:absolute max-sm:right-0 max-sm:top-0">
                {mode === 'seats' && !seat && !no3d && (
                  <button type="button" className={toolButton} onClick={() => setFlat(!flat)}>
                    {flat ? <><Box className="size-4" /><span className="max-sm:sr-only">3D view</span></> : <><Grid3x3 className="size-4" /><span className="max-sm:sr-only">2D map</span></>}
                  </button>
                )}
                {!panel && <button type="button" className={cn(toolButton, 'border-brand !bg-brand hover:!bg-brand-hover max-sm:hidden')} onClick={() => navigate({ pathname: '/seats', search })}><Armchair className="size-4" />Choose seats</button>}
              </div>
              {(mode === 'section' || (mode === 'seats' && !seat)) && (
                <button type="button" className={cn(toolButton, mode === 'seats' ? 'max-sm:absolute max-sm:left-0 max-sm:top-0' : 'max-sm:absolute max-sm:left-0 max-sm:top-[4.5rem]')} onClick={() => (mode === 'section' ? go('overview', null) : go('section', blockKey))}>
                  <ArrowLeft className="size-4" /><span className="max-sm:sr-only">{mode === 'section' ? 'Full stadium' : 'Back to section'}</span>
                </button>
              )}
            </div>

            {/* The floating dock: views, day and night, reset, graphics. */}
            <div className="pointer-events-none absolute inset-x-3 bottom-3 z-30 flex flex-col items-center gap-2">
              {!map2d && <LoadStatus stage={stage} />}
              {seat && (
                <section aria-labelledby="seat-panel-title" data-testid="seat-panel" className="pointer-events-auto w-full max-w-72 self-center rounded-md border border-line border-t-2 border-t-brand bg-ink/90 p-3 shadow-[0_0_34px_-12px_rgba(229,9,20,0.9)] sm:self-start sm:p-4">
                  <h2 id="seat-panel-title" className="text-base font-bold leading-none sm:text-xl">Your selected seat</h2>
                  <dl className="mt-2 grid grid-cols-4 gap-x-2 gap-y-2 text-xs sm:mt-3 sm:grid-cols-2 sm:gap-x-4 sm:text-sm">
                    {[['Stand', getStand(block.section.stand).name], ['Row', seat.row], ['Seat', seat.number], ['Ticket price', formatCredits(area.price)]].map(([label, value]) => (
                      <div key={label}><dt className="text-[11px] text-mist">{label === 'Ticket price' ? <><span className="max-sm:hidden">Ticket </span>price</> : label}</dt><dd className="font-semibold">{value}</dd></div>
                    ))}
                  </dl>
                  <button type="button" className={cn(toolButton, 'mt-2 w-full justify-center sm:mt-3')} onClick={standUp}>
                    <ArrowLeft className="size-4" />Back to stadium
                  </button>
                  <p className="mt-2 text-center text-[11px] text-mist max-sm:hidden">Drag to look around</p>
                </section>
              )}
              {!seat && mode === 'seats' && <div className="rounded-md border border-line bg-ink/85 px-4 py-2"><SeatLegend /></div>}
              {!seat && mode === 'overview' && !panel && (
                <p className="fade-later rounded-md bg-ink/70 px-3 py-1 text-center text-[11px] text-mist">{compact ? 'Drag to rotate · pinch to zoom · two fingers to pan' : 'Drag to rotate · scroll to zoom · right-drag to pan'}</p>
              )}
              {!map2d && (
                <div className="pointer-events-auto flex w-full max-w-max flex-wrap items-stretch justify-center gap-1 rounded-lg border border-brand/35 bg-ink/80 p-1">
                    <div className={cn('flex max-w-full gap-1 overflow-x-auto max-sm:w-full', (seat || mode === 'seats') && 'max-sm:hidden')} role="group" aria-label="Camera views">
                      {VIEWS.map((v) => (
                        <button key={v.id} type="button" aria-pressed={mode === 'overview' && view === v.id} onClick={() => showView(v.id)}
                          className={cn('shrink-0 cursor-pointer whitespace-nowrap rounded-md border px-3 py-2 text-xs font-bold transition duration-200', mode === 'overview' && view === v.id ? 'border-brand bg-brand text-white shadow-[0_0_16px_-4px_rgba(229,9,20,0.95)]' : 'border-transparent text-white/80 hover:border-brand/60 hover:bg-brand/15 hover:text-white')}>
                          {v.label}
                        </button>
                      ))}
                    </div>
                  <span className="mx-1 w-px self-stretch bg-line max-sm:hidden" />
                  <button type="button" className={cn(toolButton, 'border-transparent bg-transparent')} aria-pressed={!night} onClick={() => setNight(!night)}>
                    {night ? <><Sun className="size-4" /><span className={cn(panel && 'max-sm:sr-only')}>Day</span></> : <><Moon className="size-4" /><span className={cn(panel && 'max-sm:sr-only')}>Night</span></>}
                  </button>
                  {!seat && <button type="button" className={cn(toolButton, 'border-transparent bg-transparent')} onClick={() => setResetSignal((n) => n + 1)}><RotateCcw className="size-4" /><span className={cn(panel && 'max-sm:sr-only')}>Reset camera</span></button>}
                  <QualityMenu compactLabel={panel} className={cn(toolButton, 'border-transparent bg-transparent')} />
                  {!panel && <button type="button" className={cn(toolButton, 'border-brand !bg-brand sm:hidden')} onClick={() => navigate({ pathname: '/seats', search })}><Armchair className="size-4" />Choose seats</button>}
                </div>
              )}
            </div>

            {tip && (
              <div className="pointer-events-none absolute z-30 w-48 rounded-md border border-line border-t-brand bg-ink/95 p-3 text-sm" data-testid="stand-tooltip" style={{ left: hover.x, top: hover.y }}>
                <strong className="font-display text-lg uppercase">Section {tip.section.id}</strong>
                <span className="block text-mist">{getStand(tip.section.stand).name} · {TIERS[tip.tier].name}</span>
                <span className="block text-mist">{availability[tip.key]} seats available</span>
                <span className="block text-brand-soft">{formatCredits(blockPrice(tip.key))} per seat</span>
              </div>
            )}
          </>
        )}

        {opening === 'reveal' && !reduced && (
          <button type="button" className={cn(toolButton, 'absolute bottom-6 right-4 z-40')} onClick={finishOpening}>Skip</button>
        )}
      </div>

      {live && panel && (
        <aside key={mode === 'seats' ? 'seats' : 'choose'} aria-label="Booking panel" className={cn('shrink-0 overflow-y-auto border-brand/30 bg-ink px-3 pb-4 max-lg:border-t lg:w-[23rem] lg:border-l lg:pt-20', seat ? 'max-lg:max-h-[34dvh] max-lg:pt-3' : 'max-lg:max-h-[46dvh] max-lg:pt-3')}>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1"><BookingSteps current={mode !== 'seats' ? 0 : chosen.length ? 2 : 1} /></div>
            <button type="button" aria-label="Close seat selection" className="cursor-pointer rounded-md border border-line p-1.5 text-mist transition hover:border-brand hover:text-white" onClick={closePanel}><X className="size-4" /></button>
          </div>
          {mode === 'seats' ? (
            <SeatSummary stand={area} chosen={chosen} notice={notice} onRemove={toggle} onClear={() => { setSelected(new Set()); setNotice('') }} onConfirm={confirm} />
          ) : (
            <StandPanel blockKey={mode === 'section' ? blockKey : null} availability={availability} onSelect={selectBlock} onHover={onHover} onViewSeats={() => go('seats', blockKey)} onBack={() => go('overview', null)} />
          )}
        </aside>
      )}

      <AnimatePresence>
        {opening === 'logo' && (
          <CinematicIntro ready={ready} reduced={reduced} onDone={reduced ? finishOpening : () => setOpening('reveal')} onSkip={finishOpening} />
        )}
      </AnimatePresence>
    </div>
  )
}

export default function StadiumPage() {
  const [params, setParams] = useSearchParams()
  // Remember the fixture while moving between the stadium and seat selection.
  const requested = getMatch(params.get('match'))
  const [match, setMatch] = useState(requested ?? MATCHES[0])
  if (requested && requested !== match) setMatch(requested)

  return <Experience match={match} onFixture={(id) => { setMatch(getMatch(id)); setParams({ match: id }, { replace: true }) }} />
}
