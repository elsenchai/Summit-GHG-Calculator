import {
  calculateSummitGHG,
  screenTier1,
  calculateSedg,
  csvCell,
  tier1ToCsv,
  encodeTier1Query,
  decodeTier1Query,
  sedgToCsv,
  calculateIclca2026,
  defaultIclca2026Input,
  iclca2026ToCsv,
} from './engine.js';

let factorSet = null;
let tier1 = null;
let sedg = null;
let iclca2026 = null;
let lastReport = null;
let lastTier1Report = null;
let lastTier1Input = null;
let lastSedgReport = null;
let lastIclcaReport = null;

const el = {
  badge: document.getElementById('factor-badge'),
  error: document.getElementById('error-banner'),
  // Tier 2 (detailed)
  inputCard: document.getElementById('input-card'),
  form: document.getElementById('summit-form'),
  name: document.getElementById('summit-name'),
  year: document.getElementById('summit-year'),
  attendees: document.getElementById('summit-attendees'),
  list: document.getElementById('activities-list'),
  addRowBtn: document.getElementById('add-row-btn'),
  submitBtn: document.getElementById('calculate-btn'),
  rowTemplate: document.getElementById('activity-row-template'),
  reportSection: document.getElementById('report-section'),
  reportTitle: document.getElementById('report-title'),
  reportMeta: document.getElementById('report-meta'),
  statTonnes: document.getElementById('stat-tonnes'),
  statIntensity: document.getElementById('stat-intensity'),
  statScopes: document.getElementById('stat-scopes'),
  breakdownBody: document.getElementById('breakdown-body'),
  exportJsonBtn: document.getElementById('export-json-btn'),
  exportCsvBtn: document.getElementById('export-csv-btn'),
  printBtn: document.getElementById('print-btn'),
  // Tabs
  tabIclca: document.getElementById('tab-iclca'),
  tabTier1: document.getElementById('tab-tier1'),
  tabTier2: document.getElementById('tab-tier2'),
  tabSedg: document.getElementById('tab-sedg'),
  // Tier 1 (quick screening)
  tier1Card: document.getElementById('tier1-card'),
  tier1Form: document.getElementById('tier1-form'),
  tier1Report: document.getElementById('tier1-report'),
  t1Headcount: document.getElementById('t1-headcount'),
  t1Duration: document.getElementById('t1-duration'),
  t1Host: document.getElementById('t1-host'),
  t1Budget: document.getElementById('t1-budget'),
  t1Interaction: document.getElementById('t1-interaction'),
  t1OriginLocal: document.getElementById('t1-origin-local'),
  t1OriginRegional: document.getElementById('t1-origin-regional'),
  t1OriginIntercontinental: document.getElementById('t1-origin-intercontinental'),
  t1RunBtn: document.getElementById('t1-run-btn'),
  t1ReportMeta: document.getElementById('t1-report-meta'),
  t1StatTonnes: document.getElementById('t1-stat-tonnes'),
  t1StatIntensity: document.getElementById('t1-stat-intensity'),
  t1StatPresentation: document.getElementById('t1-stat-presentation'),
  t1StatScopes: document.getElementById('t1-stat-scopes'),
  t1AttributionOrg: document.getElementById('t1-attribution-org'),
  t1AttributionDel: document.getElementById('t1-attribution-del'),
  t1ScopeChart: document.getElementById('t1-scope-chart'),
  t1CategoryChart: document.getElementById('t1-category-chart'),
  t1Equity: document.getElementById('t1-equity'),
  t1ExportCsvBtn: document.getElementById('t1-export-csv-btn'),
  t1ShareBtn: document.getElementById('t1-share-btn'),
  t1PrintBtn: document.getElementById('t1-print-btn'),
  // SEDG (organisational Scope 1 + 2)
  sedgCard: document.getElementById('sedg-card'),
  sedgForm: document.getElementById('sedg-form'),
  sedgIndustry: document.getElementById('sedg-industry'),
  sedgCompanySize: document.getElementById('sedg-company-size'),
  sedgCompanyRevenue: document.getElementById('sedg-company-revenue'),
  sedgStationaryRows: document.getElementById('sedg-stationary-rows'),
  sedgMobileRows: document.getElementById('sedg-mobile-rows'),
  sedgElectricityRows: document.getElementById('sedg-electricity-rows'),
  sedgAddStationary: document.getElementById('sedg-add-stationary'),
  sedgAddMobile: document.getElementById('sedg-add-mobile'),
  sedgAddElectricity: document.getElementById('sedg-add-electricity'),
  sedgStationaryCount: document.getElementById('sedg-stationary-count'),
  sedgMobileCount: document.getElementById('sedg-mobile-count'),
  sedgElectricityCount: document.getElementById('sedg-electricity-count'),
  sedgRevenue2023: document.getElementById('sedg-revenue-2023'),
  sedgRevenue2024: document.getElementById('sedg-revenue-2024'),
  sedgRevenue2025: document.getElementById('sedg-revenue-2025'),
  sedgRunBtn: document.getElementById('sedg-calculate-btn'),
  sedgResetBtn: document.getElementById('sedg-reset-btn'),
  sedgReport: document.getElementById('sedg-report'),
  sedgReportMeta: document.getElementById('sedg-report-meta'),
  sedgProfileSummary: document.getElementById('sedg-profile-summary'),
  sedgYearSelect: document.getElementById('sedg-year-select'),
  sedgStatScope1: document.getElementById('sedg-stat-scope1'),
  sedgStatScope2: document.getElementById('sedg-stat-scope2'),
  sedgStatTotal: document.getElementById('sedg-stat-total'),
  sedgStatIntensity: document.getElementById('sedg-stat-intensity'),
  sedgEmptyNote: document.getElementById('sedg-empty-note'),
  sedgTrendChart: document.getElementById('sedg-trend-chart'),
  sedgSourceChart: document.getElementById('sedg-source-chart'),
  sedgSummaryHead: document.getElementById('sedg-summary-head'),
  sedgSummaryBody: document.getElementById('sedg-summary-body'),
  sedgBreakdownYearLabel: document.getElementById('sedg-breakdown-year-label'),
  sedgExportCsvBtn: document.getElementById('sedg-export-csv-btn'),
  sedgExportJsonBtn: document.getElementById('sedg-export-json-btn'),
  sedgPrintBtn: document.getElementById('sedg-print-btn'),
  sedgFactorVersion: document.getElementById('sedg-factor-version'),
  sedgObservedOn: document.getElementById('sedg-observed-on'),
  // ICLCA 2026 event case study
  iclcaCard: document.getElementById('iclca-card'),
  iclcaForm: document.getElementById('iclca-form'),
  iclcaEventLine: document.getElementById('iclca-event-line'),
  iclcaEventFacts: document.getElementById('iclca-event-facts'),
  iclcaTravelRows: document.getElementById('iclca-travel-rows'),
  iclcaParticipantSummary: document.getElementById('iclca-participant-summary'),
  iclcaHotelShare: document.getElementById('iclca-hotel-share'),
  iclcaHotelNights: document.getElementById('iclca-hotel-nights'),
  iclcaHotelRoomSharing: document.getElementById('iclca-hotel-room-sharing'),
  iclcaHotelSummary: document.getElementById('iclca-hotel-summary'),
  iclcaVenueKwh: document.getElementById('iclca-venue-kwh'),
  iclcaVenueSummary: document.getElementById('iclca-venue-summary'),
  iclcaLunchStyle: document.getElementById('iclca-lunch-style'),
  iclcaGalaStyle: document.getElementById('iclca-gala-style'),
  iclcaMealSummary: document.getElementById('iclca-meal-summary'),
  iclcaShuttleKm: document.getElementById('iclca-shuttle-km'),
  iclcaShuttleOccupancy: document.getElementById('iclca-shuttle-occupancy'),
  iclcaShuttleSummary: document.getElementById('iclca-shuttle-summary'),
  iclcaMaterialsPerAttendee: document.getElementById('iclca-materials-per-attendee'),
  iclcaMaterialsSummary: document.getElementById('iclca-materials-summary'),
  iclcaCalculateBtn: document.getElementById('iclca-calculate-btn'),
  iclcaResetBtn: document.getElementById('iclca-reset-btn'),
  iclcaReport: document.getElementById('iclca-report'),
  iclcaReportTitle: document.getElementById('iclca-report-title'),
  iclcaReportMeta: document.getElementById('iclca-report-meta'),
  iclcaStatTotal: document.getElementById('iclca-stat-total'),
  iclcaStatPerAttendee: document.getElementById('iclca-stat-per-attendee'),
  iclcaStatPerDay: document.getElementById('iclca-stat-per-day'),
  iclcaStatTravelShare: document.getElementById('iclca-stat-travel-share'),
  iclcaCategoryChart: document.getElementById('iclca-category-chart'),
  iclcaCategoryTableBody: document.getElementById('iclca-category-table-body'),
  iclcaTravelChart: document.getElementById('iclca-travel-chart'),
  iclcaActionList: document.getElementById('iclca-action-list'),
  iclcaKnownFacts: document.getElementById('iclca-known-facts'),
  iclcaAssumptions: document.getElementById('iclca-assumptions'),
  iclcaDataGaps: document.getElementById('iclca-data-gaps'),
  iclcaExclusions: document.getElementById('iclca-exclusions'),
  iclcaMethodology: document.getElementById('iclca-methodology'),
  iclcaSources: document.getElementById('iclca-sources'),
  iclcaExportCsvBtn: document.getElementById('iclca-export-csv-btn'),
  iclcaExportJsonBtn: document.getElementById('iclca-export-json-btn'),
  iclcaPrintBtn: document.getElementById('iclca-print-btn'),
  iclcaEditBtn: document.getElementById('iclca-edit-btn'),
};

