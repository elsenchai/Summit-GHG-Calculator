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
