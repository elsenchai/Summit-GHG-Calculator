import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculateSedg, csvCell, sedgToCsv } from '../src/engine.js';

const sedg = JSON.parse(
  readFileSync(new URL('../data/sedg.json', import.meta.url), 'utf8')
);

const profile = {
  industry: 'Education and Training',
  companySize: '51 – 200 employees',
  companyRevenue: 'MYR 1 million - MYR 5 million',
};

const liveReferenceInput = {
  meta: profile,
  stationary: [
    {
      fuel: 'Diesel',
      unit: 'litres',
      quantities: { 2023: 1000, 2024: 2000 },
    },
  ],
  mobile: [
    {
      fuel: 'Gasoline (Petrol)',
      unit: 'litres',
      quantities: { 2024: 500 },
    },
  ],
  electricity: [
    {
      region: 'Peninsular Malaysia (Tenaga Nasional)',
      unit: 'kWh',
      quantities: { 2023: 10000 },
    },
  ],
  revenue: { 2023: 1000000, 2024: 2000000 },
};

test('data/sedg.json matches the live calculator reference data', () => {
  assert.equal(typeof sedg.schemaVersion, 'string');
  assert.equal(typeof sedg.factorSetVersion, 'string');
  assert.equal(sedg.source.title, 'SEDG GHG Emissions Calculator');
  assert.match(sedg.source.url, /capitalmarketsmalaysia\.com/);
  assert.deepEqual(sedg.reportingYears, [2023, 2024, 2025]);
  assert.deepEqual(sedg.limits, {
    stationaryRows: 5,
    mobileRows: 7,
    electricityRows: 4,
  });

  assert.equal(sedg.profile.industries.length, 22);
  assert.equal(sedg.profile.companySizes.length, 6);
  assert.equal(sedg.profile.companyRevenues.length, 9);
  assert.ok(sedg.profile.industries.includes('Education and Training'));
  assert.ok(sedg.profile.companySizes.includes('51 – 200 employees'));
  assert.ok(sedg.profile.companyRevenues.includes('MYR 1 million - MYR 5 million'));

  assert.equal(Object.keys(sedg.stationary).length, 11);
  assert.equal(Object.keys(sedg.mobile).length, 8);
  for (const category of ['stationary', 'mobile']) {
    for (const [fuel, units] of Object.entries(sedg[category])) {
      assert.ok(Object.keys(units).length > 0, `${fuel} needs units`);
      for (const [unit, factor] of Object.entries(units)) {
        assert.ok(Number.isFinite(factor) && factor >= 0, `${fuel} ${unit}: bad factor`);
      }
    }
  }

  assert.deepEqual(sedg.electricity, {
    'Peninsular Malaysia (Tenaga Nasional)': 0.76,
    'Sabah, Malaysia (Sabah Electricity)': 0.545,
    'Sarawak, Malaysia (Sarawak Energy)': 0.206,
    'Kulim Hi-Tech Park': 0.54,
  });
  assert.deepEqual(sedg.electricityUnits, { kWh: 0.001, MWh: 1 });
});

test('calculates the live SEDG reference case with annual scope and intensity totals', () => {
  const report = calculateSedg(liveReferenceInput, sedg);
  const y2023 = report.results.byYear[2023];
  const y2024 = report.results.byYear[2024];
  const y2025 = report.results.byYear[2025];

  assert.equal(report.mode, 'sedg');
  assert.equal(report.factorSetVersion, sedg.factorSetVersion);
  assert.deepEqual(report.reportingYears, [2023, 2024, 2025]);
  assert.deepEqual(report.meta, profile);

  assert.equal(y2023.stationary, 2.95);
  assert.equal(y2023.mobile, 0);
  assert.equal(y2023.electricity, 7.6);
  assert.equal(y2023.scope1, 2.95);
  assert.equal(y2023.scope2, 7.6);
  assert.equal(y2023.total, 10.55);
  assert.deepEqual(y2023.intensity, {
    revenue: 1000000,
    scope1: 2.95,
    scope2: 7.6,
    total: 10.55,
  });

  assert.equal(y2024.stationary, 5.9);
  assert.equal(y2024.mobile, 1.144);
  assert.equal(y2024.electricity, 0);
  assert.equal(y2024.scope1, 7.044);
  assert.equal(y2024.scope2, 0);
  assert.equal(y2024.total, 7.044);
  assert.deepEqual(y2024.intensity, {
    revenue: 2000000,
    scope1: 3.522,
    scope2: 0,
    total: 3.522,
  });

  assert.equal(y2025.scope1, 0);
  assert.equal(y2025.scope2, 0);
  assert.equal(y2025.total, 0);
  assert.deepEqual(y2025.intensity, {
    revenue: null,
    scope1: null,
    scope2: null,
    total: null,
  });

  assert.deepEqual(report.results.yearsWithData, [2023, 2024]);
  assert.equal(report.results.latestYearWithData, 2024);
  assert.deepEqual(report.inputs.revenue, { 2023: 1000000, 2024: 2000000, 2025: null });
});

