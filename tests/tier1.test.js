import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  screenTier1,
  csvCell,
  tier1ToCsv,
  encodeTier1Query,
  decodeTier1Query,
} from '../src/engine.js';

const factorSet = JSON.parse(
  readFileSync(new URL('../data/factors.json', import.meta.url), 'utf8')
);
const tier1 = JSON.parse(
  readFileSync(new URL('../data/tier1.json', import.meta.url), 'utf8')
);

const baseInput = {
  headcount: 100,
  durationDays: 3,
  hostRegion: 'asia',
  budgetTier: 'standard',
  interactionLevel: 'inPerson',
  originShares: { local: 0.2, regional: 0.3, intercontinental: 0.5 },
};

test('data/tier1.json matches required schema', () => {
  assert.equal(typeof tier1.schemaVersion, 'string');
  assert.equal(tier1.status, 'DRAFT-PLACEHOLDER');
  for (const key of ['regions', 'hostRegions', 'budgetTiers', 'interactionLevels']) {
    assert.ok(tier1[key] && typeof tier1[key] === 'object', `${key} must be an object`);
  }
  assert.ok(tier1.constants && typeof tier1.constants === 'object');

  for (const [key, r] of Object.entries(tier1.regions)) {
    assert.equal(typeof r.label, 'string', `${key}: missing label`);
    assert.ok(Number.isFinite(r.avgRoundTripKm) && r.avgRoundTripKm >= 0, `${key}: bad distance`);
    assert.ok(Number.isFinite(r.flightShare) && r.flightShare >= 0 && r.flightShare <= 1, `${key}: bad flightShare`);
  }
  for (const [key, h] of Object.entries(tier1.hostRegions)) {
    assert.equal(typeof h.label, 'string', `${key}: missing label`);
    assert.ok(Number.isFinite(h.gridKgCO2ePerKwh) && h.gridKgCO2ePerKwh >= 0, `${key}: bad grid factor`);
  }
  for (const [key, b] of Object.entries(tier1.budgetTiers)) {
    assert.equal(typeof b.label, 'string', `${key}: missing label`);
    assert.ok(Number.isFinite(b.cateringMultiplier) && b.cateringMultiplier >= 0, `${key}: bad cateringMultiplier`);
    assert.ok(Number.isFinite(b.hotelMultiplier) && b.hotelMultiplier >= 0, `${key}: bad hotelMultiplier`);
  }
  for (const [key, i] of Object.entries(tier1.interactionLevels)) {
    assert.equal(typeof i.label, 'string', `${key}: missing label`);
    assert.ok(Number.isFinite(i.virtualShare) && i.virtualShare >= 0 && i.virtualShare <= 1, `${key}: bad virtualShare`);
  }
});

test('screenTier1 computes math parity for a standard in-person case', () => {
  const report = screenTier1(baseInput, factorSet, tier1);
  const r = report.results;

  assert.equal(r.totalKgCO2e, 144702);
  assert.equal(r.totalTonnesCO2e, 144.702);
  assert.deepEqual(r.byScope, { 1: 0, 2: 1500, 3: 143202 });
  assert.deepEqual(r.attribution, { organiser: 3750, delegate: 140952 });
  assert.equal(r.byCategory.transport, 135952);
  assert.equal(r.byCategory.accommodation, 5000);
  assert.equal(r.byCategory.venue, 1500);
  assert.equal(r.byCategory.catering, 2100);
  assert.equal(r.byCategory.materials, 150);
  assert.equal(r.byCategory.digital, 0);
  assert.equal(r.kgCO2ePerParticipantDay, 482.34);
  assert.equal(r.kgCO2ePerPresentation, 4823.4);
});

test('screenTier1 fails closed on invalid inputs and prototype keys', () => {
  const bad = (patch) => screenTier1({ ...baseInput, ...patch }, factorSet, tier1);

  assert.throws(() => bad({ headcount: 0 }));
  assert.throws(() => bad({ headcount: NaN }));
  assert.throws(() => bad({ headcount: 1.5 }));
  assert.throws(() => bad({ durationDays: 0 }));
  assert.throws(() => bad({ durationDays: NaN }));
  assert.throws(() => bad({ hostRegion: 'mars' }));
  assert.throws(() => bad({ budgetTier: 'nope' }));
  assert.throws(() => bad({ interactionLevel: 'nope' }));
  assert.throws(() => bad({ hostRegion: 'toString' }));
  assert.throws(() => bad({ originShares: { local: -0.1, regional: 0.3, intercontinental: 0.8 } }));
  assert.throws(() => bad({ originShares: { local: NaN, regional: 0.3, intercontinental: 0.8 } }));
  assert.throws(() => bad({ originShares: { local: 0, regional: 0, intercontinental: 0 } }));
});

test('csvCell neutralises spreadsheet formula prefixes and quotes fields', () => {
  assert.equal(csvCell('hello'), '"hello"');
  assert.equal(csvCell('a"b'), '"a""b"');
  for (const prefix of ['=', '+', '-', '@', '\t', '\r']) {
    assert.equal(csvCell(prefix + '1'), `"'${prefix}1"`);
  }
});

test('tier1ToCsv exports summary, attribution, scopes, categories and metadata', () => {
  const report = screenTier1(baseInput, factorSet, tier1);
  const csv = tier1ToCsv(report);
  const lines = csv.split('\n');

  assert.equal(lines[0], '"Section","Metric","Value","Unit"');
  assert.ok(csv.includes('"Summary","Total emissions","144.702","tCO2e"'));
  assert.ok(csv.includes('"Scope","Scope 2","1500","kgCO2e"'));
  assert.ok(csv.includes('"Category","Transport","135952","kgCO2e"'));
  assert.ok(csv.includes('"Attribution","Organiser-controlled (Eorg)","3750","kgCO2e"'));
  assert.ok(csv.includes('"Equity","Virtual share","0","share (0-1)"'));
  assert.ok(csv.includes('"Meta","Factor set","DRAFT-PLACEHOLDER-2026",""'));
  for (const line of lines) {
    assert.equal((line.match(/"/g) || []).length % 2, 0, `unbalanced quotes: ${line}`);
  }
});

test('Tier-1 share query round-trips a valid input and rejects incomplete queries', () => {
  const q = encodeTier1Query(baseInput);
  assert.equal(
    q,
    'headcount=100&duration=3&host=asia&budget=standard&interaction=inPerson&local=0.2&regional=0.3&intercontinental=0.5'
  );
  assert.deepEqual(decodeTier1Query('?' + q), baseInput);
  assert.deepEqual(decodeTier1Query(q), baseInput);

  assert.equal(decodeTier1Query(''), null);
  assert.equal(decodeTier1Query('?headcount=100'), null);
  assert.equal(decodeTier1Query('?foo=bar'), null);

  const tampered = decodeTier1Query(q.replace('host=asia', 'host=atlantis'));
  assert.throws(() => screenTier1(tampered, factorSet, tier1));
});
