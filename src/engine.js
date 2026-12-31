const SCHEMA_VERSION = '2.0';
const VALID_SCOPES = new Set([1, 2, 3]);

const round = (value, decimals = 4) => Number(value.toFixed(decimals));

export function calculateSummitGHG(summit, factorSet) {
  if (!factorSet || typeof factorSet.factors !== 'object' || factorSet.factors === null) {
    throw new Error('factorSet.factors must be an object');
  }

  const attendees = summit?.meta?.attendees;
  if (!Number.isInteger(attendees) || attendees <= 0) {
    throw new Error('meta.attendees must be a positive integer');
  }
  if (!Array.isArray(summit?.activities)) {
    throw new Error('activities must be an array');
  }

  const byScope = { 1: 0, 2: 0, 3: 0 };
  const categoryTotals = Object.create(null);
  const breakdown = [];
  let totalKgCO2e = 0;

  for (const item of summit.activities) {
    if (!item || typeof item !== 'object' || typeof item.factorKey !== 'string') {
      throw new Error('Each activity must have a string factorKey');
    }
    if (!Object.hasOwn(factorSet.factors, item.factorKey)) {
      throw new Error(`Unknown emission factor: "${item.factorKey}"`);
    }

    const factor = factorSet.factors[item.factorKey];
    if (!VALID_SCOPES.has(factor.scope)) {
      throw new Error(`Invalid scope on factor "${item.factorKey}"`);
    }
    if (!Number.isFinite(factor.kgCO2ePerUnit) || factor.kgCO2ePerUnit < 0) {
      throw new Error(`Invalid kgCO2ePerUnit on factor "${item.factorKey}"`);
    }
    if (!Number.isFinite(item.quantity) || item.quantity < 0) {
      throw new Error(`Invalid quantity for "${item.factorKey}": ${item.quantity}`);
    }

    const kgCO2e = item.quantity * factor.kgCO2ePerUnit;
    totalKgCO2e += kgCO2e;
    byScope[factor.scope] += kgCO2e;
    categoryTotals[factor.category] = (categoryTotals[factor.category] ?? 0) + kgCO2e;

    breakdown.push({
      factorKey: item.factorKey,
      label: factor.label,
      category: factor.category,
      scope: factor.scope,
      quantity: item.quantity,
      unit: factor.unit,
      kgCO2e: round(kgCO2e),
    });
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    calculatedAt: new Date().toISOString(),
    factorSetVersion:
      typeof factorSet.factorSetVersion === 'string' ? factorSet.factorSetVersion : 'UNKNOWN',
    meta: { ...summit.meta },
    inputs: summit.activities.map((a) => ({ factorKey: a.factorKey, quantity: a.quantity })),
    results: {
      totalKgCO2e: round(totalKgCO2e),
      totalTonnesCO2e: round(totalKgCO2e / 1000),
      kgCO2ePerAttendee: round(totalKgCO2e / attendees),
      byScope: {
        1: round(byScope[1]),
        2: round(byScope[2]),
        3: round(byScope[3]),
      },
      byCategory: Object.fromEntries(
        Object.entries(categoryTotals).map(([k, v]) => [k, round(v)])
      ),
      breakdown,
    },
  };
}

// --- Tier-1 low-data screening (surrogate model) ---

function requireFactor(factorSet, key) {
  if (!Object.hasOwn(factorSet.factors, key)) {
    throw new Error(`Unknown emission factor: "${key}"`);
  }
  const factor = factorSet.factors[key];
  if (!Number.isFinite(factor.kgCO2ePerUnit) || factor.kgCO2ePerUnit < 0) {
    throw new Error(`Invalid kgCO2ePerUnit on factor "${key}"`);
  }
  return factor;
}

function lookupOwn(map, key, label) {
  if (map !== null && typeof map === 'object' && Object.hasOwn(map, key)) {
    return map[key];
  }
  throw new Error(`Invalid ${label}: "${key}"`);
}

export function screenTier1(input, factorSet, tier1) {
  if (!factorSet || typeof factorSet.factors !== 'object' || factorSet.factors === null) {
    throw new Error('factorSet.factors must be an object');
  }
  if (!tier1 || typeof tier1 !== 'object') {
    throw new Error('tier1 defaults must be an object');
  }
  for (const section of ['regions', 'hostRegions', 'budgetTiers', 'interactionLevels', 'constants']) {
    if (tier1[section] === null || typeof tier1[section] !== 'object') {
      throw new Error(`tier1.${section} must be an object`);
    }
  }

  const flightFactor = requireFactor(factorSet, 'flight_economy_pkm');
  const hotelFactor = requireFactor(factorSet, 'hotel_night');
  const cateringFactor = requireFactor(factorSet, 'catering_meal_standard');

  const headcount = input?.headcount;
  if (!Number.isInteger(headcount) || headcount <= 0) {
    throw new Error('headcount must be a positive integer');
  }
  const durationDays = input?.durationDays;
  if (!Number.isInteger(durationDays) || durationDays <= 0) {
    throw new Error('durationDays must be a positive integer');
  }

  const host = lookupOwn(tier1.hostRegions, input?.hostRegion, 'hostRegion');
  if (!Number.isFinite(host.gridKgCO2ePerKwh) || host.gridKgCO2ePerKwh < 0) {
    throw new Error(`Invalid gridKgCO2ePerKwh on host region "${input.hostRegion}"`);
  }
  const budget = lookupOwn(tier1.budgetTiers, input?.budgetTier, 'budgetTier');
  if (
    !Number.isFinite(budget.cateringMultiplier) || budget.cateringMultiplier < 0 ||
    !Number.isFinite(budget.hotelMultiplier) || budget.hotelMultiplier < 0
  ) {
    throw new Error(`Invalid multiplier on budget tier "${input.budgetTier}"`);
  }
  const interaction = lookupOwn(tier1.interactionLevels, input?.interactionLevel, 'interactionLevel');
  const virtualShare = interaction.virtualShare;
  if (!Number.isFinite(virtualShare) || virtualShare < 0 || virtualShare > 1) {
    throw new Error(`Invalid virtualShare on interaction level "${input.interactionLevel}"`);
  }

  const C = tier1.constants;
  const requiredConstants = [
    'railKgCO2ePerPkm',
    'radiativeForcingMultiplier',
    'multiPurposeTripAttribution',
    'venueKwhPerAttendeeDay',
    'mealsPerAttendeeDay',
    'materialsKgCO2ePerAttendee',
    'digitalKgCO2ePerAttendeeDay',
    'presentationRate',
  ];
  for (const key of requiredConstants) {
    if (!Number.isFinite(C[key]) || C[key] < 0) {
      throw new Error(`Invalid tier1 constant "${key}"`);
    }
  }

  const shares = input?.originShares;
  if (shares === null || typeof shares !== 'object') {
    throw new Error('originShares must be an object');
  }

  const regionTotals = Object.create(null);
  let shareSum = 0;
  for (const regionKey of Object.keys(tier1.regions)) {
    const region = tier1.regions[regionKey];
    if (!Number.isFinite(region.avgRoundTripKm) || region.avgRoundTripKm < 0) {
      throw new Error(`Invalid avgRoundTripKm on region "${regionKey}"`);
    }
    if (!Number.isFinite(region.flightShare) || region.flightShare < 0 || region.flightShare > 1) {
      throw new Error(`Invalid flightShare on region "${regionKey}"`);
    }
    const share = shares[regionKey];
    if (!Number.isFinite(share) || share < 0) {
      throw new Error(`Invalid origin share for "${regionKey}": ${share}`);
    }
    regionTotals[regionKey] = share;
    shareSum += share;
  }
  if (shareSum <= 0) {
    throw new Error('originShares must have a positive sum');
  }

  const inPerson = headcount * (1 - virtualShare);
  const virtual = headcount * virtualShare;
  const nights = Math.max(1, durationDays - 1);
  const RF = C.radiativeForcingMultiplier;
  const alpha = C.multiPurposeTripAttribution;

  const byCategory = Object.create(null);
  let scope2 = 0;
  let scope3 = 0;

  let transport = 0;
  for (const regionKey of Object.keys(tier1.regions)) {
    const region = tier1.regions[regionKey];
    const share = regionTotals[regionKey] / shareSum;
    const delegates = headcount * share;
    const distance = region.avgRoundTripKm;
    const flight = delegates * distance * region.flightShare * flightFactor.kgCO2ePerUnit * RF;
    const ground = delegates * distance * (1 - region.flightShare) * C.railKgCO2ePerPkm;
    transport += (flight + ground) * alpha;
  }
  byCategory.transport = transport;
  scope3 += transport;

  const accommodation = inPerson * nights * hotelFactor.kgCO2ePerUnit * budget.hotelMultiplier;
  byCategory.accommodation = accommodation;
  scope3 += accommodation;

  const venue = inPerson * durationDays * C.venueKwhPerAttendeeDay * host.gridKgCO2ePerKwh;
  byCategory.venue = venue;
  scope2 += venue;

  const catering =
    inPerson * durationDays * C.mealsPerAttendeeDay * cateringFactor.kgCO2ePerUnit * budget.cateringMultiplier;
  byCategory.catering = catering;
  scope3 += catering;

  const materials = inPerson * C.materialsKgCO2ePerAttendee;
  byCategory.materials = materials;
  scope3 += materials;

  const digital = virtual * durationDays * C.digitalKgCO2ePerAttendeeDay;
  byCategory.digital = digital;
  scope2 += digital;

  const organiser = venue + catering + materials + digital;
  const delegate = transport + accommodation;
  const totalKgCO2e = organiser + delegate;
  const participantDays = headcount * durationDays;
  const presentations = Math.max(1, Math.round(headcount * C.presentationRate));

  return {
    schemaVersion: SCHEMA_VERSION,
    calculatedAt: new Date().toISOString(),
    factorSetVersion:
      typeof factorSet.factorSetVersion === 'string' ? factorSet.factorSetVersion : 'UNKNOWN',
    tier1Version: typeof tier1.schemaVersion === 'string' ? tier1.schemaVersion : 'UNKNOWN',
    mode: 'tier1',
    results: {
      totalKgCO2e: round(totalKgCO2e),
      totalTonnesCO2e: round(totalKgCO2e / 1000),
      kgCO2ePerParticipantDay: round(totalKgCO2e / participantDays),
      kgCO2ePerPresentation: round(totalKgCO2e / presentations),
      byScope: {
        1: round(0),
        2: round(scope2),
        3: round(scope3),
      },
      byCategory: Object.fromEntries(
        Object.entries(byCategory).map(([k, v]) => [k, round(v)])
      ),
      attribution: {
        organiser: round(organiser),
        delegate: round(delegate),
      },
      equity: {
        virtualShare: round(virtualShare),
        intercontinentalShare: round((regionTotals.intercontinental ?? 0) / shareSum),
        inPersonDelegates: Math.round(inPerson),
        virtualDelegates: Math.round(virtual),
      },
    },
  };
}

