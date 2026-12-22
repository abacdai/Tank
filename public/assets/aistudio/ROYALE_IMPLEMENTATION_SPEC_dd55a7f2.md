# ROYALE — FINAL IMPLEMENTATION SPECIFICATION
### For AI Coding Agent — Mr Thank repository (github.com/abacdai/Tank, branch main)

## 1. Project Overview
Add a new game mode "Royale" to the existing Mr Thank tank battle game. Royale lets one shared **display device** (optimized for Samsung Smart TV, also supports laptop) show the match while up to 10 **phones** join the same room as controllers. This is **online-only** (requires Internet), fully replaces the existing `/p2p` WebRTC mode, and reuses the existing server-authoritative `/ws` backend (`server.ts`).

## 2. Verified Current Architecture (as inspected)
- Repo has 3 parallel network architectures: `/ws` (server-authoritative, `server.ts`, UDP LAN discovery), `/p2p` (WebRTC host-authoritative, `src/p2p/*`), and local-only Solo/Duel2P (in `App.tsx`).
- `/ws`: `ConnectedClient` ↔ 1 WebSocket; `ServerRoom.players[]`; simulation loop at `FIXED_SIM_DT = 1/60`, `SNAPSHOT_HZ = 50`; `MAX_ONLINE_PLAYERS = 8`; auto host-migration already exists in `removeClientFromRoom()`.
- `/p2p`: host-authoritative via WebRTC, signaling only in `src/p2p/rooms.ts` (capacity 10), no host migration, host is explicitly untrusted per README.
- No existing concept of a "role" field distinguishing player vs. display connections.
- `QrCodeSvg.tsx` / `QrScannerModal.tsx` already exist and are reusable as-is.
- `TouchControls.tsx` coupling to `App.tsx` state is unconfirmed — the coding agent must inspect this before reuse/refactor decisions.

## 3. Approved Requirements (from Decision Register, CONFIRMED only)
- Royale requires Internet (D1). No offline/no-infrastructure mode.
- `/p2p` mode is **fully removed** from the app (D2) — delete `src/p2p/*`, `P2PLobby.tsx`, `HostSimulation.ts`, and all references in `App.tsx`.
- Solo, Duel2P, and the existing `/ws` Local/Online mode remain **fully functional, unchanged** (D5 confirms `/ws` is the base to extend, not replace).
- Royale is a new, fully separate mode (`playMode: 'royale'`), not merged into existing `ScreenMode`/`PlayMode` logic (D4).
- Single room model: one room has players (role `player`) and exactly one display slot (role `display`) (D3, D13).
- The display device creates the room; the room creator does **not** automatically become administrative Host (D4, D14).
- Administrative Host = first player (role `player`) to join the room (D6). Host is a normal player who also plays (D9 — "not display-only").
- Display role is permanently display-only: never becomes Host, never controls a tank (D14, D18).
- Max 10 players per room (not counting display) (D7).
- Exactly 1 display slot per room (D13).
- Host disconnect mid-match → auto-migrate to next connected player, by join order, same as current `/ws` behavior; never migrates to display role (D8).
- Host has kick permission over players (D18).
- New message type required: `royale:create_display` — must NOT reuse `room:create` (which auto-assigns `isHost`/tank/color).
- Display device needs its own reconnect token (reuse the 256-bit token pattern from `src/p2p/rooms.ts`), stored in `localStorage`, to survive TV page reloads.
- Room lifecycle: if all players leave but display is still connected, display waits 5 minutes then the room closes (D15).
- If display disconnects mid-match: match continues running (players keep sending input); any player sees a "Become Display" button to take over the display role at any time (D16).
- When a player voluntarily becomes display: their tank is removed from the match immediately (D17). They **cannot** switch back to player role for the rest of the match (D32).
- When a player involuntarily disconnects (not via "Become Display"): their tank stays on the map, becomes damage-immune, remains stationary but keeps physics/collision (can be pushed/blocks movement), and is removed after 10 minutes without reconnect (D27).
- No spectator role in this version — only `player` and `display` (D30).
- Target network condition: weak 4G, including scenarios where multiple devices share one mobile hotspot connection (D19).
- Smoothness priority: client-side prediction (phone predicts its own movement locally) + interpolation/extrapolation on the display (smooth rendering between snapshots) + server reconciliation — rather than rewinding hit detection (D26). Simulation tick rate and snapshot rate stay the same as current `/ws` defaults (60Hz sim / 50Hz snapshot) unless testing later shows otherwise.
- Must prevent duplicate connections: one identity cannot hold two slots in the same room (D21).
- Room code: short, easy to type by hand, not primarily QR-dependent (D22) — same style as existing room codes unless repo inspection shows a reason to change.
- No wake lock, no vibration feedback in this version (D24).
- Controller orientation: unchanged from existing `TouchControls` implementation (D25).
- TV Samsung real user-agent is unknown. Spec and implementation must proceed on the **safe-assumption baseline**: old Tizen WebKit, limited ES2020+ support, no guaranteed `BarcodeDetector`, slow Canvas 2D, possibly unstable WebSocket reconnect behavior — and this assumption must be explicitly flagged in code comments / README as **unverified, needs real-device testing before release** (D31).
- UI/UX details (lobby visual design, results screen content, branding, language) are explicitly **out of scope** for this spec — implement minimum functional requirements only, defer visual design to a separate pass (D28).
- Testing devices and deployment infrastructure already exist and are not part of this spec (D29).

