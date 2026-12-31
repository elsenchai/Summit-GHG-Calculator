# Summit GHG Calculator
### ▶ [**Open Calculator**](https://elsenchai.github.io/Summit-GHG-Calculator-live/)

Estimate greenhouse-gas emissions for the **ICLCA 2026 conference case study**, generic events, or a Malaysian SME's Scope 1 and 2 operations — in your browser, with no install and no sign-in.

**Four modes**

- **ICLCA 2026 event case study (default):** a pre-filled, source-cited estimate for the 12th International Conference on Low Carbon Asia (Shanghai, 19–22 October 2026). Public event facts are separated from editable assumptions. Produces a presentable Event Carbon Snapshot, a prioritised action list with indicative savings, and CSV, JSON and print/PDF exports.
- **Tier 1 — Quick Screening:** six low-data inputs (expected headcount, regional origin shares, duration, host region, budget tier, target interaction) → total `tCO2e`, `kgCO2e` per participant-day and per presentation, organiser-controlled vs delegate-induced split, scope/category breakdown, and an equity readout. Includes CSV export, a shareable link, and print-to-PDF.
- **Tier 2 — Detailed:** add individual event activity rows (flights, electricity, hotel nights, meals, waste) for a granular inventory, with JSON/CSV export and print-to-PDF.
- **SEDG — SME Scope 1 & 2:** an organisational inventory following the live SEDG GHG calculator: stationary and mobile fuel combustion, purchased electricity from Malaysia's grids, optional revenue intensity, and an interactive annual report. Supports CSV, JSON and print-to-PDF exports.