// --- shared export helpers ---

export function csvCell(value) {
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  return `"${str.replaceAll('"', '""')}"`;
}

export function tier1ToCsv(report) {
  if (!report || typeof report !== 'object' || !report.results) {
    throw new Error('A Tier-1 report is required');
  }
  const r = report.results;
  const rows = [
    ['Section', 'Metric', 'Value', 'Unit'],
    ['Summary', 'Total emissions', r.totalTonnesCO2e, 'tCO2e'],
    ['Summary', 'Intensity', r.kgCO2ePerParticipantDay, 'kgCO2e/participant-day'],
    ['Summary', 'Per presentation', r.kgCO2ePerPresentation, 'kgCO2e/presentation'],
    ['Scope', 'Scope 1', r.byScope[1], 'kgCO2e'],
    ['Scope', 'Scope 2', r.byScope[2], 'kgCO2e'],
    ['Scope', 'Scope 3', r.byScope[3], 'kgCO2e'],
    ['Category', 'Transport', r.byCategory.transport, 'kgCO2e'],
    ['Category', 'Accommodation', r.byCategory.accommodation, 'kgCO2e'],
    ['Category', 'Venue energy', r.byCategory.venue, 'kgCO2e'],
    ['Category', 'Catering', r.byCategory.catering, 'kgCO2e'],
    ['Category', 'Materials & waste', r.byCategory.materials, 'kgCO2e'],
    ['Category', 'Digital ICT', r.byCategory.digital, 'kgCO2e'],
    ['Attribution', 'Organiser-controlled (Eorg)', r.attribution.organiser, 'kgCO2e'],
    ['Attribution', 'Delegate-induced (Edel)', r.attribution.delegate, 'kgCO2e'],
    ['Equity', 'Virtual share', r.equity.virtualShare, 'share (0-1)'],
    ['Equity', 'Intercontinental share', r.equity.intercontinentalShare, 'share (0-1)'],
    ['Equity', 'In-person delegates', r.equity.inPersonDelegates, 'delegates'],
    ['Equity', 'Virtual delegates', r.equity.virtualDelegates, 'delegates'],
    ['Meta', 'Factor set', report.factorSetVersion, ''],
    ['Meta', 'Tier 1 version', report.tier1Version, ''],
    ['Meta', 'Calculated', report.calculatedAt, ''],
  ];
  return rows.map((row) => row.map(csvCell).join(',')).join('\n');
}

const TIER1_QUERY_FIELDS = [
  'headcount',
  'duration',
  'host',
  'budget',
  'interaction',
  'local',
  'regional',
  'intercontinental',
];

export function encodeTier1Query(input) {
  if (!input || typeof input !== 'object' || !input.originShares) {
    throw new Error('A Tier-1 input object is required');
  }
  const params = new URLSearchParams();
  params.set('headcount', String(input.headcount));
  params.set('duration', String(input.durationDays));
  params.set('host', String(input.hostRegion));
  params.set('budget', String(input.budgetTier));
  params.set('interaction', String(input.interactionLevel));
  params.set('local', String(input.originShares.local));
  params.set('regional', String(input.originShares.regional));
  params.set('intercontinental', String(input.originShares.intercontinental));
  return params.toString();
}

export function decodeTier1Query(query) {
  const raw = String(query ?? '').replace(/^\?/, '');
  if (!raw) return null;
  const params = new URLSearchParams(raw);
  for (const key of TIER1_QUERY_FIELDS) {
    if (!params.has(key) || params.get(key) === '') return null;
  }
  const numeric = {
    headcount: Number(params.get('headcount')),
    duration: Number(params.get('duration')),
    local: Number(params.get('local')),
    regional: Number(params.get('regional')),
    intercontinental: Number(params.get('intercontinental')),
  };
  if (!Object.values(numeric).every(Number.isFinite)) return null;
  return {
    headcount: numeric.headcount,
    durationDays: numeric.duration,
    hostRegion: params.get('host'),
    budgetTier: params.get('budget'),
    interactionLevel: params.get('interaction'),
    originShares: {
      local: numeric.local,
      regional: numeric.regional,
      intercontinental: numeric.intercontinental,
    },
  };
}