## 4. Final System Architecture
Single WebSocket backend (extended `server.ts`), one room model with two connection roles:

```
                    ┌─────────────────────┐
                    │   server.ts (/ws)    │
                    │  ServerRoom (role-   │
                    │  aware), stepWorld   │
                    │  @ 60Hz, snapshot    │
                    │  broadcast @ 50Hz    │
                    └──────────┬───────────┘
                 ┌─────────────┼─────────────────┐
                 │                               │
        role: 'display' (1 max)          role: 'player' (max 10)
        - no tank, no input                - has tank
        - receives snapshots only          - sends input, receives snapshots
        - reconnect via display token      - first joiner = adminHost
```

## 5. Connection Roles
- `display`: created via `royale:create_display`. Never assigned a tank, color, or `isHost`. Exactly one per room. Holds a persistent reconnect token in `localStorage`.
- `player`: created via existing `room:create`/`room:join` flow (extended with room-type/`royale` flag). First player to join becomes `adminHost`. Subsequent players are ordinary players.

## 6. Backend Responsibilities (server.ts extensions)
- Add `role: 'player' | 'display'` to the connection/room-member model (`RoomPlayerInfo`/`ConnectedClient` equivalent).
- Add new message type `royale:create_display` (and matching `royale:display_reconnect` using the stored token) — must never trigger the existing `room:create` tank/color/host-assignment logic.
- Enforce: exactly one `display` connection per room (reject a second display attempt with a clear error, unless it is a reconnect with valid token).
- Enforce: max 10 `player` connections per room (raise `MAX_ONLINE_PLAYERS` logic specifically for Royale rooms to 10, independent from legacy `/ws` room limits if those must remain at 8).
- Extend host-migration logic (`removeClientFromRoom()`) to explicitly skip `display` role connections when picking the next host.
- Implement "Become Display" message: any connected player can send it; server removes their tank from the simulation immediately (same code path as a player leaving, but without closing their connection — their role switches from `player` to `display` only if no display is currently active, otherwise reject), and permanently disallows that connection from switching back to `player` for the match.
- Implement disconnect-vs-leave distinction for players: an abrupt disconnect (not an explicit leave or "Become Display") should NOT immediately remove the tank. Instead mark tank state as `disabled` (damage-immune, no movement, retains physics/collision) and start a 10-minute removal timer; cancel the timer and restore the tank to normal state on reconnect with the same identity/token.
- Implement duplicate-connection prevention: reject a second connection using the same player identity/token in the same room.
- Implement room-code generation reused/adjusted to remain short and easy to type (verify current implementation in `rooms.ts`/`server.ts` and reuse if adequate).
- Implement 5-minute room-closure timer when zero players remain but display is still connected.
- Implement kick: Host-only message to forcibly disconnect a target player connection.

## 7. Room Lifecycle
1. Display device opens Royale, sends `royale:create_display` → server creates empty room, returns room code + display reconnect token.
2. First phone joins with room code/QR → becomes `player`, automatically `adminHost`.
3. Further phones join as `player` (up to 10 total).
4. Host configures mode/map, starts match.
5. During match: input flows from players → server simulation → snapshots to all connections (players + display).
6. Handling events: player disconnect (tank disabled, 10-min timer), "Become Display" (tank removed immediately, role locked to display), display disconnect (match continues, "Become Display" button shown to all players), all players leave (5-min display-only grace then close).

## 8. Player Lifecycle
Join → assigned tank/color → (optionally) becomes Host if first → plays → on abrupt disconnect: tank disabled/immune 10 min then removed → on explicit "Become Display": tank removed immediately, role permanently switched to display → on explicit leave: tank removed, slot freed.

