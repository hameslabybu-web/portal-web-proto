# portal // web proto v4

A first-person Portal-style game for the browser: two linked portals that keep your momentum, a portal gun with a placement ghost, carryable cubes, pedestal buttons and floor plates, sliding doors, emancipation grids, low vents, green goo, 14 hand-built test chambers, time medals, achievements, procedural sound and touch controls. Built with Three.js (r128), zero runtime dependencies, single self-contained HTML file.

v4 adds:

- **14 chambers** — three new late-game rooms plus a finale: *Emancipation* (11), *Holding Pattern* (12), *Low Road* (13, crouch vent + fling) and *Aperture Science* (14, cube fling, plate, sliding door and an emancipation grid).
- **New mechanics**: **emancipation grids** (blue light fences that wipe your portals and dissolve a cube you carry through them), **floor plates** (hold with a cube or stand on them yourself), **sliding doors** that open only while their buttons/plates are held, and **crouching** (`C`) to fit through low vents.
- **Challenge mode + medals**: bronze / silver / gold time targets per chamber, saved with your best run (`time · portals · steps · deaths · fling`) and shown on the chamber select screen and the win card. Turn it on in Options to see the targets while you play and earn the *Against the Clock* achievement.
- **10 achievements** with in-game toasts and an achievements screen.
- **Procedural audio** (WebAudio, no samples): portal shots, teleport whoosh, fizzle, cube grab/drop, buttons, doors, footsteps, jump/land, deaths, win jingle, UI clicks, a quiet ambience drone and GLaDOS-style pitch-shifted voice blips. Volume slider + `M` mute.
- **Options screen**: look sensitivity, FOV (65–105°), volume, invert mouse Y, challenge mode, adaptive resolution, portal recursion, reset all progress.
- **Portal recursion**: with *Portal Recursion* on, the portal you are looking through renders inside itself (infinite tunnel); each portal has a ping-pong pair of 480×270 render targets.
- **Mobile / touch controls**: virtual joystick (bottom-left), drag-to-look (rest of the screen), BLUE / ORANGE / JUMP / GRAB / CROUCH / PAUSE buttons, with a touch-first layout and How-to-Play section.
- **Visual upgrade**: first-person portal gun with recoil, muzzle flash, sway and bob; portal gun reticle that turns into a placement ghost when aiming at a valid white panel; animated portal rings (blue and orange) with the live view inside; button/plate/door/grid animations; chamber title cards, subtitles, fade and flash layers; GLaDOS quotes on the menu.
- **Reworked UI**: main menu with Enrichment Progress card (chambers cleared, gold medals, achievements, best total), chamber select grid with medals, Options, How to Play, Achievements, pause view (with hint + controls) and win card.

## Play

- **GitHub Pages:** https://hameslabybu-web.github.io/portal-web-proto/
- **jsDelivr (SVG wrapper):** https://cdn.jsdelivr.net/gh/hameslabybu-web/portal-web-proto@main/index.svg

Progress is saved in `localStorage` under `portalweb_v4` (older `portalweb_v3_progress` data is migrated).

## Controls

| Input | Action |
| --- | --- |
| WASD | move |
| Mouse | look |
| Space | jump |
| C | crouch / stand (needed for low vents) |
| LMB | shoot blue portal |
| RMB | shoot orange portal |
| E | grab / drop cube |
| R | restart chamber |
| H | toggle help panel |
| M | mute sound |
| Enter / click | start chamber / dismiss |
| Esc | pause / release mouse |

**Touch:** left stick moves; drag anywhere else to look; BLUE / ORANGE fire portals; JUMP jumps; GRAB picks up / drops cubes; CROUCH toggles crouch; PAUSE opens the menu / resumes.

Portals only stick to white panels, and only if the panel is big enough. Green goo kills you. Cubes hold red pedestal buttons and floor plates down; every button/plate in a chamber unlocks the green exit pad. Emancipation grids wipe portals that touch them and dissolve a cube you carry through them. Sliding doors stay open only while their switches are held.

## The 14 chambers