// --- SEDG organisational Scope 1 + Scope 2 calculator ---

const SEDG_REPORT_SCHEMA_VERSION = '1.0';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeSedgValue(value, context) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${context} must be a finite number`);
  }
  if (value < 0) {
    throw new Error(`${context} must be non-negative`);
  }
  return value;
}

function validateSedgData(sedg) {
  if (!isRecord(sedg)) throw new Error('A SEDG factor set is required');
  if (!Array.isArray(sedg.reportingYears) || sedg.reportingYears.length === 0) {
    throw new Error('sedg.reportingYears must be a non-empty array');
  }
  if (
    !sedg.reportingYears.every(
      (year, index, years) =>
        Number.isInteger(year) && (index === 0 || year > years[index - 1])
    )
  ) {
    throw new Error('sedg.reportingYears must contain unique, increasing integer years');
  }
  for (const section of ['stationary', 'mobile', 'electricity', 'electricityUnits', 'limits']) {
    if (!isRecord(sedg[section])) throw new Error(`sedg.${section} must be an object`);
  }
  for (const field of ['stationaryRows', 'mobileRows', 'electricityRows']) {
    if (!Number.isInteger(sedg.limits[field]) || sedg.limits[field] < 1) {
      throw new Error(`sedg.limits.${field} must be a positive integer`);
    }
  }
  for (const [unit, multiplier] of Object.entries(sedg.electricityUnits)) {
    if (!Number.isFinite(multiplier) || multiplier <= 0) {
      throw new Error(`Invalid electricityUnit "${unit}" in SEDG data`);
    }
  }
  if (sedg.profile !== undefined && !isRecord(sedg.profile)) {
    throw new Error('sedg.profile must be an object');
  }
}

function normalizeSedgMeta(input, sedg) {
  const empty = { industry: '', companySize: '', companyRevenue: '' };
  if (input.meta === undefined) return empty;
  if (!isRecord(input.meta)) throw new Error('meta must be an object');

  const profile = sedg.profile ?? {};
  const fields = [
    ['industry', 'industries'],
    ['companySize', 'companySizes'],
    ['companyRevenue', 'companyRevenues'],
  ];
  const normalized = { ...empty };
  for (const [field, optionKey] of fields) {
    const raw = input.meta[field];
    if (raw === null || raw === undefined || raw === '') continue;
    if (typeof raw !== 'string') throw new Error(`meta.${field} must be a string`);
    const options = profile[optionKey];
    if (!Array.isArray(options) || !options.includes(raw)) {
      throw new Error(`Invalid ${field}: "${raw}"`);
    }
    normalized[field] = raw;
  }
  return normalized;
}

function normalizeSedgRows(input, category, sedg, yearSet) {
  const rawRows = input[category] === undefined ? [] : input[category];
  if (!Array.isArray(rawRows)) throw new Error(`${category} must be an array`);
  const limitKey = category === 'electricity' ? 'electricityRows' : `${category}Rows`;
  const limit = sedg.limits[limitKey];
  if (rawRows.length > limit) {
    throw new Error(`Too many ${category} rows: maximum is ${limit}`);
  }

  const factorTable = sedg[category];
  const isElectricity = category === 'electricity';
  const fieldKey = isElectricity ? 'region' : 'fuel';
  const valueLabel = isElectricity ? 'electricity region' : `${category} fuel`;
  const normalized = [];

  rawRows.forEach((row, index) => {
    const label = `${category} row ${index + 1}`;
    if (!isRecord(row)) throw new Error(`${label} must be an object`);

    const rawName = row[fieldKey];
    if (rawName !== null && rawName !== undefined && typeof rawName !== 'string') {
      throw new Error(`${label}.${fieldKey} must be a string`);
    }
    const name = rawName ?? '';
    const rawUnit = row.unit;
    if (rawUnit !== null && rawUnit !== undefined && typeof rawUnit !== 'string') {
      throw new Error(`${label}.unit must be a string`);
    }
    const unit = rawUnit ?? '';
    const rawQuantities = row.quantities;
    if (rawQuantities !== undefined && rawQuantities !== null && !isRecord(rawQuantities)) {
      throw new Error(`${label}.quantities must be an object`);
    }
    const rawYearValues = rawQuantities ?? {};
    for (const key of Object.keys(rawYearValues)) {
      if (!yearSet.has(key)) {
        throw new Error(`${label} has an unknown reporting year: "${key}"`);
      }
    }

    const quantities = {};
    let hasQuantity = false;
    for (const year of sedg.reportingYears) {
      const quantity = normalizeSedgValue(rawYearValues[year], `${label} quantity for ${year}`);
      quantities[year] = quantity;
      if (quantity !== null) hasQuantity = true;
    }

    // An untouched row (including placeholder unit) is harmless and omitted.
    if (name === '') {
      if (hasQuantity) throw new Error(`${label} has quantities but no ${fieldKey} selected`);
      return;
    }
    if (!Object.hasOwn(factorTable, name)) {
      throw new Error(`Unknown ${valueLabel}: "${name}"`);
    }

    const unitTable = isElectricity
      ? sedg.electricityUnits
      : factorTable[name];
    if (unit === '' || !isRecord(unitTable) || !Object.hasOwn(unitTable, unit)) {
      throw new Error(`Unknown unit "${unit}" for ${valueLabel} "${name}"`);
    }
    if (!hasQuantity) return;

    normalized.push({ [fieldKey]: name, unit, quantities });
  });

  return normalized;
}

function normalizeSedgRevenue(input, sedg, yearSet) {
  const raw = input.revenue === undefined ? {} : input.revenue;
  if (!isRecord(raw)) throw new Error('revenue must be an object');
  for (const key of Object.keys(raw)) {
    if (!yearSet.has(key)) throw new Error(`Unknown reporting year in revenue: "${key}"`);
  }
  const revenue = {};
  for (const year of sedg.reportingYears) {
    revenue[year] = normalizeSedgValue(raw[year], `revenue for ${year}`);
  }
  return revenue;
}

export function calculateSedg(input, sedg) {
  validateSedgData(sedg);
  if (!isRecord(input)) throw new Error('A SEDG input object is required');

  const years = sedg.reportingYears;
  const yearSet = new Set(years.map(String));
  const meta = normalizeSedgMeta(input, sedg);
  const stationary = normalizeSedgRows(input, 'stationary', sedg, yearSet);
  const mobile = normalizeSedgRows(input, 'mobile', sedg, yearSet);
  const electricity = normalizeSedgRows(input, 'electricity', sedg, yearSet);
  const revenue = normalizeSedgRevenue(input, sedg, yearSet);

  const byYear = Object.create(null);
  for (const year of years) {
    byYear[year] = { stationary: 0, mobile: 0, electricity: 0 };
  }
  const bySource = [];
  const activityYears = new Set();

  const addSources = (rows, category, scope, factorFor) => {
    for (const row of rows) {
      const factor = factorFor(row);
      if (!Number.isFinite(factor) || factor < 0) {
        throw new Error(`Invalid SEDG factor for ${category} "${row.fuel ?? row.region}" (${row.unit})`);
      }
      const emissions = {};
      for (const year of years) {
        const quantity = row.quantities[year];
        if (quantity !== null) activityYears.add(year);
        const value = quantity === null ? 0 : quantity * factor;
        if (!Number.isFinite(value)) {
          throw new Error(
            `Emission result for ${category} "${row.fuel ?? row.region}" in ${year} is not finite`
          );
        }
        emissions[year] = round(value, 10);
        byYear[year][category] += value;
      }
      bySource.push({
        category,
        scope,
        label: row.fuel ?? row.region,
        unit: row.unit,
        factor: round(factor, 10),
        quantities: { ...row.quantities },
        emissions,
      });
    }
  };

  addSources(stationary, 'stationary', 1, (row) => {
    const factor = sedg.stationary[row.fuel][row.unit];
    return factor;
  });
  addSources(mobile, 'mobile', 1, (row) => sedg.mobile[row.fuel][row.unit]);
  addSources(electricity, 'electricity', 2, (row) => {
    return sedg.electricity[row.region] * sedg.electricityUnits[row.unit];
  });

  const resultsByYear = {};
  const yearsWithData = years.filter((year) => activityYears.has(year));
  for (const year of years) {
    const totals = byYear[year];
    const scope1 = totals.stationary + totals.mobile;
    const scope2 = totals.electricity;
    const total = scope1 + scope2;
    if (![scope1, scope2, total].every(Number.isFinite)) {
      throw new Error(`Emission totals for ${year} are not finite`);
    }

    const revenueForYear = revenue[year];
    const divisible = revenueForYear !== null && revenueForYear > 0;
    let intensity = { revenue: revenueForYear, scope1: null, scope2: null, total: null };
    if (divisible) {
      const revenueMillions = revenueForYear / 1000000;
      const intensityValues = [
        scope1 / revenueMillions,
        scope2 / revenueMillions,
        total / revenueMillions,
      ];
      if (!intensityValues.every(Number.isFinite)) {
        throw new Error(`Intensity result for ${year} is not finite`);
      }
      intensity = {
        revenue: revenueForYear,
        scope1: round(intensityValues[0], 10),
        scope2: round(intensityValues[1], 10),
        total: round(intensityValues[2], 10),
      };
    }
    resultsByYear[year] = {
      stationary: round(totals.stationary, 10),
      mobile: round(totals.mobile, 10),
      electricity: round(totals.electricity, 10),
      scope1: round(scope1, 10),
      scope2: round(scope2, 10),
      total: round(total, 10),
      intensity,
    };
  }

  return {
    schemaVersion: SEDG_REPORT_SCHEMA_VERSION,
    mode: 'sedg',
    calculatedAt: new Date().toISOString(),
    factorSetVersion:
      typeof sedg.factorSetVersion === 'string' ? sedg.factorSetVersion : 'UNKNOWN',
    reportingYears: [...years],
    source: (() => {
      const source = {};
      for (const field of ['title', 'publisher', 'url', 'methodologyUrl', 'guideUrl', 'observedOn', 'notes']) {
        if (typeof sedg.source?.[field] === 'string') source[field] = sedg.source[field];
      }
      return source;
    })(),
    meta,
    inputs: { stationary, mobile, electricity, revenue },
    results: {
      byYear: resultsByYear,
      bySource,
      yearsWithData,
      latestYearWithData: yearsWithData.length > 0 ? yearsWithData[yearsWithData.length - 1] : null,
    },
  };
}

export function sedgToCsv(report) {
  if (!report || report.mode !== 'sedg' || !report.results) {
    throw new Error('A SEDG report is required');
  }
  const rows = [['Section', 'Metric', 'Year', 'Value', 'Unit']];
  const categories = {
    stationary: 'Stationary',
    mobile: 'Mobile',
    electricity: 'Electricity',
  };

  for (const year of report.reportingYears) {
    const y = report.results.byYear[year];
    rows.push(
      ['Summary', 'Total Scope 1', year, y.scope1, 'tCO2e'],
      ['Summary', 'Total Scope 2', year, y.scope2, 'tCO2e'],
      ['Summary', 'Total Scope 1+2', year, y.total, 'tCO2e'],
      ['Breakdown', 'Stationary Combustion', year, y.stationary, 'tCO2e'],
      ['Breakdown', 'Mobile Combustion', year, y.mobile, 'tCO2e'],
      ['Breakdown', 'Electricity Consumption', year, y.electricity, 'tCO2e'],
      ['Intensity', 'Scope 1 intensity', year, y.intensity.scope1 ?? '', 'tCO2e/million RM revenue'],
      ['Intensity', 'Scope 2 intensity', year, y.intensity.scope2 ?? '', 'tCO2e/million RM revenue'],
      [
        'Intensity',
        'Total Scope 1+2 intensity',
        year,
        y.intensity.total ?? '',
        'tCO2e/million RM revenue',
      ]
    );

    for (const item of report.results.bySource) {
      rows.push([
        'Input',
        `${categories[item.category]} - ${item.label}`,
        year,
        item.quantities[year] ?? '',
        item.unit,
      ]);
    }
    rows.push(['Input', 'Revenue', year, report.inputs.revenue[year] ?? '', 'RM']);
  }

  rows.push(
    ['Meta', 'Factor set', '', report.factorSetVersion, ''],
    ['Meta', 'Source', '', report.source?.url ?? '', ''],
    ['Meta', 'Reporting years', '', report.reportingYears.join('-'), ''],
    ['Meta', 'Calculated', '', report.calculatedAt, ''],
    ['Meta', 'Industry', '', report.meta.industry, ''],
    ['Meta', 'Company size', '', report.meta.companySize, ''],
    ['Meta', 'Company revenue', '', report.meta.companyRevenue, '']
  );

  return rows.map((row) => row.map(csvCell).join(',')).join('\n');
}

// --- ICLCA 2026 event case study ---

const ICLCA_MEAL_ORDER = {
  lunch: ['mixed', 'vegetarian', 'vegan'],
  gala: ['banquet', 'vegetarian', 'vegan'],
};

const ICLCA_CATEGORY_LABELS = {
  travel: 'Travel',
  accommodation: 'Hotel stays',
  venue: 'Venue electricity',
  catering: 'Food & drinks',
  shuttle: 'Shuttle & tour buses',
  materialsWaste: 'Materials & waste',
};

function iclcaFactor(data, key) {
  const factor = data.factors?.[key];
  if (!isRecord(factor) || !Number.isFinite(factor.value) || factor.value < 0) {
    throw new Error(`ICLCA data factors.${key} is invalid`);
  }
  return factor;
}

function validateIclcaData(data) {
  if (!isRecord(data)) throw new Error('ICLCA data is required');
  if (typeof data.factorSetVersion !== 'string' || !data.factorSetVersion) {
    throw new Error('ICLCA data is missing factorSetVersion');
  }
  if (!isRecord(data.event)) throw new Error('ICLCA data.event must be an object');
  if (!Number.isInteger(data.event.coreDays) || data.event.coreDays < 1) {
    throw new Error('ICLCA event.coreDays must be a positive integer');
  }
  if (!Number.isInteger(data.event.programmeDays) || data.event.programmeDays < 1) {
    throw new Error('ICLCA event.programmeDays must be a positive integer');
  }
  if (!Number.isInteger(data.event.reportedParticipants) || data.event.reportedParticipants < 1) {
    throw new Error('ICLCA event.reportedParticipants must be a positive integer');
  }
  if (!isRecord(data.event.mealCounts)) {
    throw new Error('ICLCA event.mealCounts must be an object');
  }
  for (const key of ['lunchDays', 'galaDinners', 'coffeeBreaks']) {
    if (!Number.isInteger(data.event.mealCounts[key]) || data.event.mealCounts[key] < 0) {
      throw new Error(`ICLCA event.mealCounts.${key} must be a non-negative integer`);
    }
  }
  if (!isRecord(data.factors)) throw new Error('ICLCA data.factors must be an object');
  for (const key of ['grid', 'rail', 'hotel', 'coach', 'materialsWaste', 'venueBenchmark']) {
    iclcaFactor(data, key);
  }
  if (!isRecord(data.factors.flights)) throw new Error('ICLCA data factors.flights is invalid');
  for (const key of ['domestic', 'shortHaul', 'longHaul']) {
    const factor = data.factors.flights[key];
    if (!isRecord(factor) || !Number.isFinite(factor.value) || factor.value < 0) {
      throw new Error(`ICLCA data factors.flights.${key} is invalid`);
    }
  }
  if (!isRecord(data.factors.meals)) throw new Error('ICLCA data factors.meals is invalid');
  for (const [service, styles] of Object.entries(ICLCA_MEAL_ORDER)) {
    if (!isRecord(data.factors.meals[service])) {
      throw new Error(`ICLCA data factors.meals.${service} is invalid`);
    }
    for (const style of styles) {
      const factor = data.factors.meals[service][style];
      if (!isRecord(factor) || !Number.isFinite(factor.value) || factor.value < 0) {
        throw new Error(`ICLCA data factors.meals.${service}.${style} is invalid`);
      }
    }
  }
  const coffee = data.factors.meals.coffeeBreak;
  if (!isRecord(coffee) || !Number.isFinite(coffee.value) || coffee.value < 0) {
    throw new Error('ICLCA data factors.meals.coffeeBreak is invalid');
  }
  if (!isRecord(data.scenario) || !Array.isArray(data.scenario.travel) || data.scenario.travel.length === 0) {
    throw new Error('ICLCA data.scenario.travel must be a non-empty array');
  }
  const seenZones = new Set();
  for (const zone of data.scenario.travel) {
    if (!isRecord(zone) || typeof zone.key !== 'string' || !zone.key) {
      throw new Error('ICLCA data has an invalid travel zone');
    }
    if (seenZones.has(zone.key)) {
      throw new Error(`ICLCA data has duplicate travel zone "${zone.key}"`);
    }
    seenZones.add(zone.key);
    if (
      !Number.isInteger(zone.defaultCount) ||
      zone.defaultCount < 0 ||
      !Number.isFinite(zone.roundTripKm) ||
      zone.roundTripKm < 0 ||
      !['air', 'rail', 'none'].includes(zone.mode) ||
      !['domestic', 'shortHaul', 'longHaul'].includes(zone.flightClass) ||
      typeof zone.local !== 'boolean'
    ) {
      throw new Error(`ICLCA data travel zone "${zone.key}" is invalid`);
    }
  }
  if (!Array.isArray(data.sources) || !Array.isArray(data.facts) || !Array.isArray(data.dataGaps) || !Array.isArray(data.exclusions)) {
    throw new Error('ICLCA data must include sources, facts, dataGaps and exclusions arrays');
  }
}

function requireIclcaNumber(value, label, { integer = false, min = 0, max = Infinity, positive = false } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number`);
  }
  if (integer && !Number.isInteger(value)) throw new Error(`${label} must be an integer`);
  if (positive && value <= 0) throw new Error(`${label} must be positive`);
  if (value < min) throw new Error(`${label} must be non-negative`);
  if (value > max) throw new Error(`${label} must be no more than ${max}`);
  return value;
}

