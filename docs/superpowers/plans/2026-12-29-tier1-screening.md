# Tier-1 Six-Input Screening Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans to implement this plan
> task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a deployable Tier-1 six-input screening mode plus a zero-dep lint, without
changing `data/factors.json` placeholders or adding npm dependencies.

**Architecture:** Pure surrogate function `screenTier1()` in the existing pure-JS engine,
fed by placeholder constants in a new `data/tier1.json`; a new UI card + SVG chart in the
vanilla app; build/lint/CI updated to stay offline and self-contained.

**Tech Stack:** Vanilla JS (ES modules), Node 22 `node:test`/`node:assert/strict`, zero npm deps.

**Spec:** `docs/superpowers/specs/2026-12-29-tier1-screening-design.md`

## Global Constraints
- Zero external dependencies: no `npm install`, no `dependencies`/`devDependencies`, no bundlers, no `node_modules`.
- Do not change numeric placeholder values in `data/factors.json`.
- Tier-1 surrogate constants go in `data/tier1.json`, all labelled `DRAFT-PLACEHOLDER`.
- `dist/calculator.html` must open on `file://` with no `<script type="module">` and no external `<script src=...>`.
- GitHub account username is `elsenchai` (replace the `<your-username>` placeholder).
- `npm test`, `npm run lint`, and `npm run build` must all exit 0.

## Review Focus
- Origin shares that sum to zero (or contain negative/`NaN`) must throw, not divide by zero.
- A `NaN` headcount or duration must throw (fail-closed), not silently produce `NaN` totals.
- A prototype key as `hostRegion`/`budgetTier`/`interactionLevel` (e.g. `toString`) must throw.
- All Tier-1 DOM IDs must match `index.html` (checked by `lint.mjs`).
- `build.mjs` must reject a malformed `data/tier1.json` rather than emit a broken bundle.

---

### Task 1: `data/tier1.json` + schema test

**Files:**
- Create: `data/tier1.json`
- Test: `tests/tier1.test.js`

**Interfaces:**
- Produces: a JSON document with `schemaVersion` (string), `status` (string), `regions`,
  `hostRegions`, `budgetTiers`, `interactionLevels` (objects), and `constants` (object).
  Region entries have `label` (string), `avgRoundTripKm` (finite ≥ 0), `flightShare` (finite 0–1).
  `hostRegions` entries have `label`, `gridKgCO2ePerKwh` (finite ≥ 0). `budgetTiers` entries have
  `label`, `cateringMultiplier`, `hotelMultiplier`. `interactionLevels` entries have `label`,
  `virtualShare` (finite 0–1).

- [ ] **Step 1:** Write `tests/tier1.test.js` with a schema test that reads `../data/tier1.json`
      and asserts the shape above (every region/host/budget/interaction entry has the required
      fields and finite non-negative numeric ranges, `status === 'DRAFT-PLACEHOLDER'`).

- [ ] **Step 2:** Run `node --test tests/tier1.test.js`; confirm it FAILS (file missing).

- [ ] **Step 3:** Create `data/tier1.json` with placeholder constants (regions
      `local/regional/intercontinental`, host regions `asia/europe/northAmerica/other`, budget
      tiers `economy/standard/premium`, interaction `inPerson/hybrid/mostlyVirtual`, and constants
      `railKgCO2ePerPkm`, `radiativeForcingMultiplier`, `multiPurposeTripAttribution`,
      `venueKwhPerAttendeeDay`, `mealsPerAttendeeDay`, `materialsKgCO2ePerAttendee`,
      `digitalKgCO2ePerAttendeeDay`, `presentationRate`).

- [ ] **Step 4:** Run `node --test tests/tier1.test.js`; confirm PASS.

- [ ] **Step 5:** Commit.

### Task 2: `screenTier1()` engine function

**Files:**
- Modify: `src/engine.js`
- Test: `tests/tier1.test.js`

**Interfaces:**
- Consumes: `factorSet` (from `data/factors.json`) with factors `flight_economy_pkm`,
  `hotel_night`, `catering_meal_standard`; `tier1` (from Task 1).
- Produces: `screenTier1(input, factorSet, tier1) -> report`
  `input = { headcount:number, durationDays:number, hostRegion:string, budgetTier:string,
  interactionLevel:string, originShares:{local:number, regional:number, intercontinental:number} }`
  `report.results = { totalKgCO2e, totalTonnesCO2e, kgCO2ePerParticipantDay,
  kgCO2ePerPresentation, byScope:{1,2,3}, byCategory:{transport,accommodation,venue,catering,
  materials,digital}, attribution:{organiser,delegate}, equity:{virtualShare,
  intercontinentalShare, inPersonDelegates, virtualDelegates} }`