function showError(message) {
  el.error.textContent = message;
  el.error.hidden = false;
}

function clearError() {
  el.error.textContent = '';
  el.error.hidden = true;
}

function setMode(mode) {
  const isIclca = mode === 'iclca';
  const isTier1 = mode === 'tier1';
  const isTier2 = mode === 'tier2';
  const isSedg = mode === 'sedg';
  el.tabIclca.classList.toggle('active', isIclca);
  el.tabTier1.classList.toggle('active', isTier1);
  el.tabTier2.classList.toggle('active', isTier2);
  el.tabSedg.classList.toggle('active', isSedg);
  el.tabIclca.setAttribute('aria-pressed', String(isIclca));
  el.tabTier1.setAttribute('aria-pressed', String(isTier1));
  el.tabTier2.setAttribute('aria-pressed', String(isTier2));
  el.tabSedg.setAttribute('aria-pressed', String(isSedg));
  el.iclcaCard.hidden = !isIclca;
  el.iclcaReport.hidden = !isIclca || !lastIclcaReport;
  el.tier1Card.hidden = !isTier1;
  el.tier1Report.hidden = !isTier1 || !lastTier1Report;
  el.inputCard.hidden = !isTier2;
  el.reportSection.hidden = !isTier2 || !lastReport;
  el.sedgCard.hidden = !isSedg;
  el.sedgReport.hidden = !isSedg || !lastSedgReport;
  if (mode === 'iclca' && iclca2026) {
    el.badge.textContent = `ICLCA 2026 · ${iclca2026.factorSetVersion}`;
  } else if (mode === 'sedg' && sedg) {
    el.badge.textContent = `SEDG factors: ${sedg.factorSetVersion}`;
  } else if (factorSet) {
    el.badge.textContent = `Dataset: ${factorSet.factorSetVersion} (${factorSet.region})`;
  }
}

// --- Tier 2 (detailed activity calculator) ---

function syncUnitLabel(row) {
  const key = row.querySelector('.factor-select').value;
  const unit = Object.hasOwn(factorSet.factors, key) ? factorSet.factors[key].unit : '';
  row.querySelector('.unit-label').textContent = unit;
}

function addActivityRow() {
  const fragment = el.rowTemplate.content.cloneNode(true);
  const row = fragment.querySelector('.activity-row');
  const select = row.querySelector('.factor-select');

  for (const [key, factor] of Object.entries(factorSet.factors)) {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = `${factor.label} (Scope ${factor.scope})`;
    select.appendChild(option);
  }

  syncUnitLabel(row);
  el.list.appendChild(fragment);
}