test('reports per-source annual emissions alongside the summary', () => {
  const report = calculateSedg(liveReferenceInput, sedg);
  const source = (category, label) =>
    report.results.bySource.find((item) => item.category === category && item.label === label);

  const diesel = source('stationary', 'Diesel');
  assert.deepEqual(diesel.scope, 1);
  assert.equal(diesel.unit, 'litres');
  assert.deepEqual(diesel.emissions, { 2023: 2.95, 2024: 5.9, 2025: 0 });
  assert.deepEqual(diesel.quantities, { 2023: 1000, 2024: 2000, 2025: null });

  const petrol = source('mobile', 'Gasoline (Petrol)');
  assert.deepEqual(petrol.emissions, { 2023: 0, 2024: 1.144, 2025: 0 });

  const electricity = source('electricity', 'Peninsular Malaysia (Tenaga Nasional)');
  assert.equal(electricity.scope, 2);
  assert.deepEqual(electricity.emissions, { 2023: 7.6, 2024: 0, 2025: 0 });
});

test('every stationary fuel and unit uses the live SEDG factor', () => {
  for (const [fuel, units] of Object.entries(sedg.stationary)) {
    for (const [unit, factor] of Object.entries(units)) {
      const report = calculateSedg(
        { stationary: [{ fuel, unit, quantities: { 2023: 1 } }] },
        sedg
      );
      assert.equal(
        report.results.byYear[2023].stationary,
        Number(factor.toFixed(10)),
        `${fuel} (${unit})`
      );
    }
  }
});

test('every mobile fuel and unit uses the live SEDG factor', () => {
  for (const [fuel, units] of Object.entries(sedg.mobile)) {
    for (const [unit, factor] of Object.entries(units)) {
      const report = calculateSedg(
        { mobile: [{ fuel, unit, quantities: { 2023: 1 } }] },
        sedg
      );
      assert.equal(
        report.results.byYear[2023].mobile,
        Number(factor.toFixed(10)),
        `${fuel} (${unit})`
      );
    }
  }
});

test('applies each regional electricity factor and converts kWh to MWh', () => {
  for (const [region, factor] of Object.entries(sedg.electricity)) {
    const oneMWh = calculateSedg(
      { electricity: [{ region, unit: 'MWh', quantities: { 2023: 1 } }] },
      sedg
    );
    assert.equal(oneMWh.results.byYear[2023].scope2, factor, `${region} MWh`);

    const oneThousandKwh = calculateSedg(
      { electricity: [{ region, unit: 'kWh', quantities: { 2023: 1000 } }] },
      sedg
    );
    assert.equal(oneThousandKwh.results.byYear[2023].scope2, factor, `${region} kWh`);
  }
});

test('intensity is omitted when revenue is missing or zero', () => {
  const noRevenue = calculateSedg(
    { stationary: [{ fuel: 'Diesel', unit: 'litres', quantities: { 2023: 1000 } }] },
    sedg
  );
  assert.deepEqual(noRevenue.results.byYear[2023].intensity, {
    revenue: null,
    scope1: null,
    scope2: null,
    total: null,
  });

  const zeroRevenue = calculateSedg(
    {
      stationary: [{ fuel: 'Diesel', unit: 'litres', quantities: { 2023: 1000 } }],
      revenue: { 2023: 0 },
    },
    sedg
  );
  assert.deepEqual(zeroRevenue.results.byYear[2023].intensity, {
    revenue: 0,
    scope1: null,
    scope2: null,
    total: null,
  });
});

