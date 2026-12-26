# ROYALE 3D — FINAL IMPLEMENTATION SPECIFICATION
### For AI Coding Agent — Mr Thank repository (github.com/abacdai/Tank, branch main)
### Extends Royale 2D (already implemented) — additive, non-breaking

## 1. Project Overview
Add a new selectable sub-mode "Royale 3D" to the existing Royale game mode. Royale 3D renders tanks and the map as 3D models in third-person, on a shared display device (TV/laptop) whose screen is automatically split into equal panels — one per connected player (max 4). Royale 2D remains fully unchanged and selectable as the default/alternate option. Development targets laptop/PC first; Samsung TV support is best-effort, not guaranteed, and is explicitly NOT a release blocker.

## 2. Verified Current Architecture (confirmed by direct repository inspection, commit as of 2026-12-23)
- `src/shared/gameTypes.ts` (757 lines): `ConnectionRole = 'player' | 'display'`; message types `royale:create_display`, `royale:display_reconnect`, `royale:join`, `royale:become_display`, `royale:kick`; server replies `royale:display_joined` (with 256-bit `displayToken`), `royale:player_joined`, `royale:switched_to_display`, `royale:kicked`, `royale:room_closed`.
- `server.ts` (1715 lines): `FIXED_SIM_DT = 1/60`, `SNAPSHOT_HZ = 50`, `ROYALE_MAX_PLAYERS = 10`. `royale:create_display` currently creates a room with hardcoded `gameMode: 'classic'`, `mazeScale: 'standard'`, `mapTheme: 'random'`, `targetScore: 5`, no mode payload accepted.
- `src/shared/tankEngine.ts` (3035 lines): 2D-only state (x, y, angle, vx, vy), `createWorld()`, `stepWorld()`, `generateMaze()`, no z-axis, no heightmap, no barrel pitch.
- `src/components/TankCanvas.tsx` (3288 lines): Canvas 2D only (`getContext('2d', { alpha: false })`). No WebGL/three.js anywhere in the repo or `package.json`.
- `src/components/RoyaleDisplay.tsx` (625 lines), `RoyaleController.tsx` (893 lines), `RoyaleGamepad.tsx` (418 lines), `TouchControls.tsx` (659 lines): `RoyaleGamepad` currently has one left analog stick (`joyX`, `joyY`) and one right fire button only — no camera-drag/aim gesture. `ClientInputState` currently only has `{ up, down, left, right, fire, joyX?, joyY? }`.
- `src/net/prediction.ts` (261 lines) and `src/net/snapshotBuffer.ts` (333 lines): hardcode 2D fields (x, y, vx, vy, angle, recoil); `TankPredictor` calls `stepTankMovement()` (2D) directly. `RoyaleDisplay.tsx` currently only consumes `SnapshotBuffer`, not `TankPredictor`.
- `tests/royale.test.ts` (460 lines) and `tests/netcode.test.ts` (881 lines): cover Royale 2D room lifecycle, tokens, disabled tank, host migration, 2D biomes.
- No 3D model assets (.glb/.gltf) exist anywhere in the repo.

