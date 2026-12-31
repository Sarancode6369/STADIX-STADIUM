# STADIX Stadium: adaptive 3D quality report

31 December 2026

**Read this first.** Every timing and frame rate here was measured in headless Chromium with **software
rendering (no GPU)**. Network speeds and the slow CPU were **simulated**. No real phone, laptop, graphics
card, Safari or Firefox was tested. Use the numbers to compare before with after, not to predict real speed.

## Summary
| | Before | After (Performance, auto-selected here) |
|---|---|---|
| Time to first usable stadium | 43–123 s | 14–23 s |
| Time until everything loaded | 46–130 s | 39–53 s |
| Downloaded before first view | 13.0 MB | 4.5 MB |
| Downloaded in total | 13.0 MB | 7.6 MB |
| Frame rate (software) | 0.33–0.70 fps | 0.81–1.17 fps |
| JavaScript heap | 48–50 MB | 49–50 MB |

Part of this gain comes from lower quality: this test machine is auto-assigned Performance. High and Ultra
download 9.2 MB of crowd and match assets, against 5.9 MB in Performance.

## Files modified
**New**
- `src/quality/`: `profiles.js`, `detect.js`, `network.js`, `controller.js`, `assets.js`, `store.js`,
  `useQuality.js`, `useAsset.js`, `Monitor.jsx`
- `src/components/Optional.jsx`, `src/components/stadium/QualityMenu.jsx`, `LoadStatus.jsx`
- `public/sw.js`, `tools/optimize-assets.py`, `tests/quality.test.js`
- `public/crowd/`: `people.pack`, `people-lite.json`, `people-lite.pack`, `walk.pack`, `t0`–`t23.lite.webp`

**Changed**
- App shell: `package.json`, `eslint.config.js`, `src/main.jsx`, `ErrorBoundary.jsx`, `LoadingScreen.jsx`,
  `pages/StadiumPage.jsx`
- 3D: `three/StadiumScene.jsx`, `Lights.jsx`, `NightFx.jsx`, `Pitch.jsx`, `textures.js`, `Seating.jsx`,
  `VipBoxes.jsx`, `PlayerTunnel.jsx`, `Venue.jsx`, `crowd/Crowd.jsx`, `crowd/models.js`,
  `crowd/VipGuests.jsx`, `fanzone/index.jsx`, `MainEntrance.jsx`, `Vehicles.jsx`, `Visitors.jsx`
- Match: `match/MatchLayer.jsx`, `Players.jsx`, `TunnelWalkers.jsx`
- Docs: `README.md`, `CLAUDE.md`

## Quality selection logic
**Performance** is chosen straight away if there is no WebGL, rendering is in software, the largest texture
is under 4096, or reported memory is 2 GB or less.

Otherwise the device is scored:

| Signal | Adds | Subtracts |
|---|---|---|
| Graphics processor | strong: 2 | weak: 2 |
| CPU cores | 8 or more: 1 | 4 or fewer: 1 |
| Memory (where reported) | 8 GB or more: 1 | 4 GB or less: 1 |
| Short CPU speed test | fast: 1 | slow: 1 |
| Very large screen without a strong graphics processor | | 1 |

A score of -2 or lower gives Performance. A score of 3 or more on a desktop gives Ultra. Everything else gives
High. Network type never picks the profile.

| | Ultra | High | Performance |
|---|---|---|---|
| Pixel ratio cap | 3 | 1.5 | 1 |
| Main shadow map | 4096 | 2048 | 1024 |
| Floodlight shadows | on | off | off |
| Kit texture size | 1024 | 768 | 512 |
| Anisotropic filtering | 16 | 8 | 2 |
| Premium effects | on | on | off |
| Spectators drawn in close 3D detail (max) | 320 | 220 | 40 |

**Auto adjustment.** Frame rate is measured in 2-second windows after loading. Three windows under 28 fps step
quality down; eight windows over 52 fps step it back up. Changes are at least 10 seconds apart. There are four
steps, covering resolution, crowd detail, floodlight shadows and effects. A very poor first window drops two
steps. A step that failed twice is not retried. A device that still struggles starts in Performance next visit.

**Manual choice** (Auto, Ultra, High, Performance) is remembered and switches automatic adjustment off.

