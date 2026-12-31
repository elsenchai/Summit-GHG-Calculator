# Summit GHG Calculator
### ▶ [**Open Calculator**](https://elsenchai.github.io/Summit-GHG-Calculator-live/)

Estimate greenhouse-gas emissions for conferences and events across Scopes 1, 2 and 3 — in your browser, with no install and no sign-in.

**Two modes**

- **Tier 1 — Quick Screening:** six low-data inputs (expected headcount, regional origin shares, duration, host region, budget tier, target interaction) → total `tCO2e`, `kgCO2e` per participant-day and per presentation, organiser-controlled vs delegate-induced split, scope/category breakdown, and an equity readout.
- **Tier 2 — Detailed:** add individual activity rows (flights, electricity, hotel nights, meals, waste) for a granular inventory, with JSON/CSV export and print-to-PDF.

**Prefer offline?** [**Download calculator.html**](https://github.com/elsenchai/Summit-GHG-Calculator-live/releases/latest/download/calculator.html) and double-click it. One self-contained file — no Node, no server, no `file://` setup.

> **Status:** `v2.0`, using **placeholder** emission factors (`DRAFT-PLACEHOLDER-2026`) and **placeholder** Tier-1 surrogate constants (`DRAFT-PLACEHOLDER`). Replace `data/factors.json` and `data/tier1.json` with supervisor-approved values before academic or reporting use.

## Why it is shaped this way

- **Private by design** — all calculations run locally in your browser; nothing is uploaded.
- **Zero dependencies** — no framework, no analytics, no login; the offline build is a single HTML document.
- **Deterministic and tested** — every figure comes from pure functions covered by native Node tests.

## Learn more

<details>
<summary><strong>Smoke-test inputs, design guarantees, and project layout</strong></summary>

### Tier 1 — smoke-test input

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

### Tier 2 — smoke-test input

| Field | Value |
| :--- | :--- |
| Attendees | `100` |
| Venue Grid Electricity (`kWh`) | `1000` |
| Attendee Flights, Economy (`passenger-km`) | `20000` |
| **Expected total** | **`3.5 tCO2e`** (`35 kg / attendee`) |
| **Expected scope split (kg)** | Scope 1: `0` / Scope 2: `500` / Scope 3: `3000` |

### Design guarantees

* **Fail-closed engine:** rejects negative/`NaN` quantities, non-integer attendees/headcount, unknown or prototype keys (`Object.hasOwn`), invalid scopes, and invalid factor values rather than silently producing wrong totals.
* **Leak-safe UI:** parent event delegation, `DocumentFragment` + `replaceChildren()`, and `URL.revokeObjectURL()` cleanup for exported files.
* **CSV safety:** cells starting with `=`, `+`, `-`, `@`, tab, or carriage return are prefixed to block spreadsheet formula injection.
* **Offline-ready:** `build.mjs` emits a single HTML file with no external scripts or module tags, safe to open on `file://`.

### Project layout

```text
Summit-GHG-Calculator-live/
├── .github/workflows/
│   ├── ci.yml                  # test + lint + build; uploads artifact; publishes GitHub Release
│   └── pages.yml               # enables + deploys GitHub Pages
├── .gitignore
├── .nojekyll                   # serve static files directly on GitHub Pages
├── build.mjs                   # zero-dep bundler -> dist/calculator.html (offline)
├── lint.mjs                    # zero-dep lint: syntax, JSON, DOM-ID consistency
├── data/
│   ├── factors.json            # Tier-2 emission factors (placeholder dataset)
│   └── tier1.json              # Tier-1 surrogate constants (DRAFT placeholder)
├── src/
│   ├── engine.js               # pure GHG math: calculateSummitGHG + screenTier1 (zero DOM)
│   └── app.js                  # UI bindings, Tier 1 + Tier 2, SVG charts, CSV/JSON export
├── tests/
│   ├── engine.test.js          # Tier-2 math, error guards, factors schema
│   └── tier1.test.js           # Tier-1 math, error guards, tier1 schema
├── docs/superpowers/           # design note + implementation plan (internal)
├── index.html                  # single-page static UI + @media print
├── package.json                # ESM mode + test/lint/build scripts (zero deps)
├── dist/calculator.html        # built self-contained offline app (generated)
└── README.md
```

</details>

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