## 3. Approved Requirements (Decision Register, CONFIRMED only)
- Royale 3D is additive: Royale 2D stays fully functional, unchanged (T-base).
- Max 4 players per Royale 3D room (independent cap from Royale 2D's 10).
- Split-screen renders on the shared display device only (TV/laptop); each phone still only sends input, does not render its own 3D view.
- Tanks and map are 3D, third-person camera per player, in that player's own panel.
- Terrain gains obstacles and elevation (hills/ramps), generated procedurally by extending the existing 2D maze generator with height data (T3) — not hand-authored arenas.
- Terrain's gameplay effect is limited to: blocking line-of-sight, and requiring tanks to climb/descend slopes. No free-fall-off-ledges mechanic. Bullets always travel in a straight line along the aim direction — no projectile gravity/arc (T5).
- Barrel aiming has no separate elevation-axis control. The existing right-side touch area (where fire currently lives) is dragged to rotate the camera/aim reticle in both yaw and pitch; the barrel automatically orients to match wherever the camera is pointing.
- Camera/turret rotation is independent of the tank hull: dragging right-side input rotates only the camera and barrel aim direction; the tank hull/body does NOT turn with it (T4).
- Movement (left stick) always moves the tank relative to its own hull facing (forward/back/turn-left/turn-right), completely independent of where the camera is currently aimed (T6).
- Split-screen layout: always equal-sized panels regardless of player count — 2 players = two equal columns (or rows, implementer's choice, consistent), 3 players = three equal columns (33%/33%/33%), 4 players = 2x2 equal grid (T7). No special-cased "1 big + 2 small" layout.
- 3D rendering library: Three.js, using a single `WebGLRenderer` with four `setViewport`/`setScissor` regions rather than four separate WebGL contexts, to conserve GPU memory (T2).
- Development/testing priority: laptop/PC first. Samsung Smart TV is best-effort only — apply reasonable lightweight defaults (capped pixel ratio, disabled heavy shadows, `antialias: false`) but do not block development or ship on a hard TV-performance gate (T1). No mandatory real-TV test gate is required before shipping; TV behavior is evaluated opportunistically, not treated as a go/no-go blocker.
- 3D assets: no pre-made models. Tanks and terrain are procedurally built from simple primitive geometry (boxes, cylinders, cones, etc.) composed in code — no `.glb`/`.gltf` asset pipeline needed for this version.
- Physics/collision authority: server remains authoritative for all final game state (tank position, collisions, hits), consistent with Royale 2D's existing principle. Client-side prediction (phone predicts its own tank's movement locally for responsiveness) is allowed and expected, extending the existing `TankPredictor`/`prediction.ts` pattern to 3D fields — but it is always reconciled against the server's authoritative state. No client is ever trusted as the final source of truth for collisions or hits.
- Room creation UX: a single additional "2D / 3D" toggle on the display device's existing room-creation screen. No other lobby/join-flow change — room code, QR, phone join flow all stay identical between 2D and 3D rooms.

## 4. Final System Architecture
Royale 3D reuses the entire Royale 2D room/connection/networking model unchanged. The only new pieces are: (a) a 3D-capable simulation extension (heightmap, aim yaw/pitch, straight-line hit tracing in 3D), (b) a new Three.js-based rendering component replacing Canvas 2D for 3D rooms, (c) split-screen viewport management, (d) an extended controller input scheme (camera-drag gesture).

```
                 ┌───────────────────────────────┐
                 │   server.ts (/ws, unchanged    │
                 │   room/role model)             │
                 │   stepWorld (3D-aware ext.) @   │
                 │   60Hz, snapshot @ 50Hz         │
                 └───────────┬─────────────────────┘
        role: display (1)                    role: player (max 4 for 3D rooms)
        - mode: '3d' → mounts                 - sends input incl. camera yaw/pitch delta
          RoyaleDisplay3D (Three.js,           - TankPredictor extended w/ z, pitch, yaw
          N equal viewports via scissor)       - reconciled against server snapshots
```

## 5. Connection Roles
Unchanged from Royale 2D. No new role is introduced. The only addition is a `mode: '2d' | '3d'` field carried on the room, set at creation time via `royale:create_display` and never changed for the lifetime of that room.

## 6. Backend Responsibilities (server.ts extensions)
- Extend `royale:create_display` to accept an optional `mode: '2d' | '3d'` field (default `'2d'` for backward compatibility — existing callers/tests must keep working unchanged).
- When `mode === '3d'`: apply a room-specific player cap of 4 (independent constant, do not change `ROYALE_MAX_PLAYERS` used by 2D rooms).
- Extend `stepWorld`'s 3D-relevant data: tank state gains `z` (height, derived from terrain under the tank), `cameraYaw`/`cameraPitch` (independent of hull `angle`), and the maze/terrain generator gains per-cell height data (hills/ramps) alongside existing wall data.
- Hit detection for 3D rooms traces a straight line from barrel position along `cameraYaw`/`cameraPitch` (no gravity arc), checking 3D terrain occlusion (does the line-of-sight pass through a raised terrain block) in addition to existing 2D wall/tank collision.
- Server remains the sole authority on collision resolution and hit results for 3D rooms, exactly as for 2D rooms — client prediction is cosmetic smoothing only, never authoritative.
- No change needed to host migration, kick, disabled-tank-on-disconnect, 5-minute display-closure timer, or the `royale:become_display` flow — all apply identically regardless of `mode`.

## 7. Room Lifecycle
Identical to Royale 2D (display creates room with `royale:create_display` incl. new `mode` field → first player joins becomes host → up to 4 players join for 3D rooms → host starts match → normal snapshot flow → disconnect/kick/display-loss handling all unchanged). The only lifecycle difference is the player cap (4 vs. 10) when `mode === '3d'`.

## 8. Player Lifecycle
Unchanged from Royale 2D, with the player cap difference noted above. Disabled-tank-on-disconnect (10-minute timer, damage-immune, stationary with collision) and "Become Display" (tank removed immediately, role locked) behave identically in 3D rooms.

## 9. Permission Model
Unchanged from Royale 2D (display: view-only; player: move/aim/fire own tank; host: all player permissions plus mode/map/start/kick/rematch, auto-migrates on disconnect, never to display).

## 10. Networking Protocol
- Transport unchanged (`/ws`, extended `server.ts`).
- `royale:create_display` message gains an optional `mode: '2d' | '3d'` field (default `'2d'`).
- `ClientInputState` gains, for 3D rooms only: `aimDeltaX`/`aimDeltaY` (or equivalent delta fields representing the right-side drag gesture since the last input tick) in addition to existing `{ up, down, left, right, fire, joyX?, joyY? }`. These fields are optional/absent for 2D rooms to avoid any schema break.
- Snapshot payload gains, per-tank, for 3D rooms: `z` (height), `cameraYaw`, `cameraPitch`, in addition to existing 2D fields (`x`, `y`, `angle`, etc., which remain the hull position/facing, now also valid in 3D as ground-plane position and hull yaw).
- `src/net/prediction.ts`'s `TankPredictor` and `src/net/snapshotBuffer.ts`'s `SnapshotBuffer` must be extended (not replaced) to also predict/interpolate `z`, `cameraYaw`, `cameraPitch` when operating in a 3D room, while remaining fully backward-compatible for 2D rooms (no behavior change there).

## 11. Message Schemas
*(Coding agent must derive exact TypeScript interface changes from the current `ClientMessage`/`ServerMessage`/`ClientInputState` definitions in `gameTypes.ts` — extend existing types with optional fields as described in Section 10, following existing naming conventions. Do not create a parallel type system for 3D.)*

## 12. Simulation Architecture
- Extend `generateMaze()` (or add a parallel extension consumed alongside it) to also produce per-cell/per-region height data for hills/ramps, used only when `mode === '3d'`.
- Extend `stepWorld()`/`stepTankMovement()` to: (a) adjust tank `z` based on terrain height under its current (x, y); (b) track `cameraYaw`/`cameraPitch` per tank, updated from `aimDeltaX`/`aimDeltaY` input, independent of hull `angle`; (c) keep hull movement (`angle`, forward/back/turn) driven only by the left-stick input exactly as today, never by camera direction (per T6).
- Hit tracing for 3D rooms: straight-line ray from the tank's barrel/camera position along `(cameraYaw, cameraPitch)`, stopped by terrain height occlusion or tank hitboxes — no gravity, no projectile arc (per T5).
- Tick rate (60Hz) and snapshot rate (50Hz) remain unchanged; no justification found to alter them for 3D.
- This is an extension of `tankEngine.ts`'s existing deterministic tick structure, not a parallel physics engine — do not introduce a third-party physics library (e.g., cannon/rapier/ammo) for this version; height/collision logic stays plain TypeScript consistent with the existing codebase style.

## 13. Display Client Architecture (3D, split-screen)
- New component (e.g. `RoyaleDisplay3D.tsx`), mounted by `RoyaleDisplay.tsx` when the room's `mode === '3d'` (verify exact current mounting/branching logic in `RoyaleDisplay.tsx` before implementing — do not assume).
- Built with Three.js: one `WebGLRenderer`, one `Scene`, one `Camera` per connected player (up to 4), each camera rendered into its own screen region via `renderer.setViewport()` + `renderer.setScissor()` + `renderer.setScissorTest(true)`, looping over N active players per frame — not 4 separate renderers/contexts.
- Panel layout: always equal-sized regions (2 players → two equal halves; 3 players → three equal thirds; 4 players → 2x2 equal grid), computed from current player count, re-flowing live if a player count changes mid-match (e.g., a player becomes display or is kicked) — exact re-flow trigger point must be verified against how `RoyaleDisplay.tsx` currently receives room/player-count updates.
- Terrain and tanks rendered as primitive-geometry Three.js meshes (boxes/cylinders/cones; simple proportional tank hull+turret+barrel groups) — no external model loading (`GLTFLoader`) needed for this version.
- Performance defaults applied unconditionally (benefit both laptop and any eventual TV use, at no meaningful cost on laptop): `antialias: false`, capped `devicePixelRatio` (e.g., clamp to max 1.5–2), shadows disabled or minimal, simple unlit/flat-shaded materials preferred over complex PBR materials.
- Consumes `SnapshotBuffer` (extended per Section 10) for interpolated per-tank `x, y, z, angle, cameraYaw, cameraPitch` to drive each camera and tank mesh.

## 14. Mobile Controller Architecture
- `RoyaleGamepad.tsx` gains a 3D variant of its right-side control area (or a conditional behavior when the room's `mode === '3d'` — verify current prop/branching structure before implementing): dragging anywhere in the right-side region produces continuous `aimDeltaX`/`aimDeltaY` deltas sent as part of `ClientInputState`, while a tap/short-press within that same region still fires (per the owner's explicit instruction that the whole right area should support drag-to-aim while still allowing fire without losing the aim gesture — exact gesture disambiguation, e.g. tap-vs-drag threshold, is an implementation detail left to the coding agent, consistent with "drag anywhere to aim, tap/hold to fire" behavior).
- Left stick (`joyX`/`joyY`) behavior is unchanged from 2D — it always drives hull-relative movement (forward/back/turn), never camera-relative, per T6.
- No wake lock, no vibration (carried over from Royale 2D decisions, still applicable).
- `RoyaleController.tsx` must pass through the new `mode` so `RoyaleGamepad.tsx` knows whether to render the 2D or 3D control scheme.

## 15. UI/UX Requirements
- Single addition: a "2D / 3D" toggle/selector on the display device's existing room-creation screen (within `RoyaleDisplay.tsx`'s pre-room-creation UI). No other lobby, HUD, or results-screen visual design work is in scope for this spec — consistent with Royale 2D's own UI/UX being explicitly out of scope previously.