function assertIclcaFinite(value, label) {
  if (!Number.isFinite(value)) throw new Error(`${label} is not finite`);
  return value;
}

function formatIclcaNumber(value, digits = 0) {
  return Number(value).toLocaleString('en-US', { maximumFractionDigits: digits });
}

function normalizeIclcaTravel(inputTravel, data) {
  if (!Array.isArray(inputTravel)) throw new Error('ICLCA input.travel must be an array');
  const zoneDefs = new Map(data.scenario.travel.map((zone) => [zone.key, zone]));
  const inputZones = new Map();
  for (const zone of inputTravel) {
    if (!isRecord(zone) || typeof zone.zone !== 'string') {
      throw new Error('Each ICLCA travel row must have a zone key');
    }
    if (!zoneDefs.has(zone.zone)) throw new Error(`Unknown travel zone: "${zone.zone}"`);
    if (inputZones.has(zone.zone)) throw new Error(`Duplicate travel zone: "${zone.zone}"`);
    inputZones.set(zone.zone, zone);
  }
  for (const zone of data.scenario.travel) {
    if (!inputZones.has(zone.key)) throw new Error(`Missing travel zone: "${zone.key}"`);
  }

  const normalized = data.scenario.travel.map((zoneDef) => {
    const zone = inputZones.get(zoneDef.key);
    const count = requireIclcaNumber(zone.count, `Travel count for "${zoneDef.key}"`, {
      integer: true,
      min: 0,
    });
    const roundTripKm = requireIclcaNumber(
      zone.roundTripKm,
      `Travel distance for "${zoneDef.key}"`,
      { min: 0 }
    );
    if (!['air', 'rail', 'none'].includes(zone.mode)) {
      throw new Error(`Invalid travel mode for "${zoneDef.key}": "${zone.mode}"`);
    }
    let factor = 0;
    if (zone.mode === 'air') {
      const flight = data.factors.flights[zoneDef.flightClass];
      if (!isRecord(flight) || !Number.isFinite(flight.value) || flight.value < 0) {
        throw new Error(`ICLCA data factors.flights.${zoneDef.flightClass} is invalid`);
      }
      factor = flight.value;
    } else if (zone.mode === 'rail') {
      factor = data.factors.rail.value;
    }
    const kg = assertIclcaFinite(
      count * roundTripKm * factor,
      `Travel result for "${zoneDef.key}"`
    );
    return {
      zone: zoneDef.key,
      label: zoneDef.label,
      count,
      roundTripKm,
      mode: zone.mode,
      flightClass: zoneDef.flightClass,
      local: zoneDef.local,
      factor,
      kg,
    };
  });
  return normalized;
}