function renderReport(report) {
  const { meta, results } = report;

  el.reportTitle.textContent = `${meta.name} (${meta.year})`;
  el.reportMeta.textContent =
    `Attendees: ${meta.attendees} | Factor Set: ${report.factorSetVersion} | Calculated: ${formatReportDate(report.calculatedAt)}`;

  el.statTonnes.textContent = `${results.totalTonnesCO2e} tCO2e`;
  el.statIntensity.textContent = `${results.kgCO2ePerAttendee} kg / attendee`;
  el.statScopes.textContent =
    `${results.byScope[1]} / ${results.byScope[2]} / ${results.byScope[3]}`;

  const fragment = document.createDocumentFragment();
  for (const item of results.breakdown) {
    const tr = document.createElement('tr');
    const cells = [
      { text: item.label },
      { text: item.category },
      { text: `Scope ${item.scope}` },
      { text: `${item.quantity} ${item.unit}`, num: true },
      { text: item.kgCO2e.toFixed(2), num: true },
    ];
    for (const c of cells) {
      const td = document.createElement('td');
      td.textContent = c.text;
      if (c.num) td.className = 'num';
      tr.appendChild(td);
    }
    fragment.appendChild(tr);
  }

  el.breakdownBody.replaceChildren(fragment);
  el.reportSection.hidden = false;
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function reportToCsv(report) {
  const header = ['Activity', 'Category', 'Scope', 'Quantity', 'Unit', 'kgCO2e'];
  const rows = report.results.breakdown.map((item) => [
    item.label,
    item.category,
    item.scope,
    item.quantity,
    item.unit,
    item.kgCO2e,
  ]);
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

function safeFilename(base, ext) {
  const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${slug || 'summit-ghg'}.${ext}`;
}

function handleCalculate(event) {
  event.preventDefault();
  clearError();

  const activities = [];
  for (const row of el.list.querySelectorAll('.activity-row')) {
    const factorKey = row.querySelector('.factor-select').value;
    const rawQty = row.querySelector('.quantity-input').value.trim();
    const quantity = rawQty === '' ? Number.NaN : Number(rawQty);
    activities.push({ factorKey, quantity });
  }

  const summit = {
    meta: {
      name: el.name.value.trim(),
      year: Number(el.year.value),
      attendees: Number(el.attendees.value),
    },
    activities,
  };

  try {
    lastReport = calculateSummitGHG(summit, factorSet);
    renderReport(lastReport);
  } catch (err) {
    lastReport = null;
    el.reportSection.hidden = true;
    showError(err.message);
  }
}

// --- Tier 1 (quick screening) ---

function numberValue(inputEl) {
  const raw = inputEl.value.trim();
  return raw === '' ? Number.NaN : Number(raw);
}

function optionalNumberValue(inputEl) {
  const raw = inputEl.value.trim();
  return raw === '' ? null : Number(raw);
}

function populateSelect(selectEl, map) {
  for (const [key, entry] of Object.entries(map)) {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = entry.label;
    selectEl.appendChild(option);
  }
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function renderBarChart(container, entries) {
  const max = Math.max(1, ...entries.map((e) => e.value));
  const rowH = 26;
  const labelW = 150;
  const barLeft = labelW + 8;
  const barMax = 300;
  const valueW = 84;
  const width = barLeft + barMax + valueW + 12;
  const height = entries.length * rowH + 6;

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', '100%');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Bar chart');

  entries.forEach((e, i) => {
    const y = i * rowH + 4;

    const label = document.createElementNS(SVG_NS, 'text');
    label.setAttribute('x', '0');
    label.setAttribute('y', String(y + 14));
    label.setAttribute('font-size', '12');
    label.setAttribute('fill', '#475569');
    label.textContent = e.label;
    svg.appendChild(label);

    const barLen = Math.max(1, Math.round((e.value / max) * barMax));
    const rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('x', String(barLeft));
    rect.setAttribute('y', String(y));
    rect.setAttribute('width', String(barLen));
    rect.setAttribute('height', '18');
    rect.setAttribute('rx', '3');
    rect.setAttribute('fill', e.color || '#0f766e');
    svg.appendChild(rect);

    const value = document.createElementNS(SVG_NS, 'text');
    value.setAttribute('x', String(barLeft + barLen + 6));
    value.setAttribute('y', String(y + 14));
    value.setAttribute('font-size', '12');
    value.setAttribute('fill', '#0f172a');
    value.textContent = Math.round(e.value).toLocaleString('en-US');
    svg.appendChild(value);
  });

  container.replaceChildren(svg);
}

function renderTier1Report(report) {
  const r = report.results;

  el.t1ReportMeta.textContent =
    `Tier 1 surrogate estimate | Factor set: ${report.factorSetVersion} | Calculated: ${formatReportDate(report.calculatedAt)}`;
  el.t1StatTonnes.textContent = `${r.totalTonnesCO2e} tCO2e`;
  el.t1StatIntensity.textContent = `${r.kgCO2ePerParticipantDay} kg / participant-day`;
  el.t1StatPresentation.textContent = `${r.kgCO2ePerPresentation} kg`;
  el.t1StatScopes.textContent = `${r.byScope[1]} / ${r.byScope[2]} / ${r.byScope[3]}`;
  el.t1AttributionOrg.textContent = `${r.attribution.organiser} kg`;
  el.t1AttributionDel.textContent = `${r.attribution.delegate} kg`;

  renderBarChart(el.t1ScopeChart, [
    { label: 'Scope 1', value: r.byScope[1], color: '#dc2626' },
    { label: 'Scope 2', value: r.byScope[2], color: '#0f766e' },
    { label: 'Scope 3', value: r.byScope[3], color: '#2563eb' },
  ]);
  renderBarChart(el.t1CategoryChart, [
    { label: 'Transport', value: r.byCategory.transport, color: '#0f766e' },
    { label: 'Accommodation', value: r.byCategory.accommodation, color: '#0f766e' },
    { label: 'Venue energy', value: r.byCategory.venue, color: '#0f766e' },
    { label: 'Catering', value: r.byCategory.catering, color: '#0f766e' },
    { label: 'Materials & waste', value: r.byCategory.materials, color: '#0f766e' },
    { label: 'Digital ICT', value: r.byCategory.digital, color: '#0f766e' },
  ]);

  const eq = r.equity;
  el.t1Equity.textContent =
    `Accessibility: ${eq.inPersonDelegates} in-person / ${eq.virtualDelegates} virtual delegates ` +
    `(virtual ${(eq.virtualShare * 100).toFixed(0)}%, intercontinental ${(eq.intercontinentalShare * 100).toFixed(0)}%). ` +
    (eq.intercontinentalShare > 0.4 && eq.virtualShare < 0.5
      ? 'High intercontinental share with low virtual uptake concentrates travel burden on distant delegates — consider the distance-threshold hybrid lever or travel grants.'
      : 'Travel burden is relatively balanced across origin regions.');

  el.tier1Report.hidden = false;
}

function handleTier1Submit(event) {
  event.preventDefault();
  clearError();

  const input = {
    headcount: numberValue(el.t1Headcount),
    durationDays: numberValue(el.t1Duration),
    hostRegion: el.t1Host.value,
    budgetTier: el.t1Budget.value,
    interactionLevel: el.t1Interaction.value,
    originShares: {
      local: numberValue(el.t1OriginLocal),
      regional: numberValue(el.t1OriginRegional),
      intercontinental: numberValue(el.t1OriginIntercontinental),
    },
  };

  try {
    lastTier1Report = screenTier1(input, factorSet, tier1);
    lastTier1Input = normalizeTier1Input(input);
    renderTier1Report(lastTier1Report);
    setMode('tier1');
  } catch (err) {
    lastTier1Report = null;
    lastTier1Input = null;
    el.tier1Report.hidden = true;
    showError(err.message);
  }
}

function normalizeTier1Input(input) {
  const shares = input.originShares;
  const shareTotal = shares.local + shares.regional + shares.intercontinental;
  return {
    ...input,
    originShares: {
      local: shares.local / shareTotal,
      regional: shares.regional / shareTotal,
      intercontinental: shares.intercontinental / shareTotal,
    },
  };
}

function populateTier1Form(input) {
  el.t1Headcount.value = String(input.headcount);
  el.t1Duration.value = String(input.durationDays);
  el.t1Host.value = input.hostRegion;
  el.t1Budget.value = input.budgetTier;
  el.t1Interaction.value = input.interactionLevel;
  const toField = (value) => String(Number((value * 100).toFixed(6)));
  el.t1OriginLocal.value = toField(input.originShares.local);
  el.t1OriginRegional.value = toField(input.originShares.regional);
  el.t1OriginIntercontinental.value = toField(input.originShares.intercontinental);
}

function tier1ShareUrl() {
  if (!lastTier1Input) return '';
  const url = new URL(window.location.href);
  url.search = `?${encodeTier1Query(lastTier1Input)}`;
  url.hash = '';
  return url.toString();
}

async function copyTier1ShareLink() {
  const url = tier1ShareUrl();
  if (!url) return;
  try {
    await navigator.clipboard.writeText(url);
    el.t1ShareBtn.textContent = 'Link copied';
    setTimeout(() => {
      el.t1ShareBtn.textContent = 'Copy Share Link';
    }, 2000);
  } catch {
    showError(`Could not copy automatically. Copy this link: ${url}`);
  }
}

// --- SEDG (organisational Scope 1 + 2) ---

const SEDG_CATEGORY_LABELS = {
  stationary: 'Stationary',
  mobile: 'Mobile',
  electricity: 'Electricity',
};

const SEDG_SCOPE_COLORS = {
  scope1: '#0f766e',
  scope2: '#2563eb',
  total: '#0f172a',
};

function formatSedgNumber(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  const rounded = Number(value.toPrecision(5));
  if (Math.abs(rounded) < 1e-6) return rounded.toExponential(3);
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 12 });
}

function formatSedgRm(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function formatReportDate(isoDate) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return String(isoDate ?? '').slice(0, 10);
  return date.toLocaleDateString('en-CA');
}

function niceCeil(value) {
  if (!(value > 0)) return 1;
  const exponent = Math.floor(Math.log10(value));
  const base = 10 ** exponent;
  const fraction = value / base;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * base;
}

function createSvgNode(tag, attributes = {}, text = '') {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) {
    node.setAttribute(name, String(value));
  }
  if (text !== '') node.textContent = text;
  return node;
}

function truncateLabel(label, maxChars) {
  return label.length > maxChars ? `${label.slice(0, maxChars - 1)}…` : label;
}

function addNativeOption(select, value, label = value) {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = label;
  select.appendChild(option);
  return option;
}

function sedgCategoryUi(category) {
  if (category === 'stationary') {
    return {
      container: el.sedgStationaryRows,
      addBtn: el.sedgAddStationary,
      countEl: el.sedgStationaryCount,
      limit: sedg.limits.stationaryRows,
      placeholder: '-- Select Fuel Type --',
      fieldLabel: 'Fuel',
      nameAria: 'Stationary fuel',
      names: Object.keys(sedg.stationary),
      unitsFor: (name) => (name && Object.hasOwn(sedg.stationary, name) ? Object.keys(sedg.stationary[name]) : []),
    };
  }
  if (category === 'mobile') {
    return {
      container: el.sedgMobileRows,
      addBtn: el.sedgAddMobile,
      countEl: el.sedgMobileCount,
      limit: sedg.limits.mobileRows,
      placeholder: '-- Select Fuel Type --',
      fieldLabel: 'Fuel',
      nameAria: 'Mobile fuel',
      names: Object.keys(sedg.mobile),
      unitsFor: (name) => (name && Object.hasOwn(sedg.mobile, name) ? Object.keys(sedg.mobile[name]) : []),
    };
  }
  return {
    container: el.sedgElectricityRows,
    addBtn: el.sedgAddElectricity,
    countEl: el.sedgElectricityCount,
    limit: sedg.limits.electricityRows,
    placeholder: '-- Select Region --',
    fieldLabel: 'Region',
    nameAria: 'Electricity region',
    names: Object.keys(sedg.electricity),
    unitsFor: () => Object.keys(sedg.electricityUnits),
  };
}

function updateSedgRowPlaceholders(row) {
  const unit = row.querySelector('.sedg-unit-select')?.value ?? '';
  row.querySelectorAll('.sedg-year-input').forEach((input) => {
    input.placeholder = unit || 'Qty';
  });
}

function syncSedgRowUnits(row, category) {
  const ui = sedgCategoryUi(category);
  const nameSelect = row.querySelector('.sedg-name-select');
  const unitSelect = row.querySelector('.sedg-unit-select');
  const previous = unitSelect.value;
  const units = ui.unitsFor(nameSelect.value);

  unitSelect.replaceChildren();
  if (units.length === 0) {
    addNativeOption(unitSelect, '', 'Please Select');
    unitSelect.value = '';
    unitSelect.disabled = true;
  } else {
    for (const unit of units) addNativeOption(unitSelect, unit, unit);
    unitSelect.value = units.includes(previous) ? previous : units[0];
    unitSelect.disabled = false;
  }
  updateSedgRowPlaceholders(row);
}

function createSedgRow(category) {
  const ui = sedgCategoryUi(category);
  const row = document.createElement('div');
  row.className = 'sedg-row';
  row.dataset.category = category;

  const nameField = document.createElement('label');
  nameField.className = 'sedg-field';
  const nameLabel = document.createElement('span');
  nameLabel.className = 'sedg-field-label';
  nameLabel.textContent = ui.fieldLabel;
  const nameSelect = document.createElement('select');
  nameSelect.className = 'sedg-name-select';
  nameSelect.name = `sedg-${category}-name`;
  nameSelect.setAttribute('aria-label', ui.nameAria);
  addNativeOption(nameSelect, '', ui.placeholder);
  for (const name of ui.names) addNativeOption(nameSelect, name, name);
  nameField.append(nameLabel, nameSelect);

  const unitField = document.createElement('label');
  unitField.className = 'sedg-field';
  const unitLabel = document.createElement('span');
  unitLabel.className = 'sedg-field-label';
  unitLabel.textContent = 'Unit';
  const unitSelect = document.createElement('select');
  unitSelect.className = 'sedg-unit-select';
  unitSelect.name = `sedg-${category}-unit`;
  unitSelect.setAttribute('aria-label', `${ui.nameAria} unit`);
  unitField.append(unitLabel, unitSelect);

  const yearFields = sedg.reportingYears.map((year) => {
    const field = document.createElement('label');
    field.className = 'sedg-field';
    const label = document.createElement('span');
    label.className = 'sedg-field-label';
    label.textContent = String(year);
    const input = document.createElement('input');
    input.className = 'sedg-year-input';
    input.type = 'number';
    input.min = '0';
    input.step = 'any';
    input.inputMode = 'decimal';
    input.placeholder = 'Qty';
    input.dataset.year = String(year);
    input.setAttribute('aria-label', `${ui.nameAria} ${year} quantity`);
    field.append(label, input);
    return field;
  });

  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'sedg-remove-btn danger';
  removeBtn.textContent = 'Remove';
  removeBtn.setAttribute('aria-label', `Remove ${ui.nameAria.toLowerCase()} row`);

  row.append(nameField, unitField, ...yearFields, removeBtn);
  syncSedgRowUnits(row, category);
  return row;
}

function updateSedgRowControls(category) {
  const ui = sedgCategoryUi(category);
  const count = ui.container.querySelectorAll('.sedg-row').length;
  ui.countEl.textContent = `${count} of ${ui.limit} rows`;
  ui.addBtn.disabled = count >= ui.limit;
  ui.addBtn.title = count >= ui.limit ? `Maximum ${ui.limit} rows reached` : '';
}

function addSedgRow(category) {
  const ui = sedgCategoryUi(category);
  const count = ui.container.querySelectorAll('.sedg-row').length;
  if (count >= ui.limit) return;
  ui.container.appendChild(createSedgRow(category));
  updateSedgRowControls(category);
}

function resetSedgRows() {
  for (const category of ['stationary', 'mobile', 'electricity']) {
    const ui = sedgCategoryUi(category);
    ui.container.replaceChildren(createSedgRow(category));
    updateSedgRowControls(category);
  }
}

function clearSedgRow(row, category) {
  row.querySelector('.sedg-name-select').value = '';
  row.querySelectorAll('.sedg-year-input').forEach((input) => {
    input.value = '';
  });
  syncSedgRowUnits(row, category);
}

function removeSedgRow(button) {
  const row = button.closest('.sedg-row');
  if (!row) return;
  const category = row.dataset.category;
  if (!['stationary', 'mobile', 'electricity'].includes(category)) return;
  const container = row.parentElement;
  if (container.querySelectorAll('.sedg-row').length > 1) {
    row.remove();
  } else {
    clearSedgRow(row, category);
  }
  updateSedgRowControls(category);
}

function fillSedgProfileSelect(select, placeholder, options) {
  select.replaceChildren();
  addNativeOption(select, '', placeholder);
  for (const value of options) addNativeOption(select, value, value);
}

function initSedgForm() {
  fillSedgProfileSelect(el.sedgIndustry, '-- Select Type --', sedg.profile?.industries ?? []);
  fillSedgProfileSelect(el.sedgCompanySize, '-- Select Range --', sedg.profile?.companySizes ?? []);
  fillSedgProfileSelect(el.sedgCompanyRevenue, '-- Select Range --', sedg.profile?.companyRevenues ?? []);
  el.sedgFactorVersion.textContent = sedg.factorSetVersion;
  el.sedgObservedOn.textContent = sedg.source?.observedOn ?? '—';
  resetSedgRows();
}

function collectSedgInput() {
  const readRows = (category) => {
    const ui = sedgCategoryUi(category);
    return [...ui.container.querySelectorAll('.sedg-row')].map((row) => {
      const name = row.querySelector('.sedg-name-select').value;
      const unit = row.querySelector('.sedg-unit-select').value;
      const quantities = {};
      for (const input of row.querySelectorAll('.sedg-year-input')) {
        quantities[Number(input.dataset.year)] = optionalNumberValue(input);
      }
      return category === 'electricity'
        ? { region: name, unit, quantities }
        : { fuel: name, unit, quantities };
    });
  };

  const revenue = {};
  for (const year of sedg.reportingYears) {
    const input = el[`sedgRevenue${year}`];
    revenue[year] = input ? optionalNumberValue(input) : null;
  }

  return {
    meta: {
      industry: el.sedgIndustry.value,
      companySize: el.sedgCompanySize.value,
      companyRevenue: el.sedgCompanyRevenue.value,
    },
    stationary: readRows('stationary'),
    mobile: readRows('mobile'),
    electricity: readRows('electricity'),
    revenue,
  };
}

function resetSedgForm() {
  clearError();
  lastSedgReport = null;
  el.sedgReport.hidden = true;
  el.sedgForm.reset();
  resetSedgRows();
}

function handleSedgSubmit(event) {
  event.preventDefault();
  clearError();

  try {
    const input = collectSedgInput();
    lastSedgReport = calculateSedg(input, sedg);
    setMode('sedg');
    renderSedgReport(lastSedgReport);
    el.sedgReport.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    lastSedgReport = null;
    el.sedgReport.hidden = true;
    showError(err.message);
    el.error.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function renderSedgTrend(report) {
  if (report.results.yearsWithData.length === 0) {
    const message = document.createElement('p');
    message.className = 'chart-empty';
    message.textContent = 'No activity data to chart yet.';
    el.sedgTrendChart.replaceChildren(message);
    return;
  }

  const years = report.reportingYears;
  const series = [
    { key: 'scope1', label: 'Scope 1', color: SEDG_SCOPE_COLORS.scope1 },
    { key: 'scope2', label: 'Scope 2', color: SEDG_SCOPE_COLORS.scope2 },
    { key: 'total', label: 'Total Scope 1 + 2', color: SEDG_SCOPE_COLORS.total },
  ];
  const values = series.flatMap((item) =>
    years.map((year) => report.results.byYear[year][item.key])
  );
  const max = niceCeil(Math.max(...values, 0));
  const width = 680;
  const height = 280;
  const left = 58;
  const right = 22;
  const top = 34;
  const bottom = 46;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const xFor = (index) =>
    left + (years.length === 1 ? plotWidth / 2 : (index / (years.length - 1)) * plotWidth);
  const yFor = (value) => top + plotHeight - (value / max) * plotHeight;

  const svg = createSvgNode('svg', {
    viewBox: `0 0 ${width} ${height}`,
    width: '100%',
    role: 'img',
    'aria-label': 'Annual Scope 1, Scope 2 and total emissions in tonnes of CO2 equivalent',
  });
  svg.appendChild(
    createSvgNode(
      'text',
      { x: 4, y: 16, 'font-size': 11, fill: '#64748b' },
      'tCO2e'
    )
  );

  for (let i = 0; i <= 4; i += 1) {
    const tick = (max * i) / 4;
    const y = yFor(tick);
    svg.appendChild(
      createSvgNode('line', {
        x1: left,
        y1: y,
        x2: width - right,
        y2: y,
        stroke: i === 0 ? '#94a3b8' : '#e2e8f0',
        'stroke-width': 1,
      })
    );
    svg.appendChild(
      createSvgNode(
        'text',
        {
          x: left - 8,
          y: y + 4,
          'text-anchor': 'end',
          'font-size': 11,
          fill: '#64748b',
        },
        formatSedgNumber(tick)
      )
    );
  }

  years.forEach((year, index) => {
    svg.appendChild(
      createSvgNode(
        'text',
        {
          x: xFor(index),
          y: height - 16,
          'text-anchor': 'middle',
          'font-size': 12,
          fill: '#475569',
        },
        String(year)
      )
    );
  });

  for (const item of series) {
    const points = years.map((year, index) => ({
      x: xFor(index),
      y: yFor(report.results.byYear[year][item.key]),
      value: report.results.byYear[year][item.key],
      year,
    }));
    svg.appendChild(
      createSvgNode('path', {
        d: points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`).join(' '),
        fill: 'none',
        stroke: item.color,
        'stroke-width': 2.5,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      })
    );
    for (const point of points) {
      const circle = createSvgNode('circle', {
        cx: point.x,
        cy: point.y,
        r: 4,
        fill: item.color,
        stroke: '#ffffff',
        'stroke-width': 1.5,
      });
      circle.appendChild(
        createSvgNode('title', {}, `${item.label}, ${point.year}: ${formatSedgNumber(point.value)} tCO2e`)
      );
      svg.appendChild(circle);
    }
  }

  const legend = document.createElement('div');
  legend.className = 'chart-legend';
  for (const item of series) {
    const entry = document.createElement('span');
    const swatch = document.createElement('i');
    swatch.className = 'legend-swatch';
    swatch.style.backgroundColor = item.color;
    entry.append(swatch, document.createTextNode(item.label));
    legend.appendChild(entry);
  }

  el.sedgTrendChart.replaceChildren(legend, svg);
}