## 16. Security Requirements
- Unchanged from Royale 2D: server validates all role/host assignments; duplicate-connection prevention; host-only authorization for kick/settings; room codes short/typable.
- Additionally for 3D: server never trusts client-reported `z`, `cameraYaw`, `cameraPitch`, or hit results — all are recomputed/validated server-side from authoritative input deltas, exactly as hull position/collision already is for 2D. Client prediction is display-only smoothing.

## 17. Reconnection and Failure Handling
Unchanged from Royale 2D in every respect (player disconnect → disabled tank, 10-min timer; "Become Display" → immediate tank removal, irreversible; display disconnect → match continues, "Become Display" offered; all-players-leave → 5-minute display grace). None of this is `mode`-dependent.

## 18. Compatibility Requirements
- Royale 2D, Solo, Duel2P, and the legacy `/ws` Local/Online mode must remain fully functional and bit-for-bit unchanged in behavior after this work — verify via existing test suites (`tests/royale.test.ts`, `tests/netcode.test.ts`) passing unmodified (for 2D-mode behavior) and new tests added only for 3D-specific paths.
- `royale:create_display`'s new `mode` field must default to `'2d'` when absent, so any existing client or test that doesn't send `mode` continues to produce a 2D room exactly as before.

## 19. File-Level Implementation Plan
*(Coding agent must verify current file contents before executing — reflects interview findings, not a guaranteed current line-accurate diff)*
- **Modify:** `server.ts` (accept `mode` on `royale:create_display`, 4-player cap for 3D rooms, extend `stepWorld` call path for 3D fields, extend hit tracing for 3D rooms)
- **Modify:** `src/shared/gameTypes.ts` (optional `mode` field on room/create-display message and state; optional `z`/`cameraYaw`/`cameraPitch` on tank state; optional `aimDeltaX`/`aimDeltaY` on `ClientInputState`)
- **Modify:** `src/shared/tankEngine.ts` (extend `generateMaze`/terrain generation with height data for 3D; extend `stepTankMovement`/`stepWorld` with z-height-from-terrain, camera yaw/pitch tracking, hull movement unaffected by camera; add 3D straight-line hit tracing)
- **Modify:** `src/net/prediction.ts`, `src/net/snapshotBuffer.ts` (extend to predict/interpolate z, cameraYaw, cameraPitch for 3D rooms; no behavior change for 2D rooms)
- **Modify:** `src/components/RoyaleDisplay.tsx` (add 2D/3D toggle on room creation; branch to mount new 3D display component when `mode === '3d'`)
- **New:** `src/components/RoyaleDisplay3D.tsx` (or similarly named) — Three.js renderer, split-screen viewport management, procedural tank/terrain geometry
- **Modify:** `src/components/RoyaleGamepad.tsx`, `src/components/RoyaleController.tsx` (pass through `mode`; add drag-to-aim gesture handling for 3D rooms; preserve existing 2D behavior unchanged when `mode === '2d'`)
- **New dependency:** add `three` (and its TypeScript types) to `package.json`.
- **No deletions required** — this is purely additive; nothing from Royale 2D, `/ws`, Solo, or Duel2P is removed or altered in behavior.