function normalizeIclcaHotel(input, data, outOfTown) {
  if (!isRecord(input)) throw new Error('ICLCA input.hotel must be an object');
  const sharePct = requireIclcaNumber(input.sharePct, 'hotel.sharePct', { min: 0, max: 100 });
  const nights = requireIclcaNumber(input.nights, 'hotel.nights', { min: 0 });
  const guestsPerRoom = requireIclcaNumber(input.guestsPerRoom, 'hotel.guestsPerRoom', {
    min: 0,
    positive: true,
  });
  const roomNights = assertIclcaFinite(
    (outOfTown * sharePct * nights) / (100 * guestsPerRoom),
    'Hotel room-nights'
  );
  const factor = data.factors.hotel.value;
  const kg = assertIclcaFinite(roomNights * factor, 'Hotel result');
  return {
    sharePct,
    nights,
    guestsPerRoom,
    outOfTown,
    roomNights,
    factorKgPerRoomNight: factor,
    kg,
  };
}

function normalizeIclcaVenue(input, data, participants) {
  if (!isRecord(input)) throw new Error('ICLCA input.venue must be an object');
  let actualKwh = null;
  if (input.actualKwh !== null && input.actualKwh !== undefined) {
    actualKwh = requireIclcaNumber(input.actualKwh, 'venue.actualKwh', { min: 0 });
  }
  const benchmarkKwhPerAttendeeDay = data.factors.venueBenchmark.value;
  const coreDays = data.event.coreDays;
  const kwh = assertIclcaFinite(
    actualKwh === null
      ? participants * coreDays * benchmarkKwhPerAttendeeDay
      : actualKwh,
    'Venue electricity'
  );
  const factor = data.factors.grid.value;
  const kg = assertIclcaFinite(kwh * factor, 'Venue electricity result');
  return {
    actualKwh,
    benchmarkKwhPerAttendeeDay,
    kwh,
    source: actualKwh === null ? 'estimated' : 'actual',
    factorKgPerKwh: factor,
    kg,
  };
}

