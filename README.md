# STADIX

Demo-only 3D stadium ticket booking site. No backend, accounts, payments or external APIs.

## Run
Requires Node 20.19+ or 22.12+.

    npm install
    npm run dev       # http://localhost:5173
    npm run build     # production build in dist/
    npm run preview   # serve the build at http://localhost:4173
    npm run lint

## Structure
- `src/components`  shared UI (navigation, footer, layout, cards, buttons)
- `src/sections`    content blocks used by the About page
- `src/intro`       opening logo sequence
- `src/pages`       routed pages
- `src/three`       oval stadium: geometry (ellipse, tiers, sections, seats), bowl, seating, roof, facade, surroundings, camera poses
- `src/components/stadium`  stand panel, seat summary, legend, 2D seat map
- `src/components/booking`  digital ticket, demo QR, full-screen ticket view
- `src/data`        fictional fixtures, stands, seat occupancy and page copy
- `src/hooks`       media query hook
- `src/styles`      Tailwind theme tokens and typography
- `CLAUDE.md`      design system rules (tokens, components, styling) for design-to-code work

## Opening and routes
The stadium is the front page. `/` explores it, `/seats` opens seat selection over the same scene, and old
`/stadium` links redirect. Once per browser session a logo sequence (`src/intro`) plays, then the camera flies
in while the floodlights come up (`CameraRig.jsx`, `rig.js`). Both can be skipped; with reduced motion the
flight is left out.

## Stadium
Oval bowl with 3 tiers (lower, VIP, upper), 16 sections per tier and 21,816 individually addressable seats,
an asymmetric cantilever roof, six camera views and day/night modes. All geometry is generated in code.
The spectators are decorative and do not reflect which seats are booked.

## Spectators
`src/three/crowd/` seats about 21,400 people (about 20,700 on phones). There are 24 characters, four of them
children, in team shirts and everyday clothes, and the same face is not used within seven places of the last.

- Close to the camera: animated 3D models of about 5,200 triangles, then about 1,100.
- Farther away: flat pictures of the same models, made in the browser while the loading screen is up.
  They have fewer poses and simpler movement than the 3D models.

Ten motion loops cover sitting, looking around, clapping, talking to a neighbour, waving, cheering and
holding a scarf. Fans also hold flags and celebrate goals by their own team. Faces do not change expression.
The baked data is in `public/crowd/`; `tools/crowd-bake.py` is the script that made it (needs Blender's
Python module and a copy of the Microsoft Rocketbox avatars). Credits and licence: `public/match/CREDITS.txt`.

## Venue features
- **Giant screens** (`src/three/Scoreboard.jsx`): two LED screens under the roof show the live demo match,
  with original crests for the fictional clubs (`src/match/crests.js`).
- **Players' tunnel** (`src/three/PlayerTunnel.jsx`, `src/match/TunnelWalkers.jsx`): three pairs of players
  walk out to the touchline, wait and go back. They stay off the field of play.
- **VIP boxes** (`src/three/VipBoxes.jsx`, `src/three/crowd/VipGuests.jsx`): sixteen glass-fronted boxes
  along the west stand, between the last VIP-tier row and the upper tier. Sizes are in `vipPlan.js`.

## Night lighting
- **Roof ring** (`src/three/NightFx.jsx`): white LED lines on the inner and outer rims, carried across the
  open south end, with thin red accent lines.
- **Facade** (`src/three/FacadeLights.jsx`): red vertical strips every third bay, white wall washes and lit
  entrances. Glass and metal mirror a painted night sky (`src/three/nightTextures.js`).
- **Roads and parking** (`src/three/exterior/`): lamp posts are instanced. Their light and shadow on the
  ground are flat textures (`GroundLight.jsx`), not real lights, to keep it fast.

## Entrance and fan zone

`src/three/fanzone/` holds the glass main entrance and the two fan plazas beside the roundabout. `plan.js` has
the dimensions and walking routes; `MainEntrance.jsx`, `FanZone.jsx`, `Screens.jsx`, `Vehicles.jsx` and
`Visitors.jsx` draw the parts. Visitors reuse the crowd's Rocketbox people, with walk, idle and talk motion
baked into `public/crowd/walk.json` and `walk.bin` by `tools/visitor-bake.py` (needs Blender's `bpy` and the
Rocketbox source files).

## Grounds
`src/three/exterior/` holds the roads, roundabout, parking, walks and planting. The layout is in `plan.js`,
in the same oval coordinates as the stadium.

## Graphics quality
The stadium picks Ultra, High or Performance for the device, and in Auto lowers its own settings if the frame
rate stays low. The Graphics button under the stadium overrides this. See `STADIX_ADAPTIVE_PERFORMANCE_REPORT.md`.

- `src/quality/`: device and network checks, the three profiles, the frame-rate controller and asset retries.
- `public/sw.js`: caches the site so it reopens offline (production builds over HTTPS or localhost only).
  Change the cache name in it to discard old caches.
- `python3 tools/optimize-assets.py` (needs Pillow): rebuilds the packed and lite crowd files. Run it again
  after re-baking crowd data.
- `npm test`: tests for the quality logic.

## Stadium controls
Drag to rotate, scroll or pinch to zoom, right-drag or two fingers to pan. Escape goes back a level.
Seat occupancy is generated from the fixture and section, so it is the same on every visit. Limit: 6 seats.

## Seat view and lighting
Clicking an available seat in 3D selects it and flies the camera to seated eye level, facing the centre spot.
Drag or use the arrow keys to look around; "Back to stadium" keeps your selection. The 2D map only selects.
Night lighting lives in `src/three/Lights.jsx`, `NightFx.jsx` and `rig.js`; the camera in `CameraRig.jsx` and `seatView.js`.

## Demo booking
Confirming opens `/booking-confirmed` with a digital ticket, a summary and a PDF download (jsPDF, loaded on demand).
The booking lives only in browser history state. References are `STX-DEMO-YYYYMMDD-NNN`, counted per browser per day.
The QR graphic is random decoration and encodes nothing.

## Notes
- Tailwind CSS v4 is configured in `src/styles/index.css` through `@theme`; there is no `tailwind.config.js`.
- Routing uses BrowserRouter, so a static host must serve `index.html` for unknown paths.

## Live match

A continuous 11 v 11 match plays on the pitch, independently of the camera.

- `src/match/sim.js`: the simulation (formations, passing, shooting, tackling, keeping, headers,
  restarts, goals, clock) with its own ball physics. Pure JavaScript, no renderer needed.
- `src/match/Players.jsx`: skinned human models, captured animation clips blended with
  `AnimationMixer`, plus posed slide tackles, dives and headers.
- `src/match/kits.js`: paints each player's kit, number and skin tone.
- The match clock runs 12x real time (a half lasts just under four minutes).
- Simplifications: no offside, fouls or cards; throw-ins are taken as kick-ins; no substitutions.

Model and animation credits are in `public/match/CREDITS.txt`. Keep that file and
`public/match/ROCKETBOX-LICENSE.txt` with any copy of the project.