## 9. Permission Model
- `display`: view-only, no commands except reconnect.
- `player` (non-host): move/fire own tank, change own name/skin pre-match, send "Become Display".
- `adminHost` (always a `player`): all of the above, plus change mode/map/settings, start match, kick a player, restart/rematch. Host permissions transfer automatically on host disconnect to next connected player by join order; never to `display`.

## 10. Networking Protocol
- Transport: existing WebSocket (`/ws`), extended, not a new endpoint.
- New message types needed (exact schema to be finalized against current `ClientMessage`/`ServerMessage` unions in `gameTypes.ts`):
  - `royale:create_display` (client→server)
  - `royale:display_reconnect` { token } (client→server)
  - `royale:become_display` (client→server)
  - `royale:kick` { targetPlayerId } (client→server, host-only)
  - Server broadcasts: existing `world:snapshot` unchanged; extend room-state broadcast to include `role` per connection and `displayConnected: boolean`.
- Reconnect: players use existing identity/reconnect mechanism (verify in repo); display uses new 256-bit token pattern copied from `src/p2p/rooms.ts`, stored in TV `localStorage`.
- Tick/snapshot rate: unchanged (60Hz sim / 50Hz snapshot) pending real-device testing.
- Smoothness strategy: client-side prediction on player input, interpolation/extrapolation on the rendering client (especially display), server reconciliation on mismatch — implemented as an enhancement layer on top of existing `createWorld`/`stepWorld`, not a rewrite.

## 11. Message Schemas
*(Coding agent must derive exact TypeScript interfaces from current `gameTypes.ts` `ClientMessage`/`ServerMessage` unions — do not invent a parallel type system. Add the new message types listed in Section 10 as additional union members, following existing naming/structure conventions in that file.)*

## 12. Simulation Architecture
- Reuse `createWorld()`/`stepWorld()` unchanged for core physics.
- Add `disabled: boolean` (or equivalent) flag to tank/player state: when true, tank ignores damage, ignores movement input, but remains part of collision detection.
- Add removal timer logic (10 minutes) tied to this disabled state, server-side, per player slot.
- No bot/AI takeover logic needed (ruled out by D17/D27 — only "disabled-in-place" and "immediate removal" paths exist).