function normalizeIclcaMeals(input, data, participants) {
  if (!isRecord(input)) throw new Error('ICLCA input.meals must be an object');
  const lunchTable = data.factors.meals.lunch;
  const galaTable = data.factors.meals.gala;
  if (typeof input.lunchStyle !== 'string' || !Object.hasOwn(lunchTable, input.lunchStyle)) {
    throw new Error(`Unknown lunch style: "${input.lunchStyle}"`);
  }
  if (typeof input.galaStyle !== 'string' || !Object.hasOwn(galaTable, input.galaStyle)) {
    throw new Error(`Unknown gala dinner style: "${input.galaStyle}"`);
  }
  const { lunchDays, galaDinners, coffeeBreaks } = data.event.mealCounts;
  const lunchMeals = participants * lunchDays;
  const galaMeals = participants * galaDinners;
  const coffeeServings = participants * coffeeBreaks;
  const lunchKg = assertIclcaFinite(lunchMeals * lunchTable[input.lunchStyle].value, 'Lunch result');
  const galaKg = assertIclcaFinite(galaMeals * galaTable[input.galaStyle].value, 'Gala dinner result');
  const coffeeKg = assertIclcaFinite(
    coffeeServings * data.factors.meals.coffeeBreak.value,
    'Coffee-break result'
  );
  return {
    lunchStyle: input.lunchStyle,
    galaStyle: input.galaStyle,
    lunchMeals,
    galaMeals,
    coffeeBreaks: coffeeServings,
    lunchKg,
    galaKg,
    coffeeKg,
    kg: assertIclcaFinite(lunchKg + galaKg + coffeeKg, 'Catering result'),
  };
}

function normalizeIclcaShuttle(input, data) {
  if (!isRecord(input)) throw new Error('ICLCA input.shuttle must be an object');
  const busKm = requireIclcaNumber(input.busKm, 'shuttle.busKm', { min: 0 });
  const passengersPerCoach = requireIclcaNumber(
    input.passengersPerCoach,
    'shuttle.passengersPerCoach',
    { min: 0, positive: true }
  );
  const passengerKm = assertIclcaFinite(busKm * passengersPerCoach, 'Shuttle passenger-km');
  const factor = data.factors.coach.value;
  const kg = assertIclcaFinite(passengerKm * factor, 'Shuttle result');
  return {
    busKm,
    passengersPerCoach,
    passengerKm,
    factorKgPerPassengerKm: factor,
    kg,
  };
}

function normalizeIclcaMaterialsWaste(input, participants) {
  if (!isRecord(input)) throw new Error('ICLCA input.materialsWaste must be an object');
  const perAttendeeKgCO2e = requireIclcaNumber(
    input.perAttendeeKgCO2e,
    'materialsWaste.perAttendeeKgCO2e',
    { min: 0 }
  );
  const kg = assertIclcaFinite(participants * perAttendeeKgCO2e, 'Materials and waste result');
  return { perAttendeeKgCO2e, participants, kg };
}

export function defaultIclca2026Input(data) {
  validateIclcaData(data);
  return {
    travel: data.scenario.travel.map((zone) => ({
      zone: zone.key,
      count: zone.defaultCount,
      roundTripKm: zone.roundTripKm,
      mode: zone.mode,
    })),
    hotel: {
      sharePct: data.scenario.hotel.sharePct,
      nights: data.scenario.hotel.nights,
      guestsPerRoom: data.scenario.hotel.guestsPerRoom,
    },
    venue: { actualKwh: data.scenario.venue?.actualKwh ?? null },
    meals: {
      lunchStyle: data.scenario.meals.lunchStyle,
      galaStyle: data.scenario.meals.galaStyle,
    },
    shuttle: {
      busKm: data.scenario.shuttle.busKm,
      passengersPerCoach: data.scenario.shuttle.passengersPerCoach,
    },
    materialsWaste: {
      perAttendeeKgCO2e: data.scenario.materialsWaste.perAttendeeKgCO2e,
    },
  };
}