function renderSedgSourceChart(report, year) {
  const entries = report.results.bySource
    .filter((item) => item.emissions[year] > 0)
    .map((item) => ({
      label: `${SEDG_CATEGORY_LABELS[item.category]} · ${item.label}`,
      value: item.emissions[year],
      color: item.scope === 1 ? SEDG_SCOPE_COLORS.scope1 : SEDG_SCOPE_COLORS.scope2,
    }))
    .sort((a, b) => b.value - a.value);

  if (entries.length === 0) {
    const message = document.createElement('p');
    message.className = 'chart-empty';
    message.textContent = `No emissions recorded for ${year}.`;
    el.sedgSourceChart.replaceChildren(message);
    return;
  }

  const rowHeight = 30;
  const labelWidth = 240;
  const barLeft = labelWidth + 8;
  const barMax = 300;
  const valueWidth = 92;
  const width = barLeft + barMax + valueWidth + 12;
  const height = entries.length * rowHeight + 6;
  const max = Math.max(...entries.map((entry) => entry.value));

  const svg = createSvgNode('svg', {
    viewBox: `0 0 ${width} ${height}`,
    width: '100%',
    role: 'img',
    'aria-label': `Emission sources in ${year} in tonnes of CO2 equivalent`,
  });

  entries.forEach((entry, index) => {
    const y = index * rowHeight + 4;
    const label = createSvgNode('text', {
      x: 0,
      y: y + 14,
      'font-size': 12,
      fill: '#475569',
    });
    label.appendChild(createSvgNode('title', {}, entry.label));
    label.appendChild(document.createTextNode(truncateLabel(entry.label, 38)));
    svg.appendChild(label);

    const barLength = Math.max(2, Math.round((entry.value / max) * barMax));
    svg.appendChild(
      createSvgNode('rect', {
        x: barLeft,
        y,
        width: barLength,
        height: 20,
        rx: 3,
        fill: entry.color,
      })
    );
    svg.appendChild(
      createSvgNode(
        'text',
        {
          x: barLeft + barLength + 6,
          y: y + 15,
          'font-size': 11,
          fill: '#0f172a',
        },
        formatSedgNumber(entry.value)
      )
    );
  });

  el.sedgSourceChart.replaceChildren(svg);
}