## 20. Testing Strategy
- Add unit/integration tests (following the style of `tests/royale.test.ts`) for: room creation with `mode: '3d'` enforcing the 4-player cap; default `mode` behavior when omitted (`'2d'`); server-side 3D hit tracing correctness (occlusion by raised terrain); that hull movement is unaffected by camera yaw/pitch changes; that existing 2D-mode tests in `tests/royale.test.ts`/`tests/netcode.test.ts` continue to pass unmodified.
- No mandatory real-device Samsung TV test gate (per T1) — manual testing on laptop/PC browsers is sufficient to consider this feature complete; TV behavior may be spot-checked opportunistically and documented as best-effort, not blocking.

## 21. Acceptance Criteria
- A display device can toggle "3D" when creating a Royale room; the resulting room enforces a 4-player cap.
- Omitting the mode toggle (or any legacy client not sending `mode`) still produces a standard 2D Royale room with the existing 10-player cap, unchanged.
- Up to 4 connected players each render in their own equal-sized panel on the display device, in third-person, viewing 3D tanks and a 3D procedurally-generated terrain with hills/obstacles.
- Dragging the right-side phone control rotates that player's camera/aim (yaw and pitch) and the tank's barrel follows it; the tank hull does not rotate from this gesture.
- The left stick moves the tank hull forward/back/turn, unaffected by current camera direction.
- Bullets travel in a straight line along the aim direction; terrain height blocks line-of-sight and requires climbing/descending, with no free-fall mechanic.
- All collision/hit results are determined authoritatively by the server; client prediction only smooths visual movement and is corrected by server state.
- Split-screen layout re-flows to stay equal-sized when the player count changes (2/3/4 players).
- Royale 2D, Solo, Duel2P, and legacy `/ws` Local/Online modes pass all existing tests and manual checks unchanged.