1. **Doorway** (lab) — shoot one portal on the far wall and one on the wall beside you, walk through.
2. **Weighted** (amber) — carry the cube onto the red button, then portal across the goo.
3. **High Ground** (ember) — fall into a floor portal from the tower and fly out of the far wall onto the island.
4. **Twin Pads** (frost) — two cubes, two buttons, one exit: plan both trips.
5. **The Long Shot** (toxic) — a long drop into a floor portal; the exit wall is far across the lake.
6. **Through the Window** (lab) — the divider has a slit; stand close to the divider and shoot the far floor through it.
7. **Remote Delivery** (amber) — lob the cube through a high launch panel so it lands on the far button.
8. **Springboard** (frost) — aim the exit portal at the far landing pad before stepping onto the floor pad below the tower.
9. **The High Shelf** (toxic) — drop the cube on the near button, put a portal high on the back wall and one under your feet, pop out above the shelf.
10. **The Leap** (ember) — carry the cube off the tower through a floor portal into the far wall, drop it on the button, step to the exit.
11. **Emancipation** (lab) — portals don't work past the grid: press the red button on this side, then walk through the blue light fence to the exit beyond.
12. **Holding Pattern** (amber) — fetch the cube from the far island, carry it back through the portal and drop it on the floor plate to open the shelter door; run in before the door closes.
13. **Low Road** (frost) — crouch through the low vent at the top of the tower, then fling across the goo from the floor pad to the target zone high on the far wall.
14. **Aperture Science** (ember) — carry the cube off the tower, land on the far platform, drop it on the plate to open the booth door, then walk through the grid to the exit pad — the raised target zone sits above the booth.

## Achievements

| Achievement | How |
| --- | --- |
| Walker of Worlds | Place your first portal |
| In One End... | Travel through a portal |
| Cube Button | Hold down a red button or plate with a cube |
| Emancipated | Let an emancipation grid wipe your portals or dissolve a cube |
| Fling Thing | Teleport at 14 m/s or faster |
| Spotless | Clear a chamber without dying |
| Test Subjects Wanted | Clear all 14 test chambers |
| Overachiever | Earn gold on 5 test chambers |
| Perfection | Earn gold on every test chamber |
| Against the Clock | Earn a gold medal with Challenge Mode on |

Medals come from time targets (gold / silver / bronze) shown on the chamber select screen and win card; beating the gold target earns gold.

## Options

Look sensitivity (0.4–2.5×), field of view (65–105°), volume (0–100), invert mouse Y, Challenge Mode, adaptive resolution, portal recursion, and Reset All Progress.

## Files

- `index.html` — the whole game (HTML + CSS + JS inline), generated.
- `index.svg` — same game embedded via SVG `foreignObject` for jsDelivr, generated.
- `src/` — authoring sources (`00_head.html`, `10_style.html`, `20_core.js`, `30_levels.js`, `40_world.js`, `45_audio.js`, `50_physics.js`, `60_ui.js`, `70_loop.js`, `99_tail.html`). All JS parts share one IIFE, concatenated in the order above.
- `build.py` — concatenates `src/` into `index.html` + `index.svg` and validates the SVG as XML.
- `build_svg.py` — legacy SVG builder from v1.

## Tech notes

