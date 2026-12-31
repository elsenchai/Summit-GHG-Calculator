# Tier-1 Six-Input Screening Mode — Design

## Intent
Extend the Summit GHG Calculator with the RO4 "Tier 1 low-data screening" mode from the
Master's project (Chai Haw Energy Project): estimate a conference's GHG footprint from six
upfront inputs, while keeping the existing activity calculator as "Tier 2 — Detailed".

## Goals
- Tier-1 six-input screening: (1) expected headcount, (2) regional origin shares,
  (3) duration (days), (4) host region, (5) budget tier, (6) target interaction level.
- Outputs: total `tCO2e`, `kgCO2e/participant-day`, `kgCO2e/presentation`,
  organiser-controlled vs delegate-induced (`Eorg`/`Edel`) attribution, Scope 1/2/3 split,
  per-category split, and an equity/accessibility readout.
- Inline-SVG scope/category breakdown chart.
- Zero external dependencies; still offline (`file://`) and GitHub Pages deployable.
- A zero-dependency `npm run lint` wired into CI, so the CI lint step stops failing.

## Non-goals
- No IndexedDB, no forecasting, no full MILP optimiser (that is a separate Python deliverable).
- Do not change `data/factors.json` numeric placeholder values.
- No new npm dependencies.

## Approaches
- **A (chosen):** pure in-browser surrogate model — `screenTier1()` computes estimates
  directly from the six inputs using placeholder surrogate constants in a new
  `data/tier1.json`. Consistent with the existing pure-JS engine and offline build.
- **B (rejected):** pre-computed phase diagrams from the MILP — depends on the not-yet-built
  Python deliverable.
- **C (rejected):** auto-populate Tier-2 rows from the inputs — adds no low-data value.

## Design
- New pure function `screenTier1(input, factorSet, tier1)` in `src/engine.js`; fail-closed
  validation mirroring `calculateSummitGHG` (`Object.hasOwn`, `Object.create(null)`,
  finite/non-negative checks, positive-integer checks).
- New `data/tier1.json` holds surrogate constants (region round-trip distance + flight share,
  host-region grid factor, budget multipliers, interaction virtual share, and misc constants).
  Every value is `DRAFT-PLACEHOLDER`.
- Emission model:
  - Transport (Edel, Scope 3) = Σᵣ delegatesᵣ · distanceᵣ · (flightShareᵣ·flightEF·RF + groundShareᵣ·railEF) · α
  - Accommodation (Edel, Scope 3) = inPerson · nights · hotelEF · hotelMultiplier
  - Venue energy (Eorg, Scope 2) = inPerson · duration · venueKwhPerAttendeeDay · gridFactor
  - Catering (Eorg, Scope 3) = inPerson · duration · mealsPerDay · mealEF · cateringMultiplier
  - Materials (Eorg, Scope 3) = inPerson · materialsKgCO2ePerAttendee
  - Digital ICT (Eorg, Scope 2) = virtual · duration · digitalKgCO2ePerAttendeeDay
  - Scope 1 = 0 (no on-site fuel modelled).
- UI: a "Tier 1 — Quick Screening" card (six-input form) and a results panel; a tab switch
  toggles it against the existing "Tier 2 — Detailed" activity calculator.
- `build.mjs` inlines both `data/factors.json` and `data/tier1.json` for offline use.
- `lint.mjs` (zero-dep) syntax-checks all JS/MJS, validates both JSON files, and cross-checks
  DOM IDs between `index.html` and `src/app.js`.
