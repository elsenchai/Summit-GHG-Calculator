# Summit GHG Calculator
### ▶ [**Open Calculator**](https://elsenchai.github.io/Summit-GHG-Calculator-live/)

Estimate greenhouse-gas emissions for conferences and events — or for a Malaysian SME's Scope 1 and 2 operations — in your browser, with no install and no sign-in.

**Three modes**

- **Tier 1 — Quick Screening:** six low-data inputs (expected headcount, regional origin shares, duration, host region, budget tier, target interaction) → total `tCO2e`, `kgCO2e` per participant-day and per presentation, organiser-controlled vs delegate-induced split, scope/category breakdown, and an equity readout. Includes CSV export, a shareable link, and print-to-PDF.
- **Tier 2 — Detailed:** add individual event activity rows (flights, electricity, hotel nights, meals, waste) for a granular inventory, with JSON/CSV export and print-to-PDF.
- **SEDG — SME Scope 1 & 2:** an organisational inventory following the live SEDG GHG calculator: stationary and mobile fuel combustion, purchased electricity from Malaysia's grids, optional revenue intensity, and an interactive annual report. Supports CSV, JSON and print-to-PDF exports.

**Prefer offline?** [**Download calculator.html**](https://github.com/elsenchai/Summit-GHG-Calculator-live/releases/latest/download/calculator.html) and double-click it. One self-contained file — no Node, no server, no `file://` setup.

> **Status:** `v2.1.0`. Tier 1 and Tier 2 still use **placeholder** emission factors (`DRAFT-PLACEHOLDER-2026`) and **placeholder** Tier-1 surrogate constants (`DRAFT-PLACEHOLDER`). Replace them with supervisor-approved values before academic or reporting use. The SEDG mode uses reference values observed from the live SEDG calculator on **2027-01-01**; read [SEDG reference data and differences](#sedg-reference-data-and-differences) before using it for formal reporting. This project is independent and is not affiliated with or endorsed by Capital Markets Malaysia.

## Why it is shaped this way

- **Private by design** — all calculations and exports run locally in your browser; nothing is uploaded.
- **Zero dependencies** — no framework, no analytics, no login; the offline build is a single HTML document.
- **Deterministic and tested** — every figure comes from pure functions covered by native Node tests.
- **Transparent about sources** — SEDG factors, reporting years and the live-vs-guide differences are stored alongside the dataset in `data/sedg.json` and documented below.
- **Fail-closed** — invalid values, unknown factors/units/regions, over-limit rows and malformed datasets are rejected instead of silently producing numbers.

## SEDG reference data and differences

The SEDG mode follows the live [Capital Markets Malaysia SEDG GHG Emissions Calculator](https://www.capitalmarketsmalaysia.com/sedg-ghg-calculator/calculator.php). It is an activity-based Scope 1 and Scope 2 calculator. It does **not** cover Scope 3, fugitive refrigerant losses, process emissions, or purchased steam, heat and cooling. The live tool's Scope 1 and 2 form is the reference.

What was captured and checked on **2027-01-01**:

- **Overview options:** all 22 industries, 6 company-size bands and 9 company-revenue bands.
- **Scope 1:** 11 stationary fuels and 8 mobile fuels, with 52 and 24 fuel/unit combinations respectively. Every combination was run through the live calculator and matched the embedded live factor table exactly.
- **Scope 2:** Peninsular Malaysia (TNB) `0.760`, Sabah (SESB) `0.545`, Sarawak (Sarawak Energy) `0.206`, and Kulim Hi-Tech Park `0.540` tCO2e/MWh. The live tool converts input in kWh or MWh to these MWh factors.
- **Reporting years:** the live tool accepts **2023, 2024 and 2025**.
- **Row limits:** 5 stationary fuels, 7 mobile fuels and 4 electricity regions.
- **Intensity:** optional annual revenue in RM; output is tCO2e per RM million of revenue.

Differences from the July 2025 User Guide (the PDF supplied with the reference task):

| Item | July 2025 User Guide | Live calculator (observed 2027-01-01) | Value used here |
| :--- | :--- | :--- | :--- |
| Reporting years | 2022–2024 | 2023–2025 | **2023–2025** |
| Peninsular Malaysia grid factor | 0.774 tCO2e/MWh | 0.760 tCO2e/MWh | **0.760** |
| Sabah grid factor | 0.525 tCO2e/MWh | 0.545 tCO2e/MWh | **0.545** |
| Sarawak grid factor | 0.199 tCO2e/MWh | 0.206 tCO2e/MWh | **0.206** |
| Kulim Hi-Tech Park grid factor | 0.540 tCO2e/MWh | 0.540 tCO2e/MWh | **0.540** |

Other implementation notes:

- The live site's current fuel/unit table is reproduced in full, including units not listed in the guide and some uncommon combinations that look anomalous (for example residual fuel oil in GJ and biodiesel B100 in litres). Check `data/sedg.json` before relying on those less-common units.
- The live backend stores entered activity quantities and revenue to **two decimal places**. This calculator retains the precision you enter instead of rounding it, so values agree with the live tool for inputs with up to two decimals; inputs with more decimals can differ slightly.
- The live site asks for industry, company size and company revenue as required anonymous tracking fields. Here they are **optional metadata**: they appear in exports but never affect a calculation.
- The live site's embedded factor script includes 28 refrigerants, but the live Scope 1 form exposes no refrigerant inputs. They are therefore excluded, consistent with the User Guide's exclusion of fugitive emissions.
- The live site labels a Scope 2 breakdown for steam/heat/cooling, but its live form has no such inputs and the value is always zero. This calculator covers purchased electricity only.
- Report exports here are **CSV, JSON and print-to-PDF**. There is no native `.xlsx` export; the CSV is structured for opening in Excel.

## Smoke-test inputs and expected results

<details>
<summary><strong>Tier 1 — Quick Screening</strong></summary>

| Field | Value |
| :--- | :--- |
| Expected headcount | `100` |
| Duration (days) | `3` |
| Host region | `Asia` |
| Budget tier | `Standard` |
| Target interaction | `Fully in-person` |
| Origin shares (%) | Local `20` / Regional `30` / Intercontinental `50` |
| **Expected total** | **`144.702 tCO2e`** (`482.34 kg / participant-day`, `4823.4 kg / presentation`) |
| **Expected scope split (kg)** | Scope 1: `0` / Scope 2: `1500` / Scope 3: `143202` |

</details>

<details>
<summary><strong>Tier 2 — Detailed</strong></summary>

| Field | Value |
| :--- | :--- |
| Attendees | `100` |
| Venue Grid Electricity (`kWh`) | `1000` |
| Attendee Flights, Economy (`passenger-km`) | `20000` |
| **Expected total** | **`3.5 tCO2e`** (`35 kg / attendee`) |
| **Expected scope split (kg)** | Scope 1: `0` / Scope 2: `500` / Scope 3: `3000` |

</details>

<details>
<summary><strong>SEDG — organisational Scope 1 &amp; 2</strong></summary>

Profile fields are optional and do not affect the result. Leave 2025 quantities and revenue blank.

| Input | Unit | 2023 | 2024 | 2025 |
| :--- | :--- | ---: | ---: | ---: |
| Stationary: Diesel | litres | 1000 | 2000 | — |
| Mobile: Gasoline (Petrol) | litres | — | 500 | — |
| Electricity: Peninsular Malaysia (Tenaga Nasional) | kWh | 10000 | — | — |
| Revenue | RM | 1,000,000 | 2,000,000 | — |

| Expected result | 2023 | 2024 | 2025 |
| :--- | ---: | ---: | ---: |
| Scope 1 (tCO2e) | 2.95 | 7.044 | 0 |
| Scope 2 (tCO2e) | 7.60 | 0 | 0 |
| Total Scope 1 + 2 (tCO2e) | 10.55 | 7.044 | 0 |
| Scope 1 intensity (tCO2e / RM million) | 2.95 | 3.522 | — |
| Scope 2 intensity (tCO2e / RM million) | 7.60 | 0 | — |
| Total intensity (tCO2e / RM million) | 10.55 | 3.522 | — |

This case reproduces the live calculator's generated report for the same input (2023: 10.55; 2024: 7.044; 2025: 0; 2024 total intensity: 3.522 tCO2e per RM million). The stationary/mobile breakdown is 5.90 + 1.144 = 7.044 tCO2e in 2024.

</details>

## Design guarantees

* **Fail-closed engines:** rejects negative/`NaN`/non-finite quantities, non-finite intermediate results, unknown factors/units/regions, rows over the live limits, duplicate or unsorted reporting years, invalid profile choices and malformed SEDG datasets (`Object.hasOwn` lookups, `Number.isFinite` checks, plain-object checks).
* **Leak-safe UI:** parent event delegation, `DocumentFragment` + `replaceChildren()`, and `URL.revokeObjectURL()` cleanup for exported files.
* **CSV safety:** cells starting with `=`, `+`, `-`, `@`, tab, or carriage return are prefixed to block spreadsheet formula injection.
* **Offline-ready:** `build.mjs` emits a single HTML file with no external scripts or module tags, safe to open on `file://`. All three data files are embedded.
* **Clear provenance:** SEDG factors and observed dates are visible in the UI and in CSV/JSON exports.

## Project layout

```text
Summit-GHG-Calculator-live/
├── .github/workflows/
│   └── ci.yml                  # test + lint + build; uploads artifact; publishes GitHub Release
├── .gitignore
├── .nojekyll                   # serve static files directly on GitHub Pages
├── build.mjs                   # zero-dep bundler -> dist/calculator.html (offline)
├── lint.mjs                    # zero-dep lint: syntax, JSON, DOM-ID consistency
├── data/
│   ├── factors.json            # Tier-2 event emission factors (placeholder dataset)
│   ├── tier1.json              # Tier-1 event surrogate constants (DRAFT placeholder)
│   └── sedg.json               # SEDG Scope 1 & 2 reference factors + option lists
├── src/
│   ├── engine.js               # pure GHG math: event engines + SEDG engine + export helpers
│   └── app.js                  # UI bindings, three modes, charts, CSV/JSON/print exports
├── tests/
│   ├── engine.test.js          # Tier-2 math, error guards, factors schema
│   ├── tier1.test.js           # Tier-1 math, guards, CSV, share-link query
│   └── sedg.test.js            # SEDG parity, all fuel/unit factors, guards, CSV
├── docs/superpowers/           # Tier-1 design note + implementation plan (internal)
├── index.html                  # single-page static UI + @media print
├── package.json                # ESM mode + test/lint/build scripts (zero deps)
├── dist/calculator.html        # built self-contained offline app (generated)
└── README.md
```

## Contributing / Development

<details>
<summary><strong>Local commands (click to expand)</strong></summary>

Requires Node.js 22+ (no `npm install` needed — zero dependencies).

```bash
npm test        # unit tests (native node:test)
npm run lint    # syntax + JSON + DOM-ID consistency checks
npm run build   # -> dist/calculator.html (self-contained offline file)
python3 -m http.server 8000   # preview the source app at http://localhost:8000
```

</details>