- [ ] **Step 1:** Write failing tests:
  - parity: input `{headcount:100, durationDays:3, hostRegion:'asia', budgetTier:'standard',
    interactionLevel:'inPerson', originShares:{local:0.2, regional:0.3, intercontinental:0.5}}`
    → `totalKgCO2e === 144702`, `totalTonnesCO2e === 144.702`,
    `byScope` deepEqual `{1:0, 2:1500, 3:143202}`,
    `attribution` deepEqual `{organiser:3750, delegate:140952}`,
    `byCategory.transport === 135952`, `byCategory.accommodation === 5000`,
    `kgCO2ePerParticipantDay === 482.34`, `kgCO2ePerPresentation === 4823.4`.
  - fail-closed: throws for headcount `0`/`NaN`/`1.5`; duration `0`/`NaN`; unknown hostRegion
    (`'mars'`), budgetTier, interactionLevel; `originShares` with a negative value, a `NaN` value,
    or all-zero; prototype key `hostRegion:'toString'`.

- [ ] **Step 2:** Run `node --test tests/tier1.test.js`; confirm FAIL (function missing).

- [ ] **Step 3:** Implement `screenTier1` in `src/engine.js` (fail-closed; `Object.hasOwn` for
      enum lookups; `Object.create(null)` for category/attribution accumulators; normalize origin
      shares by their sum; `round()` to 4 dp as elsewhere).

- [ ] **Step 4:** Run `node --test tests/`; confirm all PASS (existing + new).

- [ ] **Step 5:** Commit.

### Task 3: Tier-1 UI (index.html + app.js)

**Files:**
- Modify: `index.html`, `src/app.js`

**Interfaces:**
- Consumes: `screenTier1` from `./engine.js`; `data/tier1.json` fetched as `./data/tier1.json`.

- [ ] **Step 1:** In `index.html`, add a tab bar ("Tier 1 — Quick Screening" / "Tier 2 — Detailed"),
      a `#tier1-card` form (inputs `t1-headcount`, `t1-duration`, `t1-host`, `t1-budget`,
      `t1-interaction`, `t1-origin-local`, `t1-origin-regional`, `t1-origin-intercontinental`,
      button `t1-run-btn`), and a `#tier1-report` results panel (ids: `t1-stat-tonnes`,
      `t1-stat-intensity`, `t1-stat-presentation`, `t1-attribution`, `t1-scope-chart`,
      `t1-category-chart`, `t1-equity`).

- [ ] **Step 2:** In `src/app.js`, fetch and store `tier1`, populate the three selects, wire the
      submit handler to build `input`, call `screenTier1`, and render totals/intensity/
      attribution/equity plus two inline-SVG bar charts (scope and category) into the report.

- [ ] **Step 3:** Run `npm run lint`; confirm PASS (DOM-ID cross-check passes).

- [ ] **Step 4:** Run `npm run build` and open `dist/calculator.html`; confirm Tier-1 form
      renders and a sample screening shows a non-zero report.

- [ ] **Step 5:** Commit.

### Task 4: build.mjs + lint.mjs + package.json + ci.yml

**Files:**
- Modify: `build.mjs`, `package.json`, `.github/workflows/ci.yml`
- Create: `lint.mjs`

- [ ] **Step 1:** In `build.mjs`, read/validate/inline `data/tier1.json` (add a `validateTier1`
      that rejects malformed docs), extend the inline `fetch` override to also serve
      `./data/tier1.json`, and embed it as `<script type="application/json" id="embedded-tier1">`.

- [ ] **Step 2:** Create `lint.mjs`: `node --check` each `src/*.js`, `build.mjs`, `lint.mjs`,
      `tests/*.js`; JSON.parse both data files; cross-check every `getElementById('...')` in
      `src/app.js` has a matching `id="..."` in `index.html`; exit 1 with a clear message on failure.

- [ ] **Step 3:** In `package.json`, set `test` to `node --test tests/` and add
      `"lint": "node lint.mjs"`.

- [ ] **Step 4:** In `.github/workflows/ci.yml`, add a `Run lint` step (`run: npm run lint`)
      between test and build.

- [ ] **Step 5:** Run `npm run lint`, `npm test`, `npm run build`; confirm all exit 0. Commit.

### Task 5: README + real account + final build/verify

**Files:**
- Modify: `README.md`

- [ ] **Step 1:** Update README: describe Tier-1 vs Tier-2, document `npm run lint`, replace the
      GitHub Pages/badge URLs with `elsenchai` (no `<your-username>`), keep placeholder-factor notice.

- [ ] **Step 2:** Run `npm test && npm run lint && npm run build`; confirm all green and
      `dist/calculator.html` has no `<script type="module">` / external `<script src=...>`.

- [ ] **Step 3:** Commit.