**Prefer offline?** [**Download calculator.html**](https://github.com/elsenchai/Summit-GHG-Calculator-live/releases/latest/download/calculator.html) and double-click it. One self-contained file — no Node, no server, no `file://` setup.

> **Status:** `v2.2.0`. **ICLCA 2026 is an assumption-based screening estimate, not a measured or audited footprint.** Public event facts are pre-filled and cited, and emission factors are sourced, but there is no granular ICLCA activity dataset yet; the main activity assumptions are editable and labelled, while fixed modelling choices and exclusions are disclosed. Tier 1 and Tier 2 still use **placeholder** emission factors (`DRAFT-PLACEHOLDER-2026`) and **placeholder** Tier-1 surrogate constants (`DRAFT-PLACEHOLDER`); replace them with supervisor-approved values before academic or reporting use. The SEDG mode uses reference values observed from the live SEDG calculator on **2027-01-01**; read [SEDG reference data and differences](#sedg-reference-data-and-differences) before using it for formal reporting. This project is independent and is not affiliated with or endorsed by Capital Markets Malaysia or ICLCA.

## ICLCA 2026 event case study

The default tab estimates the carbon footprint of the **12th International Conference on Low Carbon Asia (ICLCA 2026)**, held at the School of Environmental Science and Engineering (SESE), Shanghai Jiao Tong University Minhang Campus, **19–22 October 2026**.

### What is known

These are public event facts, cited in the app and in both exports:

| Item | Published fact |
| :--- | :--- |
| Event | 12th International Conference on Low Carbon Asia (ICLCA 2026) |
| Dates | 19–22 October 2026 |
| Venue | SESE, Shanghai Jiao Tong University Minhang Campus, 800 Dongchuan Road, Minhang District, Shanghai, China |
| Scale | More than 200 participants from 24 countries (post-event coverage) |
| Programme | 19 Oct registration/campus tour; 20–21 Oct main conference; 22 Oct technical tour |
| Meals | 2 conference lunches, 1 gala dinner (20 Oct), 4 coffee/tea breaks |
| Hotels and transport | 4 listed hotels; shuttle buses from 3 pickup points; airport transfers self-arranged |
| Format | In-person, with 8 plenary speakers, Green City Forum, parallel sessions and posters |
| Technical tour | Low-carbon agriculture centre, organic-waste biotech plant, Yuyuan Bazaar |

The main sources are the [official programme](https://iclcaconf.com/wp-content/uploads/2026/10/FULL_Conference_Program_ICLCA-2026_V2.pdf), [logistics information](https://iclcaconf.com/wp-content/uploads/2026/10/Logistic-Information-ICLCA26.pdf), [transportation](https://iclcaconf.com/wp-content/uploads/2026/10/Transportation-ICLCA26-1.pdf), [accommodation](https://iclcaconf.com/wp-content/uploads/2026/03/Accommodation-ICLCA26.pdf), [UTM NewsHub coverage](https://news.utm.my/2026/10/utm-strengthens-global-low-carbon-research-ties-at-iclca-2026/) and [SJTU coverage](https://lcc.sjtu.edu.cn/En/Data/View/4838). The full source list with URLs, publishers and access dates is also in the report.

### What is assumed

There is **no granular ICLCA dataset yet**. The baseline therefore makes these editable assumptions, all shown in the report:

| Area | Baseline assumption |
| :--- | :--- |
| Participants | **200** — the lower bound of the published “more than 200” |
| Origin mix | Shanghai/local 30; China outside Shanghai 70; Malaysia 30; Other Asia 35; Europe 20; Americas & other long-haul 15 |
| Travel | All non-local participants fly. Round trips: 2,400 km within China; 7,600 km Malaysia; 6,000 km other Asia; 18,000 km Europe; 22,000 km Americas/other long-haul |
| Hotel | 100% of the 170 out-of-town participants stay 3 nights, 1 guest per room → 510 room-nights |
| Venue electricity | No meter data; estimate 3.03 kWh per attendee per core day × 200 attendees × 2 core days = 1,212 kWh. An optional actual-kWh field replaces the estimate |
| Meals | All participants attend all listed meals: 400 mixed lunches, 200 gala-banquet dinners, 800 coffee-break servings. Menu styles are selectable |
| Shuttle/tour coaches | 160 coach-km at 30 passengers per coach (a passenger-km proxy: coach-km × passengers per coach; it does not model the number of coaches) |
| Materials and waste | 3.1 kgCO2e per attendee from a comparable academic conference |

### Factors used

| Activity | Factor | Source |
| :--- | :--- | :--- |
| Shanghai purchased electricity | **0.524 kgCO2e/kWh** (2024 provincial average, location-based) | China MEE electricity CO₂ emission factors 2021–2024 |
| Flights, economy, with radiative forcing | Domestic **0.229**, short-haul **0.126**, long-haul **0.117** kgCO2e/passenger-km | UK DEFRA 2025 conversion factors, compiled by GreenCalculus |
| Rail / coach | **0.03546** / **0.02776** kgCO2e/passenger-km | DEFRA 2025, compiled by GreenCalculus (UK national rail and average coach) |
| Hotel, China median | **41.9961 kgCO2e/room-night** | Cornell Hotel Sustainability Benchmarking Index via NZ Ministry for the Environment Measuring Emissions Catalogue 2026 |
| Lunch / gala / coffee break | **2.5** / **5.0** / **0.3** kgCO2e per meal or serving | Comparable 2025 academic conference (ICSA) benchmark |
| Vegetarian / vegan main | **1.7** / **1.4** kgCO2e per meal | Poore & Nemecek (2018) menu archetypes via GreenCalculus |
| Venue electricity benchmark | **3.03 kWh/person/core day** | Comparable 2025 academic conference benchmark; not metered at ICLCA |
| Materials, swag and waste | **3.1 kgCO2e/person** (0.3 print + 2.3 swag + 0.5 waste) | Comparable 2025 academic conference benchmark; no ICLCA-specific data |

**Factor applicability caveat:** DEFRA's air and rail factors are UK-based. This case study uses DEFRA's **UK domestic air band (0.229)** as a proxy for the assumed 2,400 km China round trip, and **UK national rail (0.03546)** as a proxy for the China-domestic rail action. These are screening proxies, not China-specific factors. For sensitivity, using DEFRA's short-haul air factor (0.126) for that China travel would reduce travel emissions by about **17.3 tCO2e** and the rail action from **8.13** to about **3.80 tCO2e**, changing the action order. Disclose this factor-choice limitation alongside any results.

### Baseline result

With all baseline assumptions unchanged, ICLCA 2026 is estimated at **199.44 tCO2e**:

| Measure | Value |
| :--- | ---: |
| Total footprint | **199.44 tCO2e** |
| Per attendee | **997.2 kgCO2e** |
| Per attendee per core conference day | **498.6 kgCO2e** |
| Travel share | **87.4%** |
| Scope 2 — purchased venue electricity | 0.64 tCO2e |
| Scope 3 — travel, stay, catering, shuttle and materials/waste | 198.80 tCO2e |

| Category | tCO2e | Share |
| :--- | ---: | ---: |
| Travel | 174.39 | 87.4% |
| Hotel stays | 21.42 | 10.7% |
| Food & drinks | 2.24 | 1.1% |
| Venue electricity | 0.64 | 0.3% |
| Materials & waste | 0.62 | 0.3% |
| Shuttle & tour buses | 0.13 | 0.1% |
| **Total** | **199.44** | **100.0%** |

The report ranks seven actions by indicative saving in the baseline scenario:

1. Book twin rooms for out-of-town guests — **10.71 tCO2e**
2. Shift 25% of China-domestic trips to rail — **8.13 tCO2e**
3. Move 10% of long-haul attendees online in a future edition — **8.07 tCO2e**
4. Make lunches and the gala dinner plant-forward — **0.98 tCO2e**
5. Halve conference materials and waste — **0.31 tCO2e**
6. Cut venue electricity by 20% — **0.13 tCO2e**
7. Consolidate shuttle and tour routes by 20% — **0.03 tCO2e**

Savings are indicative, not additive or guaranteed. The list recalculates with the scenario: for example, once 2 guests per room are entered, the twin-room action is removed, and the venue action uses the actual electricity input when provided. As soon as an assumption is edited, the current snapshot and its exports are hidden until **Calculate ICLCA 2026 snapshot** is clicked again, so an export cannot silently describe the previous scenario.

### Boundary and limitations

- **Scope 2** covers purchased electricity for the two core conference days.
- **Scope 3** covers delegate travel, hotel stays, conference meals and coffee breaks, shuttle/tour coaches, and the materials/swag/waste benchmark.
- **Not included:** airport transfers and other self-arranged travel, hotel breakfasts, embodied impacts of IT/AV equipment and digital services, water use, refrigerant leakage and other non-carbon impacts, offsets or removals, and Scope 1 on-site fuel combustion (no data). Purchased electricity is the only Scope 2 source in this boundary.
- **Key data gaps:** participant counts by country and travel mode, actual room-nights and room sharing, metered venue electricity and any on-site fuel use, actual meal and tour attendance plus food waste, shuttle passenger loads and route distances, material/swag/waste quantities, airport transfers, and any purchased offsets.
- The estimate uses **activity × factor**. Flights include radiative forcing. Results should be presented as a **transparent screening estimate**, not an audited or measured footprint.

Every known fact, assumption, data gap, exclusion and source is reproduced in the on-screen report, CSV and JSON. The report is suitable for a thesis appendix or an event briefing only when the assumptions and the factor-applicability caveat above are disclosed.

## Why it is shaped this way

- **Private by design** — all calculations and exports run locally in your browser; nothing is uploaded.
- **Zero dependencies** — no framework, no analytics, no login; the offline build is a single HTML document.
- **Deterministic and tested** — every figure comes from pure functions covered by native Node tests.
- **Transparent about sources** — ICLCA facts, assumptions, emission factors and citations are stored in `data/iclca2026.json`; SEDG factors, reporting years and the live-vs-guide differences are stored in `data/sedg.json` and documented below.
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
<summary><strong>ICLCA 2026 — baseline case study</strong></summary>

Leave every field at its default. The form contains 200 participants across the six zones, 3 hotel nights at 1 guest per room, no actual venue kWh, mixed lunches, a gala banquet, 160 coach-km at 30 passengers per coach, and 3.1 kgCO2e per attendee for materials and waste.

| Expected result | Value |
| :--- | ---: |
| Total footprint | **199.44 tCO2e** |
| Per attendee | **997.2 kgCO2e** |
| Per attendee per core conference day | **498.6 kgCO2e** |
| Travel share | **87.4%** |
| Travel / hotel / food / venue / materials / shuttle | 174.39 / 21.42 / 2.24 / 0.64 / 0.62 / 0.13 tCO2e |

Two interaction checks:

- Set **Guests per room** to `2`, then click **Calculate ICLCA 2026 snapshot**: room-nights fall from 510 to 255; hotel stays fall to **10.71 tCO2e** and the total falls to **188.73 tCO2e**. The twin-room action disappears.
- Reset, then set **Actual venue electricity** to `5000` kWh and the **Gala dinner style** to `Vegan main`: venue electricity becomes **2.62 tCO2e**, food & drinks becomes **1.52 tCO2e**, and the total becomes **200.70 tCO2e**.

</details>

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
* **Offline-ready:** `build.mjs` emits a single HTML file with no external scripts or module tags, safe to open on `file://`. All four data files are embedded.
* **Clear provenance:** ICLCA known facts, assumptions, gaps, exclusions and sources are visible in the UI and in CSV/JSON exports. SEDG factors and observed dates are visible in its UI and exports.
* **Event-specific reporting:** ICLCA exports include the 199.44 tCO2e baseline, per-attendee and per-core-day intensity, category and origin-zone breakdowns, action savings, assumptions, gaps, exclusions and sources.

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
│   ├── sedg.json               # SEDG Scope 1 & 2 reference factors + option lists
│   └── iclca2026.json          # ICLCA 2026 case study: facts, assumptions, factors, sources
├── src/
│   ├── engine.js               # pure GHG math: ICLCA, event, Tier-2 and SEDG engines + exports
│   └── app.js                  # UI bindings, four modes, charts, CSV/JSON/print exports
├── tests/
│   ├── engine.test.js          # Tier-2 math, error guards, factors schema
│   ├── tier1.test.js           # Tier-1 math, guards, CSV, share-link query
│   ├── sedg.test.js            # SEDG parity, all fuel/unit factors, guards, CSV
│   └── iclca2026.test.js       # ICLCA baseline, actions, guards, overrides, CSV
├── docs/superpowers/           # Tier-1 design note + implementation plan (internal)
├── index.html                  # single-page static UI + @media print
├── package.json                # ESM mode + test/lint/build scripts (zero deps)
├── dist/calculator.html        # built self-contained offline app (generated)
└── README.md
```

## Local Development & Testing

<details>
<summary><strong>Local commands (click to expand)</strong></summary>

Requires Node.js 22+ (no `npm install` needed — zero dependencies).

```bash
npm test        # 32 native node:test cases
npm run lint    # syntax + JSON + DOM-ID consistency checks
npm run build   # -> dist/calculator.html (self-contained offline file)
python3 -m http.server 8000   # preview the source app at http://localhost:8000
```

</details>

## License

Copyright © 2027 Elsen Chai (@elsenchai). All rights reserved.

This project is shared publicly as part of a Master's Project strictly for portfolio, academic evaluation, and demonstration purposes. See the [LICENSE](./LICENSE) file for full terms.