## 22. Migration and Backward Compatibility
No breaking change. `mode` defaults to `'2d'`. No existing message, state field, or client behavior is altered for 2D rooms. No migration of existing data needed (none identified).

## 23. Deployment Instructions
No new deployment infrastructure needed beyond adding the `three` npm dependency to the existing build (`vite build`) — existing deployment pipeline (already in place per the Royale 2D spec) applies unchanged.

## 24. Explicit Exclusions
- No hard real-device TV performance gate; TV support is best-effort, not a release blocker (T1).
- No external 3D model assets (.glb/.gltf) or asset pipeline in this version — procedural primitive geometry only.
- No projectile gravity/arc; no free-fall-off-ledges terrain mechanic.
- No separate barrel-elevation input control — aiming is camera-drag-driven only.
- No camera-relative movement — movement is always hull-relative.
- No special-cased non-equal split-screen layouts (e.g., "1 big + 2 small" for 3 players) — always equal panels.
- No removal or behavioral change to Royale 2D, Solo, Duel2P, or legacy `/ws` Local/Online modes.
- No third-party 3D physics engine (cannon/rapier/ammo) — height/collision stays in plain TypeScript extending `tankEngine.ts`.
- No client-authoritative physics or hit results — server remains sole authority; client prediction is cosmetic only.

## 25. Final Verification Checklist (for the coding agent before declaring done)
- [ ] Confirmed via actual repository inspection the current exact structure of `RoyaleDisplay.tsx`, `RoyaleGamepad.tsx`, `RoyaleController.tsx`, and `gameTypes.ts` before modifying (file sizes/line numbers in this spec may be stale by the time of implementation).
- [ ] Verified `royale:create_display` handler's exact current room-creation logic in `server.ts` before adding the `mode` field, to avoid breaking its existing hardcoded defaults for 2D rooms.
- [ ] Verified `TankPredictor`/`SnapshotBuffer`'s exact current 2D-only assumptions before extending them, ensuring 2D-room behavior is provably unchanged (e.g., via existing tests passing unmodified).
- [ ] Confirmed no existing WebGL/three.js code or dependency already exists before adding `three` as a new dependency (re-check, do not assume this spec's dependency list is still accurate).
- [ ] All acceptance criteria in Section 21 manually or automatically verified, including explicit confirmation that 2D Royale, Solo, Duel2P, and legacy `/ws` modes are unaffected.
- [ ] `tests/royale.test.ts` and `tests/netcode.test.ts` pass unmodified for all pre-existing (2D) test cases.
- [ ] New 3D-specific tests added and passing for: 4-player cap enforcement, `mode` default behavior, server-side hit-tracing correctness, hull-movement independence from camera.