function renderSedgSummary(report) {
  const headerRow = document.createElement('tr');
  const corner = document.createElement('th');
  corner.scope = 'col';
  corner.textContent = 'Metric';
  headerRow.appendChild(corner);
  for (const year of report.reportingYears) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.className = 'num';
    th.textContent = String(year);
    headerRow.appendChild(th);
  }
  el.sedgSummaryHead.replaceChildren(headerRow);

  const rows = [
    { label: 'Scope 1 (tCO2e)', value: (y) => y.scope1, format: formatSedgNumber },
    { label: 'Scope 2 (tCO2e)', value: (y) => y.scope2, format: formatSedgNumber },
    {
      label: 'Total Scope 1 + 2 (tCO2e)',
      value: (y) => y.total,
      format: formatSedgNumber,
      total: true,
    },
    {
      label: 'Stationary combustion (tCO2e)',
      value: (y) => y.stationary,
      format: formatSedgNumber,
      sectionStart: true,
    },
    { label: 'Mobile combustion (tCO2e)', value: (y) => y.mobile, format: formatSedgNumber },
    {
      label: 'Purchased electricity (tCO2e)',
      value: (y) => y.electricity,
      format: formatSedgNumber,
    },
    {
      label: 'Scope 1 intensity (tCO2e / RM million)',
      value: (y) => y.intensity.scope1,
      format: formatSedgNumber,
      sectionStart: true,
    },
    {
      label: 'Scope 2 intensity (tCO2e / RM million)',
      value: (y) => y.intensity.scope2,
      format: formatSedgNumber,
    },
    {
      label: 'Total intensity (tCO2e / RM million)',
      value: (y) => y.intensity.total,
      format: formatSedgNumber,
    },
    {
      label: 'Revenue (RM)',
      value: (y) => y.intensity.revenue,
      format: formatSedgRm,
      sectionStart: true,
    },
  ];

  const fragment = document.createDocumentFragment();
  for (const row of rows) {
    const tr = document.createElement('tr');
    if (row.total) tr.classList.add('total-row');
    if (row.sectionStart) tr.classList.add('section-start');
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = row.label;
    tr.appendChild(th);
    for (const year of report.reportingYears) {
      const td = document.createElement('td');
      td.className = 'num';
      td.textContent = row.format(row.value(report.results.byYear[year]));
      tr.appendChild(td);
    }
    fragment.appendChild(tr);
  }
  el.sedgSummaryBody.replaceChildren(fragment);
}

function renderSedgSelectedYear(report, year) {
  const result = report.results.byYear[year];
  if (!result) return;
  el.sedgStatScope1.textContent = formatSedgNumber(result.scope1);
  el.sedgStatScope2.textContent = formatSedgNumber(result.scope2);
  el.sedgStatTotal.textContent = formatSedgNumber(result.total);
  el.sedgStatIntensity.textContent = formatSedgNumber(result.intensity.total);
  el.sedgStatIntensity.title =
    result.intensity.total === null
      ? 'Enter revenue for this year to calculate intensity.'
      : '';
  document.querySelectorAll('.sedg-card-year').forEach((node) => {
    node.textContent = String(year);
  });
  el.sedgBreakdownYearLabel.textContent = String(year);
  renderSedgSourceChart(report, year);
}

function renderSedgReport(report) {
  const observed = report.source?.observedOn ? ` · observed ${report.source.observedOn}` : '';
  el.sedgReportMeta.textContent =
    `SEDG Scope 1 & 2 · Factor set: ${report.factorSetVersion}${observed} · Calculated: ${formatReportDate(report.calculatedAt)}`;

  const profileParts = [
    report.meta.industry,
    report.meta.companySize,
    report.meta.companyRevenue,
  ].filter(Boolean);
  el.sedgProfileSummary.textContent =
    profileParts.length > 0
      ? `Profile: ${profileParts.join(' · ')} (context only; not used in calculations).`
      : 'Profile: not provided (optional; not used in calculations).';

  el.sedgYearSelect.replaceChildren();
  for (const year of report.reportingYears) {
    addNativeOption(el.sedgYearSelect, String(year), String(year));
  }
  const defaultYear =
    report.results.latestYearWithData ??
    report.reportingYears[report.reportingYears.length - 1];
  el.sedgYearSelect.value = String(defaultYear);
  el.sedgEmptyNote.hidden = report.results.yearsWithData.length > 0;

  renderSedgTrend(report);
  renderSedgSummary(report);
  renderSedgSelectedYear(report, defaultYear);
  el.sedgReport.hidden = false;
}

function wireSedgForm() {
  el.sedgAddStationary.addEventListener('click', () => addSedgRow('stationary'));
  el.sedgAddMobile.addEventListener('click', () => addSedgRow('mobile'));
  el.sedgAddElectricity.addEventListener('click', () => addSedgRow('electricity'));
  el.sedgResetBtn.addEventListener('click', resetSedgForm);
  el.sedgForm.addEventListener('submit', handleSedgSubmit);

  el.sedgForm.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const row = target.closest('.sedg-row');
    if (!row) return;
    if (target.matches('.sedg-name-select')) {
      syncSedgRowUnits(row, row.dataset.category);
    } else if (target.matches('.sedg-unit-select')) {
      updateSedgRowPlaceholders(row);
    }
  });

  el.sedgForm.addEventListener('click', (event) => {
    const target = event.target;
    if (target instanceof Element && target.matches('.sedg-remove-btn')) {
      removeSedgRow(target);
    }
  });

  el.sedgYearSelect.addEventListener('change', () => {
    if (lastSedgReport) {
      renderSedgSelectedYear(lastSedgReport, Number(el.sedgYearSelect.value));
    }
  });

  el.sedgExportCsvBtn.addEventListener('click', () => {
    if (!lastSedgReport) return;
    const base = `sedg-scope1-2-${lastSedgReport.reportingYears.join('-')}`;
    downloadFile(
      sedgToCsv(lastSedgReport),
      safeFilename(base, 'csv'),
      'text/csv;charset=utf-8'
    );
  });

  el.sedgExportJsonBtn.addEventListener('click', () => {
    if (!lastSedgReport) return;
    const base = `sedg-scope1-2-${lastSedgReport.reportingYears.join('-')}`;
    downloadFile(
      JSON.stringify(lastSedgReport, null, 2),
      safeFilename(base, 'json'),
      'application/json'
    );
  });

  el.sedgPrintBtn.addEventListener('click', () => window.print());
}

// --- ICLCA 2026 event case study ---

const ICLCA_CATEGORY_COLORS = {
  travel: '#0f766e',
  accommodation: '#2563eb',
  venue: '#d97706',
  catering: '#7c3aed',
  shuttle: '#0891b2',
  materialsWaste: '#64748b',
};

const ICLCA_ZONE_COLORS = ['#0f766e', '#2563eb', '#d97706', '#7c3aed', '#0891b2', '#64748b'];

