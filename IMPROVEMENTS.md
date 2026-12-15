# Improvements contributed from the Shadow-lab228 fork

A set of small, independent pull requests against `main`. Each PR is
self-contained, keeps the game runnable on its own, and changes no
gameplay, visuals, balance, car stats, or content — correctness,
performance headroom, robustness and testability only. They can be
reviewed and merged in any order; if two PRs touch neighbouring lines
of the `main.js` import block, the conflict is mechanical (keep both
import lines).

## What was already fixed upstream (baseline audit — no action taken)

Before changing anything, the current code was audited against the
M1 notes in `ARCHITECTURE.md`. Already fixed by the author, verified
in the current tree, deliberately **not** re-touched:

- Winner bug — `buildMultiplayerStandings()` includes the local
  player's real `finishTime`; finished racers sort by it.
- Remote interpolation — per-racer snapshot buffer, renders at
  now − 90 ms with lerp + smoothing fallback.
- Traffic draw calls — geometry merging + LOD proxies in
  `trafficAssets.js`.
- Hidden-tab pause — `visibilitychange` handler stops the loop.
- Graphics presets scale the world (`trafficRatio`, `drawDistance`,
  `foliageRatio`, `shadowMapSize`, `lodDistanceScale`).

## The pull requests

### 1. Synchronised multiplayer countdown (`startAt`)
The host delayed only *itself* by half the measured RTT while guests
started their countdown on message receipt, so start times still
skewed by each guest's processing/frame timing. The `start` broadcast
now carries a shared `startAt` wall-clock timestamp
(`Date.now() + 2000 ms`); host and guests all begin the countdown at
that moment. Backwards compatible: no `startAt` → previous behaviour
(guest starts on receipt, host uses the half-RTT delay). Includes
`node:test` coverage for the delay helper and the broadcast stamping.

### 2. Vendored runtime dependencies (no more CDN)
`index.html` loaded Three.js 0.165.0 and PeerJS 1.5.4 from unpkg at
page load — no offline start, and a CDN outage broke the game. The
exact pinned builds are vendored under `vendor/` (only the 11 addons
the game imports, plus their 6 transitive dependencies; SHA-256
hashes and provenance in `vendor/README.md`). Verified by a headless
load with **all** non-localhost requests blocked: zero external
requests attempted, zero console/page errors, lobby fully renders.

### 3. Optional TURN server configuration
`MultiplayerClient._getPeerConfig()` was STUN-only; some NAT/firewall
combinations can never connect that way. An exported `TURN_SERVERS`
array (empty by default) is appended to the ICE servers when filled
in. Empty = byte-identical config to before.

### 4. `main.js` structure pass (3,497 → 3,308 lines)
Four verbatim extractions into modules, zero behaviour change, each
its own commit: traffic spawn/collision logic → `src/game/traffic.js`,
standings ordering → `src/core/standings.js`, touch-control wiring →
`src/game/input.js` (factory), minimap radar renderer →
`src/game/minimap.js`. Includes unit tests for the traffic and input
modules. The remaining monolith (race loop, physics, garage) was
deliberately left alone — extracting it safely needs a shared-state
design the codebase doesn't have yet, and a big-bang refactor would
risk the game feel.

### 5. Test suite (`npm test`)
The repo had no automated tests. Adds zero-dependency `node:test`
suites for standings ordering (including the M7 winner-bug
regression), room-code generation + the default PeerJS config,
spline/biome math over a 40 km sweep, and car-roster integrity
(including "every car's model file exists"). 22 tests.
Note: no GitHub Actions workflow is included on purpose — the fork
owner is reserving their Actions quota for other projects. The suite
runs anywhere with `npm test`; adding a workflow later is trivial.

### 6. Draco model optimisation — plus a loader bug it exposed
Running the repo's own `scripts/optimize-models.mjs` pipeline
(Draco + WebP) shrinks all 28 GLBs from 10,928,352 → 8,419,604 bytes
(**−23.0 %**); every output passes `gltf-transform inspect`.
**However**, verification caught a real bug first: `birdAsset.js` was
the only one of the ten GLTF-loading modules without a `DRACOLoader`,
so Draco-compressed `Parrot.glb`/`Stork.glb` failed with
"No DRACOLoader instance provided". That one-line-pattern fix is the
first commit of the PR; with it, a headless load using the optimised
models is error-free.

## Community feedback pass

- **GitHub:** the upstream repo has **zero issues and zero pull
  requests** (checked via the API), so there was nothing to triage
  there.
- **LinkedIn:** the launch post shows 48 comments, but LinkedIn puts
  comment threads behind its sign-in wall; they could not be read
  from this environment. **Still open:** if specific commenter points
  exist (bug reports, performance complaints), they were not
  reachable here and have not been acted on. The verifiable
  complaint-history — the M1 root-cause list in `ARCHITECTURE.md` —
  was re-checked item by item (see "already fixed" above).
- **Raised in the owner's post text, deliberately NOT built:**
  police chases, leaderboards, additional cars. Each is a new game
  mode or content/licensing decision (leaderboards also need a
  backend, which breaks the serverless design) — they belong to the
  owner, not to a drive-by improvement pass. Listed here so the
  decision is explicit.

## Audit notes (no code changed for these)

- `ROADMAP.md` M8 describes 4 rider characters; the current code and
  lobby UI ship 2 (Marco, Elena). Documentation appears stale
  relative to the later restore/cleanup commits — owner's call.
- A guest that somehow received two `start` broadcasts would schedule
  two countdowns; the host UI already prevents double-starts, and
  `startRace` fully resets state, so this was left as-is rather than
  adding unrequested behaviour.

## ⚠ No LICENSE file

The repository invites forks and PRs but contains **no LICENSE file
for the code** (assets are credited in `ASSETS_CREDITS.md`). Legally
that leaves the code all-rights-reserved by default. Adding one
(e.g. MIT, matching Three.js/PeerJS) is a one-file change only the
owner can make — recommended before encouraging outside contributions.

## Verification performed (all local, no CI)

- Every branch: `node --check` on all touched files.
- Per-branch headless Chromium loads (SwiftShader WebGL): lobby
  renders, render loop advances, car roster populates, zero console
  errors / page errors / failed requests.
- All branches merged into a scratch integration tree: **42/42 tests
  pass** (`npm test` plus the branch suites), and a fully offline
  load check passes with every improvement combined.
