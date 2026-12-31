# STADIX Stadium: test and code audit report

**Date:** 30 December 2026. **Phase:** testing only. No application source was changed.

## 1. Overall health

**Not ready to release. There is 1 critical, 6 major and 9 minor bugs.**

The main journey (choose a match, pick seats, confirm, get a ticket) works on desktop and phone, lint is clean and the production build succeeds. The critical bug blanks the 3D stadium when a desktop browser window is resized across 768 px. It was introduced today with the fan zone vehicles.

| Area | State |
|---|---|
| Booking and confirmation | Good, except the PDF with 5 or more rows |
| 3D stadium and camera | Good at a fixed window size; fails on resize |
| Responsive layout | No horizontal overflow; overlaps on two sizes |
| Accessibility | Needs work (motion, focus, one toggle) |
| Error handling | Weak without WebGL or when a model fails to load |
| Performance | Heavy download and scene; real frame rate not measured |
| Admin Dashboard | **Does not exist in the project** |

## 2. Project overview

A front-end-only demo ticket site: React 19, Vite 8, Tailwind 4, React Router 7, three 0.182 with react-three-fiber. No backend, login or payment.

| Path | Contents |
|---|---|
| `src/pages`, `src/components` | 6 pages and shared and booking UI |
| `src/three` | Stadium, lights, camera, `crowd/`, `exterior/`, `fanzone/` |
| `src/match` | Simulated football match |
| `src/data`, `src/utils` | Fixtures, stands, booking, PDF ticket |
| `public/crowd` (9.5 MB), `public/match` (1.9 MB) | Models, textures, animation data |

Routes: `/`, `/seats`, `/matches`, `/about`, `/demo`, `/booking-confirmed`, a not-found page, and `/stadium` (redirects to `/`).

### Admin Dashboard
There is no admin page, route or component. `/admin` shows the not-found page. A search of `src` and the Markdown files for "admin" and "dashboard" found nothing. It could not be tested. Earlier requests asked for it to be preserved, so please say if you expected one from another copy of the project.

## 3. How this was tested

- Chromium driven by Playwright with software rendering (no graphics card).
- Dev server for most checks; production build for load, resize and memory checks.
- A second reviewer read the code independently. Only findings reproduced in a browser are listed as bugs.
- The project has no automated test script (`package.json` has `dev`, `build`, `preview`, `lint`). The 179 browser checks in section 5 are external scripts written during development, run today on the same source.
- Not tested: real GPU, real phones or tablets, Safari, Firefox, screen readers, colour contrast.

## 4. Build and static checks

| Check | Result |
|---|---|
| `eslint .` | PASS, no errors or warnings |
| `vite build` (output sent to a temporary folder) | PASS |
| Build warning | `StadiumScene` chunk is 1,430 kB (437 kB gzip), over the 500 kB advisory |
| `npm audit` | 1 moderate: `minimatch`, which is a development tool dependency |
| `npm outdated` | Minor updates available; `three` is pinned on purpose |

## 5. Existing browser checks: 179 of 179 passed

| Suite | Coverage | Result |
|---|---|---|
| General, desktop and phone | 6 camera views, day/night, fixture switch, stand and section panel | 32/32 |
| Booking, desktop | Selection, confirmation, reference, PDF, full-screen ticket, refresh, rebook | 33/33 |
| Booking, phone | Same | 33/33 |
| Seat view, desktop | First-person camera for chosen seats, back and reset | 54/54 |
| Seat view, phone | Same | 27/27 |

These did not catch the critical bug because none of them resizes the window while the stadium is open.

## 6. Audit test cases

