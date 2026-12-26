# portal // web proto v3

A tiny first-person portal prototype for the browser: two linked portals with momentum, a carryable cube, red buttons, and 10 hand-built chambers (flings, springboards, remote delivery, high shelves). Built with Three.js (r128), zero runtime dependencies, single self-contained HTML file.

v3 adds:

- **10 distinct chambers** with their own themes (lab / amber / ember / frost / toxic) and a level grid with saved progress (`localStorage` key `portalweb_v3_progress`).
- **Tutorial chamber** (Doorway) that teaches blue/orange portals with an in-HUD goal + hint; every chamber has a goal line and a hint that fades after a while.
- **Better models**: first-person portal gun with lathe shell, claws, muzzle flash, recoil, sway and bob; panel walls with procedural textures; exit pad, signs, glowing goo, dotted target zones; press buttons with red/green states.
- **Portal views fully rendered** — each portal shows the real scene from the other portal, re-projected every frame, with per-vertex UVs computed from the virtual camera (fixed inverse-matrix bug from the v2 code path).
- **Real portal traversal** for the player and the cube: entry is tested on the predicted position, velocity is mapped through `T = frame(exit) * Ry(pi) * frame(entry)^-1`, the camera keeps its yaw/pitch relative to the portal, and you exit pushed clear of the wall.
- **Fling physics** (gravity + air control kept across portals), floor/ceiling/wall portals, buttons that need a resting cube, and an exit pad that only unlocks when every button is held.
- **Quality of life**: pause on pointer-lock loss, `R` restart, `H` help panel, `Esc` pause menu, FPS pill with adaptive resolution, in-game toasts/flash messages, mobile-friendly menu scrolling.

## Play

- **GitHub Pages:** https://hameslabybu-web.github.io/portal-web-proto/
- **jsDelivr (SVG wrapper):** https://cdn.jsdelivr.net/gh/hameslabybu-web/portal-web-proto@main/index.svg

## Controls

| Input | Action |
| --- | --- |
| WASD | move |
| Mouse | look |
| Space | jump |
| LMB | shoot blue portal |
| RMB | shoot orange portal |
| E | grab / drop cube |
| R | restart chamber |
| H | toggle help panel |
| Enter / click | start chamber |
| Esc | pause / release mouse |

Portals only stick to white/lit panels, and only if the panel is big enough. Green goo kills you. Cubes hold red buttons down; every red button in a chamber unlocks the green exit pad.

## The 10 chambers

1. **Doorway** (lab) — shoot one portal on the far wall and one on the wall beside you, walk through.
2. **Weighted** (amber) — carry the cube onto the red button, then portal across the goo.
3. **High Ground** (ember) — fall into a floor portal from the tower and fly out of the far wall onto the island.
4. **Twin Pads** (frost) — two cubes, two buttons, one exit: plan both trips.
5. **The Long Shot** (toxic) — a 6.4 m drop into a floor portal; the exit wall is on the far side of a long lake.
6. **Through the Window** (lab) — the divider has a slit; stand close to the divider and shoot the far floor through it.
7. **Remote Delivery** (amber) — lob the cube through a high launch panel so it lands on the far button.
8. **Springboard** (frost) — aim the exit portal at the far landing pad before stepping onto the floor pad below the tower.
9. **High Shelf** (toxic) — drop the cube on the near button, put a portal high on the back wall and one under your feet, pop out above the shelf.
10. **The Leap** (ember) — carry the cube off the tower through a floor portal into the far wall, drop it on the button, step to the exit.

## Files

- `index.html` — the whole game (HTML + CSS + JS inline), generated.
- `index.svg` — same game embedded via SVG `foreignObject` for jsDelivr, generated.
- `src/` — authoring sources (`00_head.html`, `10_style.html`, `20_core.js`, `30_levels.js`, `40_world.js`, `50_physics.js`, `60_ui.js`, `70_loop.js`). All JS parts share one IIFE.
- `build.py` — concatenates `src/` into `index.html` + `index.svg` and validates the SVG as XML.
- `build_svg.py` — legacy SVG builder from v1.

## Tech notes

- **Shared IIFE:** JS parts are concatenated in order inside one `<script>` (CDATA-wrapped in the SVG). Function declarations hoist across parts; top-level `var`s run in part order.
- **Portal frames:** `frameFor(normal, point)` returns a right/up/normal basis + 4×4 matrix. Portal view = circle quad at local `z = 0.008` with per-vertex UVs.
- **Portal view rendering:** the view matrix for portal `a` viewed through portal `b` is the virtual camera's world matrix `vMat = b.mat · Ry(pi) · a.inv · camera.matrixWorld`; the shader UVs use the **inverse** of `vMat` (`p_b = inverse(vMat) · projection · [localX, localY, 0.008, 1]`), divided by `w` and mapped to `[0,1]`. Views are rendered to 640×360 render targets only when the portal is on screen.
- **Teleport transform:** `T = frame(exit) * Ry(pi) * frame(entry)^-1` applied to velocity; the camera's yaw/pitch are re-derived from `camDir().transformDirection(T)`.
- **Player portal entry:** predicted-position centre band + tangential radius test; floor portals can be entered by running across them, walls/ceilings by moving into them.
- **Cube portal entry:** centre band `[-0.32, 0.5]`, tangential radius `0.5 * 2 * PORTAL_R`, exit pushed clear of the exit plane; cubes respawn if they fall in the goo.
- **Buttons:** a resting (not held) cube within 0.92 m horizontally with its bottom in the button's top band and `|vel.y| < 3` presses the button; all buttons pressed → exit unlocked.
- **Exit:** within `EXIT_RADIUS` (0.85 m) of the pad and within ±0.34 m vertically → win if unlocked, otherwise a flash message explains what is missing.
- **Physics:** fixed 60 Hz-style clamped `dt`, axis-separated AABB collision against level boxes, Quake-style air acceleration, portal check on the predicted position before resolution, substepping for fast flings.
- **UI:** mode state machine `menu | playing | paused | won`; pointer lock drives pause; `localStorage` stores `{unlocked, best}`.
- **Perf:** capped DPR + adaptive resolution scale when FPS drops below 38, portal views skipped when off-screen, shadow map only refreshed when dirty.
- **Testing:** a Node harness (`FakeRenderer` + synthetic DOM events) runs the real game script end-to-end through all 10 chambers; visual checks were done in headed Chromium under Xvfb (ANGLE/llvmpipe).