## 13. Display Client Architecture (TV-first, also supports laptop)
- New dedicated screen/route, separate from `App.tsx`'s existing ScreenMode state machine (per D4's separation requirement) — exact routing mechanism (query param vs. path) left to coding agent's judgment based on current `App.tsx` structure.
- Reuses `QrCodeSvg.tsx` for room code/QR.
- Screens needed: waiting room (room code, QR, connected player list, branding minimal), room config view (read-only reflection of host's settings), gameplay render (no joystick/buttons), results (minimal — ranking only, per D28 scope).
- Performance baseline: assume old Tizen WebKit limitations (per D31) — avoid relying on unverified modern APIs, keep Canvas rendering path as lightweight as current renderer allows, add this assumption as a prominent code comment and in the project README/changelog flagged for real-device verification before release.
- Implements display reconnect token flow (store in `localStorage`, auto-rejoin same room on reload).

## 14. Mobile Controller Architecture
- Reuses existing `TouchControls.tsx` as-is unless repo inspection (to be done by coding agent before implementation) shows it's too tightly coupled to `App.tsx` state to reuse directly — in that case, refactor minimally to decouple, do not rewrite from scratch.
- Reuses `QrScannerModal.tsx` for joining via QR.
- Adds UI: "Become Display" button, visible whenever no display is currently connected, with a clear confirmation (since it is irreversible for that player per D32).
- No wake lock, no vibration (per D24).
- Orientation unchanged from current implementation (per D25).

## 15. UI/UX Requirements
Out of scope for this spec (per D28) beyond the minimum functional screens listed in Sections 13–14. Visual design to be addressed separately.

## 16. Security Requirements
- Server validates all role assignments — client cannot self-declare `isHost` or bypass `royale:create_display`'s no-tank/no-host guarantee.
- Duplicate-connection prevention per identity/token (D21).
- Host-only authorization check server-side for kick and settings-change messages (never trust client-side UI gating alone).
- Room codes short/typable (D22) — acceptable security tradeoff explicitly accepted by project owner; no additional hardening requested.

## 17. Reconnection and Failure Handling
- Player abrupt disconnect: tank disabled in place, 10-min timer, restorable on reconnect (D27).
- Player explicit "Become Display": tank removed immediately, irreversible role switch (D17, D32).
- Display disconnect: match continues uninterrupted; "Become Display" offered to all players; original display can also reconnect via token within no fixed limit (not specified — treat as indefinite until superseded by another player claiming display, or until room closes).
- All-players-leave: 5-minute grace period on display-only room before closing (D15).
- Host disconnect: auto-migrate per D8.

## 18. Compatibility Requirements
Solo, Duel2P, and existing `/ws` Local/Online mode must remain fully functional and untouched by these changes, verified by existing tests/manual check before merge. `/p2p` mode and all its files are deliberately removed (D2) — this is a breaking removal, not a compatibility requirement.

## 19. File-Level Implementation Plan
*(Coding agent must verify current file contents before executing — list below reflects interview findings, not guaranteed current state)*
- **Modify:** `server.ts` (role field, new message handlers, host-migration skip-display logic, disabled-tank timer, kick, duplicate-connection check, display token reconnect)
- **Modify:** `src/shared/gameTypes.ts` (new message types, `role` field, `disabled` tank state field)
- **Modify:** `src/shared/tankEngine.ts` / `stepWorld` (respect `disabled` flag: no damage, no movement, retain collision)
- **Modify:** `src/App.tsx` (new Royale entry point/routing, remove all `/p2p` mode references)
- **New:** Royale display screen component(s) (waiting room, config view, gameplay render wrapper, results)
- **New or modified:** Royale controller screen (join flow, reuse `TouchControls.tsx`, add "Become Display" button)
- **Reuse unchanged:** `QrCodeSvg.tsx`, `QrScannerModal.tsx`
- **Delete:** `src/p2p/*` (including `HostSimulation.ts`, `protocol.ts`, `Peer.ts`, `frames.ts`, `rooms.ts` — note: the 256-bit token *pattern* from `rooms.ts` should be reused/ported before deletion, not deleted first), `src/components/P2PLobby.tsx`, and all `/p2p`-related state/routes in `App.tsx`.

## 20. Testing Strategy
Owner has existing devices and will handle real-device testing (per D29, out of spec scope). Coding agent should still add/update automated tests for: role assignment correctness (display never gets tank/host), host-migration skip-display logic, disabled-tank timer behavior, duplicate-connection rejection, kick authorization check.

## 21. Acceptance Criteria
- A display device can create a Royale room and never occupies a player/tank/host slot.
- Up to 10 phones can join as players; first joiner is Host.
- Host disconnecting mid-match transfers host to next player automatically; display is never selected as host.
- A player's tank disabled by disconnect cannot deal or take damage, stays in place, retains collision, and is removed after exactly 10 minutes without reconnect.
- A player choosing "Become Display" has their tank removed immediately and cannot return to player role in that match.
- Display disconnecting does not pause the match; any player can claim display role via UI.
- Room with zero players but active display closes automatically after 5 minutes.
- Solo, Duel2P, and legacy `/ws` Local/Online modes pass existing functionality checks unchanged.
- All `/p2p` code and UI entry points are removed with no dangling references.

## 22. Migration and Backward Compatibility
No migration needed for existing saved data (none identified). `/p2p` removal is a clean deletion, not a deprecation path — no fallback required per D2.

## 23. Deployment Instructions
Existing deployment infrastructure already in place (per D29) — not covered by this spec.

## 24. Explicit Exclusions
- No offline/no-infrastructure mode of any kind.
- No spectator role.
- No bot/AI takeover of disconnected tanks.
- No wake lock, no vibration feedback.
- No UI/visual design decisions (lobby look, results screen content, branding, language selection).
- No rewrite of `createWorld`/`stepWorld` core physics — only additive `disabled`-state handling.
- No reintroduction of ESP32, laptop-as-dedicated-server, or P2P/WebRTC architectures.

## 25. Final Verification Checklist (for the coding agent before declaring done)
- [ ] Confirmed via actual repository inspection (not assumption) the current contents of every file listed in Section 19 before modifying.
- [ ] Verified `TouchControls.tsx` coupling to `App.tsx` state before deciding reuse-as-is vs. refactor.
- [ ] Verified current room-code generation scheme meets "short, easy to type" requirement before reusing or changing it.
- [ ] Confirmed `/p2p` token pattern ported to display-reconnect token before deleting `src/p2p/rooms.ts`.
- [ ] All acceptance criteria in Section 21 manually or automatically verified.
- [ ] No dangling `/p2p` references remain anywhere in `App.tsx` or elsewhere.
- [ ] Legacy modes (Solo, Duel2P, `/ws` Local/Online) confirmed still working after changes.