test('accepts empty activity data and skips blank rows', () => {
  const report = calculateSedg(
    {
      stationary: [{ fuel: '', unit: '', quantities: {} }],
      mobile: [{ fuel: 'Diesel', unit: 'litres', quantities: {} }],
      electricity: [{ region: '', unit: 'kWh', quantities: { 2024: null } }],
    },
    sedg
  );

  assert.equal(report.results.byYear[2023].total, 0);
  assert.equal(report.results.byYear[2024].total, 0);
  assert.equal(report.results.byYear[2025].total, 0);
  assert.deepEqual(report.results.bySource, []);
  assert.deepEqual(report.results.yearsWithData, []);
  assert.equal(report.results.latestYearWithData, null);
});

test('counts explicitly reported zero quantities as activity years', () => {
  const report = calculateSedg(
    {
      stationary: [
        { fuel: 'Diesel', unit: 'litres', quantities: { 2023: 0 } },
      ],
    },
    sedg
  );

  assert.deepEqual(report.results.yearsWithData, [2023]);
  assert.equal(report.results.latestYearWithData, 2023);
  assert.equal(report.results.byYear[2023].total, 0);
  assert.equal(report.results.bySource.length, 1);
});

test('rejects malformed SEDG datasets and invalid activity rows', () => {
  assert.throws(() => calculateSedg(liveReferenceInput, null), /sedg/i);
  assert.throws(
    () => calculateSedg(liveReferenceInput, { ...sedg, reportingYears: [] }),
    /reportingYears/i
  );
  assert.throws(() => calculateSedg({ stationary: 'Diesel' }, sedg), /stationary/i);
  assert.throws(
    () =>
      calculateSedg(
        { stationary: [{ fuel: 'Unobtainium', unit: 'litres', quantities: { 2023: 1 } }] },
        sedg
      ),
    /Unknown stationary fuel/i
  );
  assert.throws(
    () =>
      calculateSedg(
        { stationary: [{ fuel: 'Natural Gas', unit: 'litres', quantities: { 2023: 1 } }] },
        sedg
      ),
    /unit/i
  );
  assert.throws(
    () =>
      calculateSedg(
        { stationary: [{ fuel: 'toString', unit: 'litres', quantities: { 2023: 1 } }] },
        sedg
      ),
    /Unknown stationary fuel/i
  );
  assert.throws(
    () =>
      calculateSedg(
        { electricity: [{ region: 'toString', unit: 'kWh', quantities: { 2023: 1 } }] },
        sedg
      ),
    /Unknown electricity region/i
  );
  assert.throws(
    () =>
      calculateSedg(
        { electricity: [{ region: 'Kulim Hi-Tech Park', unit: 'litres', quantities: { 2023: 1 } }] },
        sedg
      ),
    /unit/i
  );
  assert.throws(
    () =>
      calculateSedg(
        { stationary: [{ fuel: 'Diesel', unit: 'litres', quantities: { 2023: -1 } }] },
        sedg
      ),
    /non-negative/i
  );
  assert.throws(
    () =>
      calculateSedg(
        { stationary: [{ fuel: 'Diesel', unit: 'litres', quantities: { 2023: NaN } }] },
        sedg
      ),
    /finite number/i
  );
  assert.throws(
    () =>
      calculateSedg(
        { stationary: [{ fuel: 'Diesel', unit: 'litres', quantities: { 2023: Infinity } }] },
        sedg
      ),
    /finite number/i
  );
  assert.throws(
    () =>
      calculateSedg(
        { stationary: [{ fuel: 'Diesel', unit: 'litres', quantities: { 2023: '1000' } }] },
        sedg
      ),
    /finite number/i
  );
  assert.throws(
    () =>
      calculateSedg(
        { stationary: [{ fuel: 'Diesel', unit: 'litres', quantities: { 2026: 1000 } }] },
        sedg
      ),
    /reporting year/i
  );
  assert.throws(
    () =>
      calculateSedg(
        { stationary: [{ fuel: '', unit: 'litres', quantities: { 2023: 1000 } }] },
        sedg
      ),
    /fuel/i
  );
  assert.throws(
    () =>
      calculateSedg(
        { stationary: [{ fuel: 'Diesel', unit: 'litres', quantities: [1000] }] },
        sedg
      ),
    /quantities/i
  );
});

test('rejects duplicate or unsorted SEDG reporting years', () => {
  assert.throws(
    () => calculateSedg({}, { ...sedg, reportingYears: [2023, 2023, 2024] }),
    /reportingYears/i
  );
  assert.throws(
    () => calculateSedg({}, { ...sedg, reportingYears: [2025, 2023, 2024] }),
    /reportingYears/i
  );
});