| ID | Test case | Result |
|---|---|---|
| T01 | 6 non-3D routes at 320, 390, 768, 1024, 1440 px: no overflow, one `h1`, no console errors | PASS |
| T02 | Images have `alt`; buttons and links have names | PASS |
| T03 | All internal links on the non-3D pages reach a real page | PASS |
| T04 | Unknown route shows the not-found page | PASS |
| T05 | Mobile menu opens and closes with Escape | PASS |
| T06 | Menu stays closed after navigating away and pressing Back | FAIL (BUG-13) |
| T07 | First 12 Tab stops are logical and show focus | PASS |
| T08 | Stadium loads with no console errors | PASS |
| T09 | Drag rotates, wheel zooms, Reset camera restores | PASS |
| T10 | All 6 camera views respond | PASS |
| T11 | Clicking a 3D block opens its panel | PASS |
| T12 | Seat limit holds at 6 | PASS |
| T13 | Booked seats cannot be selected | PASS |
| T14 | Deselecting a seat updates the count | PASS |
| T15 | Changing match on `/` keeps the open section | FAIL (BUG-08) |
| T16 | Chosen match survives navigation and refresh | FAIL (BUG-09) |
| T17 | Keyboard focus follows the booking steps | FAIL (BUG-10) |
| T18 | Day/Night button announces the right state | FAIL (BUG-11) |
| T19 | Escape closes only the menu | FAIL (BUG-12) |
| T20 | PDF fits the page with 2 and 4 seat rows | PASS |
| T21 | PDF fits the page with 5 and 6 seat rows | FAIL (BUG-02) |
| T22 | Past fixtures cannot be booked | FAIL (BUG-05) |
| T23 | Damaged saved counter is tolerated | PASS |
| T24 | Edited counter value is tolerated | FAIL (BUG-16) |
| T25 | `/demo?match=bogus` is handled | PASS |
| T26 | Without WebGL, a first-time visitor can still use the site | FAIL (BUG-03) |
| T27 | A blocked player model leaves the stadium usable | FAIL (BUG-04) |
| T28 | Reduced motion stops continuous animation | FAIL (BUG-06) |
| T29 | Lost and restored WebGL context recovers | PASS (aerial view, visual check) |
| T30 | Resizing across 768 px keeps the 3D view | FAIL (BUG-01) |
| T31 | 3D pages at 768x1024, 1024x768, 844x390, 320x640: no horizontal overflow | PASS |
| T32 | Controls do not overlap at 844x390 | FAIL (BUG-07) |
| T33 | Controls do not overlap at 768x1024 | FAIL (BUG-14) |
| T34 | Memory returns to baseline after leaving the stadium | FAIL (BUG-15) |
| T35 | Production build loads with no failed requests or third-party requests | PASS |
| T36 | Admin Dashboard | NOT TESTABLE |

**Totals: 19 passed, 16 failed, 1 not testable.** BUG-14 to BUG-16 are low impact.

## 7. Critical bug

### BUG-01: 3D stadium goes black when the window crosses 768 px
- **File:** `src/three/fanzone/Vehicles.jsx:98`
- **Steps:** on a computer with a mouse, open `/`, wait for the stadium, then narrow the window below 768 px (for example, snap it to half of a 1366 px screen).
- **Expected:** the layout changes and the stadium keeps rendering.
- **Actual:** the 3D area turns black and stays black after widening again. Console shows `refCleanup is not a function` once, then `Cannot read properties of null (reading 'position')` every frame (from `TunnelWalkers.jsx:100`); over 3,000 errors in about a minute. Reproduced in the production build.
- **Cause:** the ref callback `(node) => node && (refs.current[key] = node)` returns the node. React 19 treats a returned value as a cleanup function. The vehicle count changes from 12 to 6 at this width, so the mesh is rebuilt and the "cleanup" is called. The update aborts and leaves other refs empty.
- **Confirmed:** patching only this line inside the test browser (not on disk) gave 0 errors in both resize directions.
- **Fix:** `ref={(node) => { if (node) refs.current[key] = node }}`. Apply the same braces to `match/Players.jsx:293-294`, `match/TunnelWalkers.jsx:93` and `three/Venue.jsx:68`, which have the same pattern.
- **Who is affected:** mouse-driven devices. Touch devices count as compact at any width, so rotating a phone does not trigger it.

## 8. Major bugs

### BUG-02: PDF ticket overlaps itself and runs off the page
- **File:** `src/utils/ticketPdf.js:124-134`
- **Steps:** book 6 seats in 5 or 6 different rows, then download the ticket.
- **Expected:** a clean single A4 page.
- **Actual:** with 5 rows the total box covers the footer and the "demo credits" note is cut off. With 6 rows the total box runs past the bottom edge.
- **Fix:** put all seats in one wrapped "Seats" row, or add a second page.

### BUG-03: without WebGL, a first visit has no booking controls
- **File:** `src/pages/StadiumPage.jsx:178, 188, 279`
- **Steps:** disable WebGL and open `/` in a new tab session.
- **Expected:** a message plus the match picker and seat selection.
- **Actual:** only the message and a small "Skip" button. The message refers to a panel that is not shown. Pressing Skip recovers.
- **Fix:** end the opening sequence when the 3D error boundary catches an error.

### BUG-04: one failed model download removes the whole stadium
- **Files:** `src/match/Players.jsx:253`, `src/match/TunnelWalkers.jsx:42`; the same risk at `src/three/PlayerTunnel.jsx:45` and `src/three/fanzone/MainEntrance.jsx:50`
- **Steps:** block `match/player-a.glb` and open `/`.
- **Expected:** the stadium without players.
- **Actual:** no 3D view at all, with the message that the browser cannot show it.
- **Fix:** wrap each optional asset group in its own error boundary inside the canvas.