export function calculateIclca2026(input, data) {
  validateIclcaData(data);
  if (!isRecord(input)) throw new Error('An ICLCA input object is required');

  const travel = normalizeIclcaTravel(input.travel, data);
  const participants = travel.reduce((sum, zone) => sum + zone.count, 0);
  if (participants <= 0) throw new Error('At least one participant is required');
  const localParticipants = travel
    .filter((zone) => zone.local)
    .reduce((sum, zone) => sum + zone.count, 0);
  const outOfTownParticipants = participants - localParticipants;
  const travelKg = assertIclcaFinite(
    travel.reduce((sum, zone) => sum + zone.kg, 0),
    'Total travel result'
  );

  const hotel = normalizeIclcaHotel(input.hotel, data, outOfTownParticipants);
  const venue = normalizeIclcaVenue(input.venue, data, participants);
  const catering = normalizeIclcaMeals(input.meals, data, participants);
  const shuttle = normalizeIclcaShuttle(input.shuttle, data);
  const materialsWaste = normalizeIclcaMaterialsWaste(input.materialsWaste, participants);

  const rawCategories = {
    travel: travelKg,
    accommodation: hotel.kg,
    venue: venue.kg,
    catering: catering.kg,
    shuttle: shuttle.kg,
    materialsWaste: materialsWaste.kg,
  };
  const totalKgCO2e = assertIclcaFinite(
    Object.values(rawCategories).reduce((sum, value) => sum + value, 0),
    'Total ICLCA footprint'
  );
  if (!Number.isFinite(totalKgCO2e)) throw new Error('Total ICLCA footprint is not finite');

  const byCategory = {};
  for (const [key, kg] of Object.entries(rawCategories)) {
    byCategory[key] = {
      label: ICLCA_CATEGORY_LABELS[key],
      kg: round(kg, 10),
      tonnes: round(kg / 1000, 10),
      sharePct: totalKgCO2e > 0 ? round((kg / totalKgCO2e) * 100, 4) : 0,
    };
  }

  const actions = [];
  const pushAction = (id, category, title, detail, savingRaw) => {
    if (!Number.isFinite(savingRaw)) throw new Error(`Action saving for "${id}" is not finite`);
    if (savingRaw <= 0) return;
    const savingKg = round(savingRaw, 10);
    actions.push({
      id,
      category,
      title,
      detail,
      savingKg,
      savingTonnes: round(savingRaw / 1000, 10),
      tier: savingKg >= 500 ? 'major' : 'quick',
    });
  };

  if (hotel.guestsPerRoom < 2 && hotel.kg > 0) {
    const targetRoomNights =
      (outOfTownParticipants * hotel.sharePct * hotel.nights) / (100 * 2);
    const savingKg = (hotel.roomNights - targetRoomNights) * hotel.factorKgPerRoomNight;
    pushAction(
      'hotel-double',
      'accommodation',
      'Book twin rooms for out-of-town guests',
      `Assumes 2 guests per room instead of ${formatIclcaNumber(hotel.guestsPerRoom, 2)}; room-nights fall from ${formatIclcaNumber(hotel.roomNights, 1)} to ${formatIclcaNumber(targetRoomNights, 1)}.`,
      savingKg
    );
  }

  const chinaZone = travel.find((zone) => zone.zone === 'china');
  if (chinaZone && chinaZone.mode === 'air' && chinaZone.count > 0) {
    const railFactor = data.factors.rail.value;
    const savingKg =
      0.25 *
      chinaZone.count *
      chinaZone.roundTripKm *
      (data.factors.flights.domestic.value - railFactor);
    pushAction(
      'china-rail',
      'travel',
      'Shift 25% of China-domestic trips to rail',
      `Moves 25% of the ${formatIclcaNumber(chinaZone.count)} China-domestic attendees from air to rail on a ${formatIclcaNumber(chinaZone.roundTripKm)} km round trip.`,
      savingKg
    );
  }

  const longHaulAirKg = travel
    .filter((zone) => zone.flightClass === 'longHaul' && zone.mode === 'air')
    .reduce((sum, zone) => sum + zone.kg, 0);
  pushAction(
    'long-haul-virtual',
    'travel',
    'Move 10% of long-haul attendees online (future edition)',
    'A future hybrid edition could keep 10% of long-haul participants remote; this is measured against the current long-haul air emissions.',
    longHaulAirKg * 0.1
  );

  const lunchCurrent = data.factors.meals.lunch[input.meals.lunchStyle].value;
  const lunchIndex = ICLCA_MEAL_ORDER.lunch.indexOf(input.meals.lunchStyle);
  const lunchNext =
    lunchIndex >= 0 && lunchIndex < ICLCA_MEAL_ORDER.lunch.length - 1
      ? data.factors.meals.lunch[ICLCA_MEAL_ORDER.lunch[lunchIndex + 1]].value
      : null;
  const galaCurrent = data.factors.meals.gala[input.meals.galaStyle].value;
  const galaIndex = ICLCA_MEAL_ORDER.gala.indexOf(input.meals.galaStyle);
  const galaNext =
    galaIndex >= 0 && galaIndex < ICLCA_MEAL_ORDER.gala.length - 1
      ? data.factors.meals.gala[ICLCA_MEAL_ORDER.gala[galaIndex + 1]].value
      : null;
  const lunchSaving = lunchNext === null ? 0 : catering.lunchMeals * (lunchCurrent - lunchNext);
  const galaSaving = galaNext === null ? 0 : catering.galaMeals * (galaCurrent - galaNext);
  const mealTargets = [];
  const mealMoves = [];
  if (lunchSaving > 0) {
    mealTargets.push('lunches');
    mealMoves.push('the 2 lunches');
  }
  if (galaSaving > 0) {
    mealTargets.push('gala dinner');
    mealMoves.push('the gala dinner');
  }
  pushAction(
    'catering-plant-forward',
    'catering',
    `Make ${mealTargets.join(' and ')} plant-forward`,
    `Move ${mealMoves.join(' and ')} to the next lower-impact menu option (${galaSaving > 0 ? 'vegetarian or vegan mains' : 'vegan mains'}).`,
    lunchSaving + galaSaving
  );

  pushAction(
    'materials-half',
    'materialsWaste',
    'Halve conference materials and waste',
    `Assumes a digital programme, less swag and less waste; halves the ${formatIclcaNumber(materialsWaste.perAttendeeKgCO2e, 2)} kgCO2e/person benchmark.`,
    materialsWaste.kg * 0.5
  );
  pushAction(
    'venue-cut-20',
    'venue',
    'Cut venue electricity by 20%',
    `Assumes efficient lighting, AC set-points and AV standby; based on ${formatIclcaNumber(venue.kwh)} kWh.`,
    venue.kg * 0.2
  );
  pushAction(
    'shuttle-cut-20',
    'shuttle',
    'Consolidate shuttle and tour routes by 20%',
    `Assumes 20% less coach travel at the same assumed occupancy; based on ${formatIclcaNumber(shuttle.busKm)} coach-km.`,
    shuttle.kg * 0.2
  );
  actions.sort((a, b) => b.savingKg - a.savingKg);

  const participantLabel = `${participants} participant${participants === 1 ? '' : 's'}`;
  const assumptions = [
    {
      label: 'Participants in scenario',
      value: `${participants} participants`,
      note:
        participants === data.event.reportedParticipants
          ? data.event.participantNote
          : `Published reports cite more than ${data.event.reportedParticipants} participants from ${data.event.countries} countries; this scenario uses an edited total of ${participants}.`,
    },
    {
      label: 'Origin mix',
      value: travel
        .map((zone) => `${zone.label}: ${zone.count}`)
        .join('; '),
      note: 'Assumed scenario, not registration data. Replace with actual country counts and travel modes.',
    },
    {
      label: 'Hotel stays',
      value: `${outOfTownParticipants} out-of-town guests; ${hotel.sharePct}% stay in hotels; ${hotel.nights} nights; ${hotel.guestsPerRoom} guests/room → ${formatIclcaNumber(hotel.roomNights, 1)} room-nights`,
      note:
        hotel.sharePct === 100
          ? 'Assumes all out-of-town participants stay in hotels and Shanghai-local participants do not.'
          : `Assumes ${hotel.sharePct}% of out-of-town participants stay in hotels and Shanghai-local participants do not.`,
    },
    {
      label: 'Venue electricity',
      value:
        venue.source === 'actual'
          ? `Actual input: ${formatIclcaNumber(venue.kwh, 1)} kWh`
          : `Estimated ${formatIclcaNumber(venue.kwh, 1)} kWh (${venue.benchmarkKwhPerAttendeeDay} kWh × ${participants} attendees × ${data.event.coreDays} core days)`,
      note:
        venue.source === 'actual'
          ? 'Actual venue electricity entered for the event; no additional benchmark applied.'
          : 'No metered venue electricity was available; the benchmark is from a comparable academic conference.',
    },
    {
      label: 'Meals',
      value: `${catering.lunchMeals} lunches (${input.meals.lunchStyle}), ${catering.galaMeals} gala dinners (${input.meals.galaStyle}), ${catering.coffeeBreaks} coffee-break servings`,
      note: 'Assumes all participants attended each listed meal; meal attendance is not separately editable, and hotel breakfasts are excluded.',
    },
    {
      label: 'Shuttle and tour coaches',
      value: `${shuttle.busKm} coach-km; ${shuttle.passengersPerCoach} passengers/coach → ${formatIclcaNumber(shuttle.passengerKm)} passenger-km`,
      note: 'Approximation from published hotel and tour shuttle loops; exact routes and loads are unknown. This proxy estimates passenger-km as coach-km × passengers per coach, so it does not model the number of coaches.',
    },
    {
      label: 'Materials and waste',
      value: `${materialsWaste.perAttendeeKgCO2e} kgCO2e/person × ${participantLabel} = ${formatIclcaNumber(materialsWaste.kg, 1)} kgCO2e`,
      note: 'Comparable-conference benchmark: 0.3 printing/paper + 2.3 swag + 0.5 waste; no ICLCA-specific data.',
    },
    {
      label: 'Travel factors',
      value: 'DEFRA 2025 economy flight factors with radiative forcing; UK rail and coach factors as proxies',
      note: 'Radiative forcing captures non-CO2 high-altitude effects. DEFRA haul bands are UK-territory based: the domestic band is used as a proxy for the 2,400 km China round trip, and UK national rail for the China rail action. These choices affect travel totals and action rankings; no cabin-class data were available.',
    },
  ];

  return {
    schemaVersion: '1.0',
    mode: 'iclca2026',
    status: data.status ?? 'ASSUMPTION-BASED-SCREENING',
    calculatedAt: new Date().toISOString(),
    factorSetVersion: data.factorSetVersion,
    event: { ...data.event },
    methodology: data.methodology,
    participants: {
      total: participants,
      local: localParticipants,
      outOfTown: outOfTownParticipants,
    },
    inputs: {
      travel: travel.map(({ zone, count, roundTripKm, mode }) => ({ zone, count, roundTripKm, mode })),
      hotel: {
        sharePct: hotel.sharePct,
        nights: hotel.nights,
        guestsPerRoom: hotel.guestsPerRoom,
      },
      venue: { actualKwh: venue.actualKwh },
      meals: { lunchStyle: input.meals.lunchStyle, galaStyle: input.meals.galaStyle },
      shuttle: {
        busKm: shuttle.busKm,
        passengersPerCoach: shuttle.passengersPerCoach,
      },
      materialsWaste: { perAttendeeKgCO2e: materialsWaste.perAttendeeKgCO2e },
    },
    results: {
      totalKgCO2e: round(totalKgCO2e, 10),
      totalTonnesCO2e: round(totalKgCO2e / 1000, 10),
      perAttendeeKgCO2e: round(totalKgCO2e / participants, 10),
      perAttendeeCoreDayKgCO2e: round(
        totalKgCO2e / (participants * data.event.coreDays),
        10
      ),
      coreDays: data.event.coreDays,
      byCategory,
      byScope: {
        scope1KgCO2e: 0,
        scope2KgCO2e: round(venue.kg, 10),
        scope3KgCO2e: round(totalKgCO2e - venue.kg, 10),
      },
      travel: {
        totalKg: round(travelKg, 10),
        totalPassengerKm: travel.reduce((sum, zone) => sum + zone.count * zone.roundTripKm, 0),
        byZone: travel.map((zone) => ({
          key: zone.zone,
          label: zone.label,
          count: zone.count,
          roundTripKm: zone.roundTripKm,
          mode: zone.mode,
          flightClass: zone.flightClass,
          factor: zone.factor,
          kg: round(zone.kg, 10),
        })),
      },
      accommodation: {
        roomNights: round(hotel.roomNights, 6),
        factorKgPerRoomNight: hotel.factorKgPerRoomNight,
        kg: round(hotel.kg, 10),
      },
      venue: {
        kwh: round(venue.kwh, 6),
        source: venue.source,
        actualKwh: venue.actualKwh,
        benchmarkKwhPerAttendeeDay: venue.benchmarkKwhPerAttendeeDay,
        factorKgPerKwh: venue.factorKgPerKwh,
        kg: round(venue.kg, 10),
      },
      catering: {
        lunchStyle: input.meals.lunchStyle,
        galaStyle: input.meals.galaStyle,
        lunchMeals: catering.lunchMeals,
        galaMeals: catering.galaMeals,
        coffeeBreaks: catering.coffeeBreaks,
        lunchKg: round(catering.lunchKg, 10),
        galaKg: round(catering.galaKg, 10),
        coffeeKg: round(catering.coffeeKg, 10),
        kg: round(catering.kg, 10),
      },
      shuttle: {
        busKm: shuttle.busKm,
        passengersPerCoach: shuttle.passengersPerCoach,
        passengerKm: shuttle.passengerKm,
        factorKgPerPassengerKm: shuttle.factorKgPerPassengerKm,
        kg: round(shuttle.kg, 10),
      },
      materialsWaste: {
        perAttendeeKgCO2e: materialsWaste.perAttendeeKgCO2e,
        participants: materialsWaste.participants,
        kg: round(materialsWaste.kg, 10),
      },
    },
    actions,
    assumptions,
    facts: data.facts.map((fact) => ({ ...fact, sourceIds: [...fact.sourceIds] })),
    sources: data.sources.map((source) => ({ ...source })),
    dataGaps: [...data.dataGaps],
    exclusions: [...data.exclusions],
  };
}