test('fails closed when emissions or intensity would be non-finite', () => {
  assert.throws(
    () =>
      calculateSedg(
        {
          stationary: [
            { fuel: 'Diesel', unit: 'metric tonnes', quantities: { 2023: 1e308 } },
          ],
        },
        sedg
      ),
    /finite/i
  );
  assert.throws(
    () =>
      calculateSedg(
        {
          stationary: [{ fuel: 'Diesel', unit: 'litres', quantities: { 2023: 1000 } }],
          revenue: { 2023: 5e-324 },
        },
        sedg
      ),
    /finite|intensity/i
  );
  assert.throws(
    () => calculateSedg({ revenue: { 2023: 5e-324 } }, sedg),
    /finite|intensity/i
  );
});

test('enforces row limits, valid profile options, and revenue validation', () => {
  const dieselRow = (quantity) => ({
    fuel: 'Diesel',
    unit: 'litres',
    quantities: { 2023: quantity },
  });

  assert.throws(
    () =>
      calculateSedg(
        { stationary: Array.from({ length: 6 }, () => dieselRow(1)) },
        sedg
      ),
    /limit|maximum|at most/i
  );
  assert.throws(
    () =>
      calculateSedg(
        { mobile: Array.from({ length: 8 }, () => ({ ...dieselRow(1), fuel: 'Diesel' })) },
        sedg
      ),
    /limit|maximum|at most/i
  );
  assert.throws(
    () =>
      calculateSedg(
        {
          electricity: Array.from({ length: 5 }, () => ({
            region: 'Kulim Hi-Tech Park',
            unit: 'kWh',
            quantities: { 2023: 1 },
          })),
        },
        sedg
      ),
    /limit|maximum|at most/i
  );

  assert.doesNotThrow(() =>
    calculateSedg({ ...liveReferenceInput, meta: { industry: '', companySize: '', companyRevenue: '' } }, sedg)
  );
  assert.throws(
    () => calculateSedg({ ...liveReferenceInput, meta: { ...profile, industry: 'Unknown sector' } }, sedg),
    /industry/i
  );

  assert.throws(
    () => calculateSedg({ ...liveReferenceInput, revenue: { 2023: -1 } }, sedg),
    /non-negative/i
  );
  assert.throws(
    () => calculateSedg({ ...liveReferenceInput, revenue: { 2023: NaN } }, sedg),
    /finite number/i
  );
  assert.throws(
    () => calculateSedg({ ...liveReferenceInput, revenue: { 2026: 100 } }, sedg),
    /reporting year/i
  );
});

test('sedgToCsv exports annual results, inputs, intensity, and metadata', () => {
  const report = calculateSedg(liveReferenceInput, sedg);
  const csv = sedgToCsv(report);
  const lines = csv.split('\n');

  assert.equal(lines[0], '"Section","Metric","Year","Value","Unit"');
  assert.ok(csv.includes('"Summary","Total Scope 1","2023","2.95","tCO2e"'));
  assert.ok(csv.includes('"Summary","Total Scope 1+2","2024","7.044","tCO2e"'));
  assert.ok(csv.includes('"Breakdown","Mobile Combustion","2024","1.144","tCO2e"'));
  assert.ok(
    csv.includes('"Intensity","Total Scope 1+2 intensity","2024","3.522","tCO2e/million RM revenue"')
  );
  assert.ok(csv.includes('"Intensity","Total Scope 1+2 intensity","2025","","tCO2e/million RM revenue"'));
  assert.ok(csv.includes('"Input","Stationary - Diesel","2023","1000","litres"'));
  assert.ok(csv.includes('"Input","Mobile - Gasoline (Petrol)","2024","500","litres"'));
  assert.ok(
    csv.includes(
      '"Input","Electricity - Peninsular Malaysia (Tenaga Nasional)","2023","10000","kWh"'
    )
  );
  assert.ok(csv.includes('"Input","Revenue","2024","2000000","RM"'));
  assert.ok(csv.includes('"Meta","Factor set","","SEDG-LIVE-2027-01-01",""'));
  for (const line of lines) {
    assert.equal((line.match(/"/g) || []).length % 2, 0, `unbalanced quotes: ${line}`);
  }
  assert.equal(csvCell('hello'), '"hello"');
});