### BUG-05: finished matches stay bookable
- **Files:** `src/data/matches.js:3`, `src/utils/booking.js` (`createBooking`)
- **Steps:** set the date to 1 March 2027, open `/matches`, book a match.
- **Expected:** past matches are hidden or cannot be booked.
- **Actual:** all 6 are offered and a confirmed ticket is issued. **The first fixture is on 9 January 2027, 10 days from today.**
- **Fix:** generate demo dates relative to today, or filter past fixtures.

### BUG-06: reduced-motion setting does not stop the match
- **Files:** `src/three/StadiumScene.jsx` (the `animate` flag is not passed to the match or crowd), `src/match/MatchLayer.jsx:9`
- **Steps:** turn on "reduce motion" and open `/`.
- **Expected:** continuous movement stops, or there is a pause control.
- **Actual:** the match clock and players keep running (00:43 to 01:25 while watching).
- **Fix:** pass the flag to the match, crowd and tunnel walkers, or add a pause button.

### BUG-07: seat view controls pile up on a phone held sideways
- **File:** `src/pages/StadiumPage.jsx:206-232, 284`
- **Steps:** at 844x390, open a section and press "View seats".
- **Expected:** readable controls and a usable seat view.
- **Actual:** the 3D area is about 210 px tall; match picker, legend, camera buttons and score sit on top of each other.
- **Fix:** add a short-screen layout that places the panel at the side and hides the score and camera buttons.

## 9. Minor bugs

| ID | Bug and steps | Expected / actual | File | Fix |
|---|---|---|---|---|
| BUG-08 | On `/`, click a block, then change the match | Stay on the section / returns to overview | `pages/StadiumPage.jsx:67-75` | Reset only on real navigation |
| BUG-09 | Choose another match, click "Seat Selection", refresh | Same match / URL loses `?match`, first match returns | `pages/StadiumPage.jsx:310`, `data/navigation.js` | Keep the query in the URL |
| BUG-10 | By keyboard, choose a section and "View seats" | Focus moves to the new panel / focus drops to the page body | `pages/StadiumPage.jsx:284` | Focus the new heading |
| BUG-11 | Switch to day | Correct state announced / button says "Night", pressed | `pages/StadiumPage.jsx:258` | Fixed label, or no `aria-pressed` |
| BUG-12 | With a section open, open the menu and press Escape | Only the menu closes / the section panel closes too | `pages/StadiumPage.jsx:130`, `components/Navbar.jsx:31` | Ignore Escape while the menu is open |
| BUG-13 | On `/matches`, open the menu, click the logo, press Back | Menu closed / menu is open again | `components/Navbar.jsx:19-20` | Clear `openPath` on every navigation |
| BUG-14 | Open `/` at 768x1024 | Separate controls / score box covers part of the match picker | `pages/StadiumPage.jsx:206` | Change the breakpoint for the score position |
| BUG-15 | Visit the stadium, leave, return, 5 times (production build) | Stable memory / JavaScript heap grows 50 to 57 MB, about 2 MB a visit | Not located | Take heap snapshots to find what is kept |
| BUG-16 | Set the saved counter's `count` to text | A numbered reference / reference ends in `NaN` | `utils/booking.js:13` | Check it is a number |

## 10. Performance

| Measure | Value |
|---|---|
| Data loaded on the stadium page | about 12.6 MB (14.7 MB unpacked), 54 requests, same on phone and desktop |
| Largest files | `people.bin` 6.9 MB, `StadiumScene` JS 1.4 MB, `walk.bin` 0.8 MB |
| Draw calls per frame | about 390 to 790 |
| Triangles per frame | about 1.5 to 2.8 million (highest in Spectator view) |
| Frame rate with software rendering | about 0.4 fps desktop, 1.1 fps phone. **Not representative of real hardware** |
| Third-party requests | none |

**Recommendations**
1. Measure frame rate on a mid-range phone before further visual additions.
2. Send a smaller crowd data file to compact devices and confirm the server compresses `.bin` files.
3. Lower crowd and visitor detail on compact devices.
4. Show download progress on slow connections.

## 11. Suspected, not confirmed

These come from reading the code. They are not counted as bugs.
- Geometry copies may not be freed when the layout changes (`three/crowd/Crowd.jsx`, `match/Players.jsx`). BUG-01 masks this; retest after fixing it.
- Shadows may not be rebuilt after that layout change (`three/StadiumScene.jsx`, `three/Lights.jsx`).

## 12. Recommended fix order

1. BUG-01 (small change, removes the blank screen).
2. BUG-05 (becomes visible to users on 9 January).
3. BUG-02, BUG-03, BUG-04.
4. BUG-06, BUG-07.
5. Minor bugs, then add the resize, PDF and no-WebGL cases to a real test script in the project.

---

**The testing-only phase is complete. Nothing has been fixed. I am waiting for your approval before changing any application code.**