function formatIclcaTonnes(value) {
  if (!Number.isFinite(value)) return '—';
  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatIclcaKg(value) {
  if (!Number.isFinite(value)) return '—';
  return Number(value).toLocaleString('en-US', { maximumFractionDigits: 1 });
}

function formatIclcaPct(value) {
  if (!Number.isFinite(value)) return '—';
  return `${Number(value).toFixed(1)}%`;
}

function formatIclcaFormNumber(value, digits = 1) {
  if (!Number.isFinite(value)) return '—';
  return Number(value).toLocaleString('en-US', { maximumFractionDigits: digits });
}

function previewNumber(inputEl) {
  const raw = inputEl.value.trim();
  return raw === '' ? null : Number(raw);
}

function fillIclcaMealSelect(select, table, selected) {
  select.replaceChildren();
  for (const [key, factor] of Object.entries(table)) {
    addNativeOption(
      select,
      key,
      `${factor.label} (${formatIclcaFormNumber(factor.value, 2)} kgCO2e/meal)`
    );
  }
  select.value = selected;
}

function createIclcaTravelRow(zoneDef, values) {
  const row = document.createElement('div');
  row.className = 'iclca-travel-row';
  row.dataset.zone = zoneDef.key;

  const zoneCell = document.createElement('div');
  zoneCell.className = 'iclca-travel-zone';
  const zoneName = document.createElement('strong');
  zoneName.textContent = zoneDef.label;
  const zoneNote = document.createElement('small');
  zoneNote.textContent = zoneDef.note;
  zoneCell.append(zoneName, zoneNote);

  const countField = document.createElement('label');
  countField.className = 'iclca-travel-field';
  const countLabel = document.createElement('span');
  countLabel.className = 'iclca-travel-field-label';
  countLabel.textContent = 'People';
  const countInput = document.createElement('input');
  countInput.type = 'number';
  countInput.min = '0';
  countInput.step = '1';
  countInput.inputMode = 'numeric';
  countInput.className = 'iclca-travel-count';
  countInput.value = String(values.count);
  countInput.setAttribute('aria-label', `${zoneDef.label}: participants`);
  countField.append(countLabel, countInput);

  const distanceField = document.createElement('label');
  distanceField.className = 'iclca-travel-field';
  const distanceLabel = document.createElement('span');
  distanceLabel.className = 'iclca-travel-field-label';
  distanceLabel.textContent = 'Round-trip km';
  const distanceInput = document.createElement('input');
  distanceInput.type = 'number';
  distanceInput.min = '0';
  distanceInput.step = 'any';
  distanceInput.inputMode = 'decimal';
  distanceInput.className = 'iclca-travel-distance';
  distanceInput.value = String(values.roundTripKm);
  distanceInput.setAttribute('aria-label', `${zoneDef.label}: round-trip kilometres`);
  distanceField.append(distanceLabel, distanceInput);

  const modeField = document.createElement('label');
  modeField.className = 'iclca-travel-field';
  const modeLabel = document.createElement('span');
  modeLabel.className = 'iclca-travel-field-label';
  modeLabel.textContent = 'How they travel';
  const modeSelect = document.createElement('select');
  modeSelect.className = 'iclca-travel-mode';
  modeSelect.setAttribute('aria-label', `${zoneDef.label}: travel mode`);
  for (const [mode, label] of [
    ['air', 'Flight'],
    ['rail', 'Rail'],
    ['none', 'No travel'],
  ]) {
    addNativeOption(modeSelect, mode, label);
  }
  modeSelect.value = values.mode;
  modeField.append(modeLabel, modeSelect);

  row.append(zoneCell, countField, distanceField, modeField);
  return row;
}

function renderIclcaEventFacts() {
  const fragment = document.createDocumentFragment();
  for (const fact of iclca2026.facts) {
    const card = document.createElement('div');
    card.className = 'iclca-fact';
    const label = document.createElement('small');
    label.textContent = fact.label;
    const value = document.createElement('strong');
    value.textContent = fact.value;
    card.append(label, value);
    fragment.appendChild(card);
  }
  el.iclcaEventFacts.replaceChildren(fragment);
}

function initIclcaForm() {
  const defaults = defaultIclca2026Input(iclca2026);
  el.iclcaEventLine.textContent =
    `${iclca2026.event.name} · ${iclca2026.event.dates} · ${iclca2026.event.city}, ${iclca2026.event.country}`;
  renderIclcaEventFacts();

  const valuesByZone = new Map(defaults.travel.map((zone) => [zone.zone, zone]));
  const fragment = document.createDocumentFragment();
  for (const zoneDef of iclca2026.scenario.travel) {
    fragment.appendChild(createIclcaTravelRow(zoneDef, valuesByZone.get(zoneDef.key)));
  }
  el.iclcaTravelRows.replaceChildren(fragment);

  fillIclcaMealSelect(
    el.iclcaLunchStyle,
    iclca2026.factors.meals.lunch,
    defaults.meals.lunchStyle
  );
  fillIclcaMealSelect(
    el.iclcaGalaStyle,
    iclca2026.factors.meals.gala,
    defaults.meals.galaStyle
  );

  el.iclcaHotelShare.value = String(defaults.hotel.sharePct);
  el.iclcaHotelNights.value = String(defaults.hotel.nights);
  el.iclcaHotelRoomSharing.value = String(defaults.hotel.guestsPerRoom);
  el.iclcaVenueKwh.value = defaults.venue.actualKwh === null ? '' : String(defaults.venue.actualKwh);
  el.iclcaShuttleKm.value = String(defaults.shuttle.busKm);
  el.iclcaShuttleOccupancy.value = String(defaults.shuttle.passengersPerCoach);
  el.iclcaMaterialsPerAttendee.value = String(
    defaults.materialsWaste.perAttendeeKgCO2e
  );
  el.iclcaReport.hidden = true;
  updateIclcaFormSummary();
}

function updateIclcaFormSummary() {
  // A report and its exports must not silently describe an older scenario once
  // the user starts editing the assumptions that produced it.
  if (lastIclcaReport) {
    lastIclcaReport = null;
    el.iclcaReport.hidden = true;
  }
  const localZones = new Set(
    iclca2026.scenario.travel.filter((zone) => zone.local).map((zone) => zone.key)
  );
  const rows = [...el.iclcaTravelRows.querySelectorAll('.iclca-travel-row')];
  let participants = 0;
  let local = 0;
  let participantsValid = rows.length > 0;

  for (const row of rows) {
    const count = previewNumber(row.querySelector('.iclca-travel-count'));
    if (!Number.isInteger(count) || count < 0) {
      participantsValid = false;
      break;
    }
    participants += count;
    if (localZones.has(row.dataset.zone)) local += count;
  }
  if (participantsValid && participants <= 0) participantsValid = false;
  const outOfTown = participants - local;

  el.iclcaParticipantSummary.textContent = participantsValid
    ? `Scenario total: ${formatIclcaFormNumber(participants)} participants · ${formatIclcaFormNumber(local)} local · ${formatIclcaFormNumber(outOfTown)} out-of-town.`
    : 'Enter whole, non-negative participant counts to preview the scenario.';

  const share = previewNumber(el.iclcaHotelShare);
  const nights = previewNumber(el.iclcaHotelNights);
  const guests = previewNumber(el.iclcaHotelRoomSharing);
  const hotelValid =
    Number.isFinite(share) &&
    share >= 0 &&
    share <= 100 &&
    Number.isFinite(nights) &&
    nights >= 0 &&
    Number.isFinite(guests) &&
    guests > 0;
  if (participantsValid && hotelValid) {
    const roomNights = (outOfTown * share * nights) / (100 * guests);
    el.iclcaHotelSummary.textContent =
      `Approx. ${formatIclcaFormNumber(roomNights)} room-nights from ${formatIclcaFormNumber(outOfTown)} out-of-town guests (${formatIclcaFormNumber(share)}% staying, ${formatIclcaFormNumber(nights)} nights, ${formatIclcaFormNumber(guests, 2)} guests per room).`;
  } else {
    el.iclcaHotelSummary.textContent =
      'Enter valid hotel assumptions and participant counts to preview room-nights.';
  }

  const actualKwh = previewNumber(el.iclcaVenueKwh);
  if (actualKwh !== null && Number.isFinite(actualKwh) && actualKwh >= 0) {
    el.iclcaVenueSummary.textContent = `Using actual venue electricity: ${formatIclcaFormNumber(actualKwh)} kWh.`;
  } else if (participantsValid) {
    const estimatedKwh =
      participants * iclca2026.event.coreDays * iclca2026.factors.venueBenchmark.value;
    el.iclcaVenueSummary.textContent =
      `Estimated ${formatIclcaFormNumber(estimatedKwh)} kWh (${iclca2026.factors.venueBenchmark.value} kWh × ${formatIclcaFormNumber(participants)} attendees × ${iclca2026.event.coreDays} core days).`;
  } else {
    el.iclcaVenueSummary.textContent =
      'Enter participant counts to estimate venue electricity.';
  }

  const { lunchDays, galaDinners, coffeeBreaks } = iclca2026.event.mealCounts;
  el.iclcaMealSummary.textContent = participantsValid
    ? `Meals: ${formatIclcaFormNumber(participants * lunchDays)} lunches · ${formatIclcaFormNumber(participants * galaDinners)} gala dinners · ${formatIclcaFormNumber(participants * coffeeBreaks)} coffee-break servings.`
    : 'Enter participant counts to preview meal quantities.';

  const busKm = previewNumber(el.iclcaShuttleKm);
  const passengers = previewNumber(el.iclcaShuttleOccupancy);
  if (Number.isFinite(busKm) && busKm >= 0 && Number.isFinite(passengers) && passengers > 0) {
    el.iclcaShuttleSummary.textContent =
      `Coach travel: ${formatIclcaFormNumber(busKm)} km × ${formatIclcaFormNumber(passengers)} passengers = ${formatIclcaFormNumber(busKm * passengers)} passenger-km.`;
  } else {
    el.iclcaShuttleSummary.textContent =
      'Enter a non-negative coach distance and a positive passenger load to preview bus travel.';
  }

  const perAttendee = previewNumber(el.iclcaMaterialsPerAttendee);
  if (participantsValid && Number.isFinite(perAttendee) && perAttendee >= 0) {
    el.iclcaMaterialsSummary.textContent =
      `Materials & waste: ${formatIclcaFormNumber(perAttendee, 2)} kgCO2e × ${formatIclcaFormNumber(participants)} attendees = ${formatIclcaFormNumber(participants * perAttendee)} kgCO2e.`;
  } else {
    el.iclcaMaterialsSummary.textContent =
      'Enter participant counts and a non-negative per-attendee value to preview materials and waste.';
  }
}

function collectIclcaInput() {
  const travel = [...el.iclcaTravelRows.querySelectorAll('.iclca-travel-row')].map((row) => ({
    zone: row.dataset.zone,
    count: numberValue(row.querySelector('.iclca-travel-count')),
    roundTripKm: numberValue(row.querySelector('.iclca-travel-distance')),
    mode: row.querySelector('.iclca-travel-mode').value,
  }));
  return {
    travel,
    hotel: {
      sharePct: numberValue(el.iclcaHotelShare),
      nights: numberValue(el.iclcaHotelNights),
      guestsPerRoom: numberValue(el.iclcaHotelRoomSharing),
    },
    venue: { actualKwh: optionalNumberValue(el.iclcaVenueKwh) },
    meals: {
      lunchStyle: el.iclcaLunchStyle.value,
      galaStyle: el.iclcaGalaStyle.value,
    },
    shuttle: {
      busKm: numberValue(el.iclcaShuttleKm),
      passengersPerCoach: numberValue(el.iclcaShuttleOccupancy),
    },
    materialsWaste: {
      perAttendeeKgCO2e: numberValue(el.iclcaMaterialsPerAttendee),
    },
  };
}

function resetIclcaForm() {
  clearError();
  lastIclcaReport = null;
  el.iclcaReport.hidden = true;
  initIclcaForm();
}

function handleIclcaSubmit(event) {
  event.preventDefault();
  clearError();

  try {
    const input = collectIclcaInput();
    lastIclcaReport = calculateIclca2026(input, iclca2026);
    setMode('iclca');
    renderIclcaReport(lastIclcaReport);
    el.iclcaReport.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    lastIclcaReport = null;
    el.iclcaReport.hidden = true;
    showError(err.message);
    el.error.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function renderIclcaBarChart(container, entries, { ariaLabel, showShare = false }) {
  const visible = entries.filter((entry) => entry.value > 0);
  if (visible.length === 0) {
    const message = document.createElement('p');
    message.className = 'chart-empty';
    message.textContent = 'No emissions in this category for the current scenario.';
    container.replaceChildren(message);
    return;
  }

  const rowHeight = 30;
  const labelWidth = 200;
  const barLeft = labelWidth + 8;
  const barMax = 300;
  const valueWidth = 150;
  const width = barLeft + barMax + valueWidth + 12;
  const height = visible.length * rowHeight + 6;
  const max = Math.max(...visible.map((entry) => entry.value));
  const svg = createSvgNode('svg', {
    viewBox: `0 0 ${width} ${height}`,
    width: '100%',
    role: 'img',
    'aria-label': ariaLabel,
  });

  visible.forEach((entry, index) => {
    const y = index * rowHeight + 4;
    const label = createSvgNode('text', {
      x: 0,
      y: y + 14,
      'font-size': 12,
      fill: '#475569',
    });
    label.appendChild(createSvgNode('title', {}, entry.label));
    label.appendChild(document.createTextNode(truncateLabel(entry.label, 33)));
    svg.appendChild(label);

    const barLength = Math.max(2, Math.round((entry.value / max) * barMax));
    svg.appendChild(
      createSvgNode('rect', {
        x: barLeft,
        y,
        width: barLength,
        height: 20,
        rx: 3,
        fill: entry.color,
      })
    );
    const valueText = showShare && entry.detail
      ? `${formatIclcaTonnes(entry.value)} t (${entry.detail})`
      : `${formatIclcaTonnes(entry.value)} t`;
    svg.appendChild(
      createSvgNode(
        'text',
        {
          x: barLeft + barLength + 6,
          y: y + 15,
          'font-size': 11,
          fill: '#0f172a',
        },
        valueText
      )
    );
  });
  container.replaceChildren(svg);
}

function renderIclcaActions(report) {
  const fragment = document.createDocumentFragment();
  const sections = [
    ['Biggest levers', report.actions.filter((action) => action.tier === 'major')],
    ['Operational quick wins', report.actions.filter((action) => action.tier === 'quick')],
  ];
  let count = 0;

  for (const [label, actions] of sections) {
    if (actions.length === 0) continue;
    count += actions.length;
    const heading = document.createElement('div');
    heading.className = 'action-tier';
    heading.textContent = label;
    fragment.appendChild(heading);
    for (const action of actions) {
      const item = document.createElement('div');
      item.className = 'action-item';
      const copy = document.createElement('div');
      const title = document.createElement('h4');
      title.textContent = action.title;
      const detail = document.createElement('p');
      detail.textContent = action.detail;
      copy.append(title, detail);
      const saving = document.createElement('div');
      saving.className = 'action-saving';
      saving.textContent = `Save ${formatIclcaTonnes(action.savingTonnes)} tCO2e`;
      const small = document.createElement('small');
      small.textContent = 'indicative saving';
      saving.appendChild(small);
      item.append(copy, saving);
      const wrapper = document.createElement('div');
      wrapper.className = 'action-wrap';
      wrapper.appendChild(item);
      fragment.appendChild(wrapper);
    }
  }

  if (count === 0) {
    const message = document.createElement('p');
    message.className = 'chart-empty';
    message.textContent = 'No quantified actions are available for the current scenario.';
    fragment.appendChild(message);
  }
  el.iclcaActionList.replaceChildren(fragment);
}

function renderIclcaFacts(report) {
  const sourceNumbers = new Map(
    report.sources.map((source, index) => [source.id, index + 1])
  );
  const fragment = document.createDocumentFragment();
  for (const fact of report.facts) {
    const li = document.createElement('li');
    const label = document.createElement('strong');
    label.textContent = `${fact.label}: `;
    li.appendChild(label);
    li.appendChild(document.createTextNode(fact.value));
    if (fact.sourceIds?.length) {
      const sup = document.createElement('sup');
      fact.sourceIds.forEach((sourceId, index) => {
        if (index > 0) sup.appendChild(document.createTextNode(','));
        const number = sourceNumbers.get(sourceId);
        if (number) {
          const link = document.createElement('a');
          link.href = `#iclca-source-${sourceId}`;
          link.textContent = `[${number}]`;
          sup.appendChild(link);
        }
      });
      li.append(' ', sup);
    }
    fragment.appendChild(li);
  }
  el.iclcaKnownFacts.replaceChildren(fragment);

  const assumptions = document.createDocumentFragment();
  for (const assumption of report.assumptions) {
    const li = document.createElement('li');
    const label = document.createElement('strong');
    label.textContent = `${assumption.label}: `;
    li.appendChild(label);
    li.appendChild(document.createTextNode(assumption.value));
    if (assumption.note) {
      const note = document.createElement('span');
      note.className = 'subtle';
      note.textContent = ` ${assumption.note}`;
      li.appendChild(note);
    }
    assumptions.appendChild(li);
  }
  el.iclcaAssumptions.replaceChildren(assumptions);

  const gaps = document.createDocumentFragment();
  for (const gap of report.dataGaps) {
    const li = document.createElement('li');
    li.textContent = gap;
    gaps.appendChild(li);
  }
  el.iclcaDataGaps.replaceChildren(gaps);

  const exclusions = document.createDocumentFragment();
  for (const exclusion of report.exclusions) {
    const li = document.createElement('li');
    li.textContent = exclusion;
    exclusions.appendChild(li);
  }
  el.iclcaExclusions.replaceChildren(exclusions);
}

function renderIclcaSources(report) {
  const fragment = document.createDocumentFragment();
  for (const source of report.sources) {
    const li = document.createElement('li');
    li.id = `iclca-source-${source.id}`;
    const title = document.createElement('span');
    title.className = 'iclca-source-title';
    title.textContent = source.title;
    li.appendChild(title);
    li.appendChild(document.createElement('br'));
    const meta = document.createElement('span');
    meta.className = 'iclca-source-meta';
    meta.textContent = `${source.publisher ?? 'Publisher not stated'}${source.accessed ? ` · accessed ${source.accessed}` : ''}`;
    li.appendChild(meta);
    li.appendChild(document.createElement('br'));
    const link = document.createElement('a');
    link.className = 'iclca-source-url';
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = source.url;
    li.appendChild(link);
    if (source.note) {
      const note = document.createElement('div');
      note.className = 'subtle';
      note.textContent = source.note;
      li.appendChild(note);
    }
    fragment.appendChild(li);
  }
  el.iclcaSources.replaceChildren(fragment);
}

function renderIclcaReport(report) {
  const r = report.results;
  el.iclcaReportTitle.textContent = `${report.event.shortName} Event Carbon Snapshot`;
  el.iclcaReportMeta.textContent =
    `${report.event.dates} · ${report.event.city}, ${report.event.country} · ` +
    `${report.participants.total} participants included (published reports: more than ${report.event.reportedParticipants} from ${report.event.countries} countries) · ` +
    `Factor set: ${report.factorSetVersion} · Calculated: ${formatReportDate(report.calculatedAt)}`;

  el.iclcaStatTotal.textContent = formatIclcaTonnes(r.totalKgCO2e / 1000);
  el.iclcaStatPerAttendee.textContent = formatIclcaKg(r.perAttendeeKgCO2e);
  el.iclcaStatPerDay.textContent = formatIclcaKg(r.perAttendeeCoreDayKgCO2e);
  el.iclcaStatTravelShare.textContent = formatIclcaPct(r.byCategory.travel.sharePct);

  const categoryEntries = Object.entries(r.byCategory)
    .map(([key, category]) => ({
      label: category.label,
      value: category.kg / 1000,
      color: ICLCA_CATEGORY_COLORS[key],
      detail: `${category.sharePct.toFixed(1)}%`,
    }))
    .sort((a, b) => b.value - a.value);
  renderIclcaBarChart(el.iclcaCategoryChart, categoryEntries, {
    ariaLabel: 'ICLCA 2026 emissions by category in tonnes of CO2 equivalent',
    showShare: true,
  });

  const tableFragment = document.createDocumentFragment();
  for (const [key, category] of Object.entries(r.byCategory).sort(
    (a, b) => b[1].kg - a[1].kg
  )) {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = category.label;
    const tonnes = document.createElement('td');
    tonnes.className = 'num';
    tonnes.textContent = formatIclcaTonnes(category.kg / 1000);
    const share = document.createElement('td');
    share.className = 'num';
    share.textContent = formatIclcaPct(category.sharePct);
    tr.append(th, tonnes, share);
    tableFragment.appendChild(tr);
  }
  const totalRow = document.createElement('tr');
  totalRow.className = 'total-row';
  const totalLabel = document.createElement('th');
  totalLabel.scope = 'row';
  totalLabel.textContent = 'Total';
  const totalValue = document.createElement('td');
  totalValue.className = 'num';
  totalValue.textContent = formatIclcaTonnes(r.totalKgCO2e / 1000);
  const totalShare = document.createElement('td');
  totalShare.className = 'num';
  totalShare.textContent = '100.0%';
  totalRow.append(totalLabel, totalValue, totalShare);
  tableFragment.appendChild(totalRow);
  el.iclcaCategoryTableBody.replaceChildren(tableFragment);

  const travelEntries = r.travel.byZone
    .map((zone, index) => ({
      label: zone.label,
      value: zone.kg / 1000,
      color: ICLCA_ZONE_COLORS[index % ICLCA_ZONE_COLORS.length],
    }))
    .filter((entry) => entry.value > 0)
    .sort((a, b) => b.value - a.value);
  renderIclcaBarChart(el.iclcaTravelChart, travelEntries, {
    ariaLabel: 'ICLCA 2026 travel emissions by origin zone in tonnes of CO2 equivalent',
  });

  renderIclcaActions(report);
  renderIclcaFacts(report);
  renderIclcaSources(report);
  el.iclcaMethodology.textContent = report.methodology;
  el.iclcaReport.hidden = false;
}

function wireIclcaForm() {
  el.iclcaForm.addEventListener('submit', handleIclcaSubmit);
  el.iclcaForm.addEventListener('input', updateIclcaFormSummary);
  el.iclcaForm.addEventListener('change', updateIclcaFormSummary);
  el.iclcaResetBtn.addEventListener('click', resetIclcaForm);
  el.iclcaEditBtn.addEventListener('click', () => {
    el.iclcaCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  el.iclcaExportCsvBtn.addEventListener('click', () => {
    if (!lastIclcaReport) return;
    downloadFile(
      iclca2026ToCsv(lastIclcaReport),
      safeFilename('iclca-2026-event-carbon-snapshot', 'csv'),
      'text/csv;charset=utf-8'
    );
  });
  el.iclcaExportJsonBtn.addEventListener('click', () => {
    if (!lastIclcaReport) return;
    downloadFile(
      JSON.stringify(lastIclcaReport, null, 2),
      safeFilename('iclca-2026-event-carbon-snapshot', 'json'),
      'application/json'
    );
  });
  el.iclcaPrintBtn.addEventListener('click', () => window.print());
}

async function init() {
  try {
    const [factorsRes, tier1Res, sedgRes, iclcaRes] = await Promise.all([
      fetch('./data/factors.json'),
      fetch('./data/tier1.json'),
      fetch('./data/sedg.json'),
      fetch('./data/iclca2026.json'),
    ]);
    if (!factorsRes.ok) throw new Error(`HTTP ${factorsRes.status} loading factors.json`);
    if (!tier1Res.ok) throw new Error(`HTTP ${tier1Res.status} loading tier1.json`);
    if (!sedgRes.ok) throw new Error(`HTTP ${sedgRes.status} loading sedg.json`);
    if (!iclcaRes.ok) throw new Error(`HTTP ${iclcaRes.status} loading iclca2026.json`);
    factorSet = await factorsRes.json();
    tier1 = await tier1Res.json();
    sedg = await sedgRes.json();
    iclca2026 = await iclcaRes.json();
    el.badge.textContent = `Dataset: ${factorSet.factorSetVersion} (${factorSet.region})`;
  } catch (err) {
    el.badge.textContent = 'Dataset failed to load';
    el.addRowBtn.disabled = true;
    el.submitBtn.disabled = true;
    el.t1RunBtn.disabled = true;
    el.sedgRunBtn.disabled = true;
    el.sedgResetBtn.disabled = true;
    el.iclcaCalculateBtn.disabled = true;
    el.iclcaResetBtn.disabled = true;
    showError(`Could not load data: ${err.message}`);
    return;
  }

  populateSelect(el.t1Host, tier1.hostRegions);
  populateSelect(el.t1Budget, tier1.budgetTiers);
  populateSelect(el.t1Interaction, tier1.interactionLevels);
  initSedgForm();
  wireSedgForm();
  initIclcaForm();
  wireIclcaForm();

  el.tabIclca.addEventListener('click', () => {
    clearError();
    setMode('iclca');
  });
  el.tabTier1.addEventListener('click', () => {
    clearError();
    setMode('tier1');
  });
  el.tabTier2.addEventListener('click', () => {
    clearError();
    setMode('tier2');
  });
  el.tabSedg.addEventListener('click', () => {
    clearError();
    setMode('sedg');
  });
  el.tier1Form.addEventListener('submit', handleTier1Submit);
  el.t1ExportCsvBtn.addEventListener('click', () => {
    if (!lastTier1Report) return;
    downloadFile(
      tier1ToCsv(lastTier1Report),
      safeFilename(`tier1-screening-${lastTier1Input?.headcount ?? 'report'}`, 'csv'),
      'text/csv;charset=utf-8'
    );
  });
  el.t1ShareBtn.addEventListener('click', copyTier1ShareLink);
  el.t1PrintBtn.addEventListener('click', () => window.print());

  let initialMode = 'iclca';
  const sharedTier1 = decodeTier1Query(window.location.search);
  if (sharedTier1) {
    initialMode = 'tier1';
    try {
      lastTier1Report = screenTier1(sharedTier1, factorSet, tier1);
      lastTier1Input = normalizeTier1Input(sharedTier1);
      populateTier1Form(lastTier1Input);
      renderTier1Report(lastTier1Report);
    } catch (err) {
      lastTier1Report = null;
      lastTier1Input = null;
      el.tier1Report.hidden = true;
      showError(err.message);
    }
  }

  el.list.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.matches('.remove-row-btn')) {
      e.target.closest('.activity-row')?.remove();
    }
  });

  el.list.addEventListener('change', (e) => {
    if (e.target instanceof Element && e.target.matches('.factor-select')) {
      syncUnitLabel(e.target.closest('.activity-row'));
    }
  });

  el.addRowBtn.addEventListener('click', addActivityRow);
  el.form.addEventListener('submit', handleCalculate);

  el.exportJsonBtn.addEventListener('click', () => {
    if (!lastReport) return;
    downloadFile(
      JSON.stringify(lastReport, null, 2),
      safeFilename(`${lastReport.meta.name}-${lastReport.meta.year}`, 'json'),
      'application/json'
    );
  });

  el.exportCsvBtn.addEventListener('click', () => {
    if (!lastReport) return;
    downloadFile(
      reportToCsv(lastReport),
      safeFilename(`${lastReport.meta.name}-${lastReport.meta.year}`, 'csv'),
      'text/csv;charset=utf-8'
    );
  });

  el.printBtn.addEventListener('click', () => window.print());

  addActivityRow();
  setMode(initialMode);
}

init();