export function iclca2026ToCsv(report) {
  if (!report || report.mode !== 'iclca2026' || !report.results) {
    throw new Error('An ICLCA 2026 report is required');
  }
  const rows = [['Section', 'Metric', 'Value', 'Unit', 'Details']];
  const r = report.results;
  const categoryEntries = Object.entries(r.byCategory);

  rows.push(
    ['Summary', 'Total footprint', r.totalTonnesCO2e, 'tCO2e', `Assumption-based screening estimate for ${report.event.shortName}`],
    ['Summary', 'Per attendee', r.perAttendeeKgCO2e, 'kgCO2e', `${report.participants.total} participants`],
    ['Summary', 'Per attendee per core conference day', r.perAttendeeCoreDayKgCO2e, 'kgCO2e', `${report.event.coreDays} core conference days`],
    ['Summary', 'Participants', report.participants.total, 'people', `${report.participants.local} local; ${report.participants.outOfTown} out-of-town`],
    ['Scope', 'Scope 2 - purchased venue electricity', round(r.byScope.scope2KgCO2e / 1000, 10), 'tCO2e', 'Location-based Shanghai grid factor'],
    ['Scope', 'Scope 3 - travel, stay, catering, shuttle and materials/waste', round(r.byScope.scope3KgCO2e / 1000, 10), 'tCO2e', 'Event-attributable screening boundary']
  );
  for (const [, category] of categoryEntries) {
    rows.push([
      'Category',
      category.label,
      category.tonnes,
      'tCO2e',
      `${category.sharePct}% of total`,
    ]);
  }
  for (const zone of r.travel.byZone) {
    rows.push([
      'Travel zone',
      zone.label,
      round(zone.kg / 1000, 10),
      'tCO2e',
      `${zone.count} people; ${zone.mode}; ${zone.roundTripKm} km round trip`,
    ]);
  }
  rows.push(
    ['Detail', 'Hotel room-nights', r.accommodation.roomNights, 'room-nights', `${r.accommodation.factorKgPerRoomNight} kgCO2e per room-night`],
    ['Detail', 'Venue electricity', r.venue.kwh, 'kWh', r.venue.source === 'actual' ? 'Actual input' : 'Estimated using benchmark'],
    ['Detail', 'Shuttle and tour passenger-km', r.shuttle.passengerKm, 'passenger-km', `${r.shuttle.factorKgPerPassengerKm} kgCO2e per passenger-km`],
    ['Detail', 'Lunches served', r.catering.lunchMeals, 'meals', `${r.catering.lunchStyle} style`],
    ['Detail', 'Gala dinners served', r.catering.galaMeals, 'meals', `${r.catering.galaStyle} style`],
    ['Detail', 'Coffee-break servings', r.catering.coffeeBreaks, 'servings', '4 coffee/tea breaks']
  );
  for (const action of report.actions) {
    rows.push(['Action', action.title, action.savingTonnes, 'tCO2e', action.detail]);
  }
  for (const assumption of report.assumptions) {
    rows.push(['Assumption', assumption.label, assumption.value, '', assumption.note]);
  }
  for (const fact of report.facts) {
    rows.push(['Known fact', fact.label, fact.value, '', fact.sourceIds.join(', ')]);
  }
  for (const gap of report.dataGaps) {
    rows.push(['Data gap', gap, '', '', '']);
  }
  for (const exclusion of report.exclusions) {
    rows.push(['Not included', exclusion, '', '', '']);
  }
  rows.push(['Methodology', 'Method and boundary', report.methodology, '', '']);
  for (const source of report.sources) {
    rows.push([
      'Source',
      source.title,
      source.url,
      '',
      `${source.publisher ?? ''}${source.note ? ` — ${source.note}` : ''}`,
    ]);
  }
  return rows.map((row) => row.map(csvCell).join(',')).join('\n');
}