- **Shared IIFE:** JS parts are concatenated in order inside one `<script>` (CDATA-wrapped in the SVG). Function declarations hoist across parts; top-level `var`s run in part order.
- **Portal frames:** `frameFor(normal, point)` returns a right/up/normal basis + 4×4 matrix. Portals are circles of radius `PORTAL_R = 0.55` m; a portal is usable (`portalReady`) when it is active, not closing, and `open > 0.55` (open animation 0.22 s, close 0.13 s).
- **Portal view rendering:** `renderPortalViews()` runs while playing with both portals active. Portal `a`'s view is rendered through portal `b` with virtual camera matrix `vMat = b.mat · Ry(pi) · a.inv · camera.matrixWorld`, clipped at `b`'s plane, into `a`'s ping-pong buffer `bufs[1-latest]` (480×270 each, two buffers per portal, auto mip-mapped). With *Portal Recursion* on, the portal being rendered is made visible inside its own pass sampling `bufs[latest]`, so the tunnel repeats; with it off, the inner quad is hidden. The quad samples the buffer with `textureMatrix` from `vMat`, and the portal ring/glow is drawn on top.
- **Teleport transform:** `T = frame(exit) · Ry(pi) · frame(entry)^-1` applied to velocity; the camera's yaw/pitch are re-derived from the exit portal's frame so your view direction maps through; exit position is pushed 0.36 m clear of the exit plane. `blockPortal` prevents instant re-entry until you are grounded and 0.75 m tangentially clear of the exit.
- **Portal entry:** predicted-position test each physics step; floor portals accept falling or moving into them within a centre band and tangential radius, walls/ceilings by moving into the plane. Hysteresis thresholds are documented in `50_physics.js`.
- **Cube / button / plate / door:** cubes are AABB bodies that can pass through portals and respawn if they fall in goo; pedestal buttons (`dx²+dz² < 0.92²`) and floor plates (`dist < r`) are pressed by a resting cube or by the player standing on them, and drive `switches` (exit unlock) and `doors` (sliding doors that stay open while held).
- **Emancipation grids:** a segment fence crossing the room; shooting a portal through one fizzles the shot, portals whose centre passes within a margin of the fence are wiped, and a cube carried through is dissolved (with the *Emancipated* achievement). Players pass freely.
- **Crouch:** `C` toggles crouch height (1.72 m → 1.08 m, eye 1.58 → 0.82); you cannot stand up under a ceiling. Low vents are 1.16 m gaps you must crouch through.
- **Exit:** within `EXIT_RADIUS` (0.85 m) of the pad and within ±0.34 m vertically → win if every switch is held, otherwise a flash message explains what is missing. Win records `{time, portals, steps, deaths, fling, medal}` and marks the chamber cleared.
- **Physics:** clamped `dt` (max 0.05 s) with substepping for fast flings, axis-separated AABB collision against level boxes, Quake-style air acceleration (`GRAV 19, RUN 4.6, RUN_CROUCH 2.7, JUMP 6.0, MAX_FALL 22`), kill plane `y < -0.30`, goo surface at `y = -0.5`.
- **Audio:** `45_audio.js` is a self-contained procedural WebAudio engine (oscillators + filtered noise + envelopes, no assets); it no-ops when `AudioContext` is unavailable (headless tests).
- **UI:** mode state machine `menu | playing | paused | won`; pointer lock drives pause and lock-loss freezes the timer; `localStorage` key `portalweb_v4` stores `{settings, records, achievements, unlocked}`; special key handling for `Escape`, `R`, `H`, `M`, `C`.
- **Perf:** capped DPR + adaptive resolution scale when FPS drops below ~38, portal views rendered only when the portal is on screen, shadow map refreshed only when dirty, portal buffers 480×270 ×2 ping-pong. Render counts: looking at one portal = 2 scene renders (main + portal pass); both portals on screen = 3 renders.
- **Touch:** `IS_TOUCH` is set from `matchMedia('(pointer: coarse)')` / `navigator.maxTouchPoints`; touch UI is CSS-gated (`touch` class on `<body>`); buttons dispatch synthetic key/portal actions, the left stick feeds the same movement vector as WASD, drag-look uses `applyLook` with touch sensitivity, and the how-to-play screen swaps in touch instructions.
- **Testing:** a Node harness (`FakeRenderer` + stub DOM + synthetic pointer/key/touch events) runs the real game script end-to-end through all 14 chambers, menus, options, achievements, challenge mode, medals, portal recursion (via an instrumented renderer that captures portal quad visibility and render-target binding), touch controls and save/restore — 345 checks, all passing. Visual checks were done in headed Chromium under Xvfb with ANGLE on Mesa llvmpipe (software OpenGL ES 3.2), desktop 1023×552 and mobile 390×844 portrait (touch emulation), zero console errors; the camera/HUD/scene/portal-view screenshots are in the test artifacts.