**Loading order.** Stadium structure, then crowd, then players, visitors and VIP guests, then effects. The
loading screen waits at most 4 seconds for the crowd. Failed files are retried, and a card offers "Try again"
if they still fail. The 2D seat map and booking work without 3D.

**Compression.** Crowd and walk data are gzip-packed (7.1 to 4.5 MB for the full crowd) and there are smaller
textures for slow or weak devices (1.9 MB down to 0.6 MB). GLB models were not recompressed.

## Performance before and after
Usable / fully loaded, in seconds. Production builds. Network and CPU simulated.

| Device and network | Before | After | Frame rate before and after |
|---|---|---|---|
| Desktop, 5G | 81.7 / 88.0 | 16.7 / 44.7 | 0.33, 0.86 |
| Desktop, 4G | 87.3 / 94.6 | 16.7 / 50.9 | 0.33, 0.85 |
| Desktop, slow 4G | 122.9 / 129.9 | 22.6 / 53.3 | 0.33, 0.81 |
| Phone screen, 4G | 42.7 / 45.7 | 14.1 / 39.3 | 0.70, 1.17 |
| Phone screen, 4x slower CPU, slow 4G | 97.3 / 100.7 | 21.7 / 53.1 | 0.65, 1.05 |

The page shell appeared in 0.3–2.3 s. No page errors were recorded.

**Camera smoothness** could not be judged: at about 1 fps, nothing is smooth without a GPU. **Memory** figures
are the JavaScript heap only and do not include graphics memory.

## Network testing results (simulated)
| Condition | Result |
|---|---|
| 5G (150 Mbps, 20 ms), 4G (9 Mbps, 85 ms), slow 4G (1.6 Mbps, 150 ms) | Loaded; see the table above |
| Browser reports 3G | Smaller files used |
| Unstable: some crowd and texture requests reset | Recovered by retrying, no error shown |
| Crowd files blocked | Stadium stayed, error card shown, "Try again" worked |
| Player model blocked | Stadium stayed, "players" reported as not loaded |
| Offline after one complete visit | Home page reloaded fully (53 cached files); seat page worked |
| Connection lost while open | Offline notice shown |

## Device testing results
Device classes were **simulated**: detection was unit tested with made-up hardware readings, and each profile
was forced in the browser (1280×800, pixel ratio 2).

| Profile | Stands in for | Assets | Pixel ratio | Triangles in Spectator view | Errors |
|---|---|---|---|---|---|
| Ultra | powerful desktop | 9.2 MB | 2 | 3.35 million | none |
| High | mid-range laptop | 9.2 MB | 1.5 | 2.91 million | none |
| Performance | low-end phone | 5.9 MB | 1 | 1.67 million | none |

The three looked essentially the same in the Spectator view screenshots. Switching profiles repeatedly caused
no errors, and texture counts stayed level in the production build.

**Functionality:** 179 of 179 existing browser checks passed after the upgrade, plus 11 new unit tests, lint
and the production build. The graphics menu position was corrected afterwards and rechecked on phone screens.
Your list includes an Admin Dashboard; the project has none, so there was nothing to preserve or test.

## Known limitations
- Real-device behaviour is unverified, including which profile a given phone or laptop receives.
- High now caps pixel ratio at 1.5 (previously up to 2) and turns floodlight shadows off.
- There were never real-time reflections; all profiles use painted reflections.
- Switching profiles may cause a brief hitch. Smaller textures stay until the page is reloaded.
- Network information is only available in some browsers. Without it, the connection is assumed normal.
- Offline use needs one complete visit to a production build over HTTPS or localhost.
- From the earlier test report: the resize crash is fixed, and missing loading and error states are addressed.
  Other findings remain open, including phone landscape overlap, PDF overflow and reduced motion. They await
  your approval.

## Remaining optimization recommendations
1. Test on a low-end Android phone, an iPhone and a laptop with integrated graphics, then tune the thresholds.
2. Compress the GLB models with Meshopt and the textures with KTX2.
3. Serve files with Brotli and long cache lifetimes.
4. Reduce the crowd animation data.
5. Split the 3D scene code (438 KB gzipped) into smaller chunks.
