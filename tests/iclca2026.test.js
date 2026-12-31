import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  calculateIclca2026,
  defaultIclca2026Input,
  iclca2026ToCsv,
} from '../src/engine.js';

const data = JSON.parse(
  readFileSync(new URL('../data/iclca2026.json', import.meta.url), 'utf8')
);

const baseline = () => defaultIclca2026Input(data);

function assertClose(actual, expected, tolerance = 1e-8) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`
  );
}

test('data/iclca2026.json captures the event facts, assumptions and factors', () => {
  assert.equal(data.schemaVersion, '1.0');
  assert.equal(data.mode, 'iclca2026');
  assert.equal(data.event.name, '12th International Conference on Low Carbon Asia (ICLCA 2026)');
  assert.equal(data.event.shortName, 'ICLCA 2026');
  assert.equal(data.event.startDate, '2026-10-19');
  assert.equal(data.event.endDate, '2026-10-22');
  assert.equal(data.event.reportedParticipants, 200);
  assert.equal(data.event.countries, 24);
  assert.equal(data.event.coreDays, 2);
  assert.equal(data.event.programmeDays, 4);
  assert.deepEqual(data.event.mealCounts, {
    lunchDays: 2,
    galaDinners: 1,
    coffeeBreaks: 4,
  });
  assert.match(data.event.venue, /Shanghai Jiao Tong University/);
  assert.match(data.event.address, /Dongchuan Road/);

  assert.equal(data.factors.grid.value, 0.524);
  assert.equal(data.factors.flights.domestic.value, 0.229);
  assert.equal(data.factors.flights.shortHaul.value, 0.126);
  assert.equal(data.factors.flights.longHaul.value, 0.117);
  assert.equal(data.factors.rail.value, 0.03546);
  assert.equal(data.factors.hotel.value, 41.9961);
  assert.equal(data.factors.meals.lunch.mixed.value, 2.5);
  assert.equal(data.factors.meals.lunch.vegetarian.value, 1.7);
  assert.equal(data.factors.meals.lunch.vegan.value, 1.4);
  assert.equal(data.factors.meals.gala.banquet.value, 5);
  assert.equal(data.factors.meals.gala.vegetarian.value, 1.7);
  assert.equal(data.factors.meals.gala.vegan.value, 1.4);
  assert.equal(data.factors.meals.coffeeBreak.value, 0.3);
  assert.equal(data.factors.coach.value, 0.02776);
  assert.equal(data.factors.materialsWaste.value, 3.1);
  assert.equal(data.factors.venueBenchmark.value, 3.03);

  const ids = new Set(data.sources.map((source) => source.id));
  for (const id of [
    'program',
    'logistics',
    'transportation',
    'accommodation',
    'utmnews',
    'sjtu',
    'mee',
    'defra',
    'nz-mfe',
    'icsa',
    'greencalculus-restaurant',
  ]) {
    assert.ok(ids.has(id), `missing source id: ${id}`);
  }
  assert.ok(data.facts.length >= 5);
  assert.ok(data.dataGaps.length >= 4);
  assert.ok(data.exclusions.length >= 3);
});

test('default scenario uses 200 participants across six editable origin zones', () => {
  const input = baseline();
  const zones = data.scenario.travel;

  assert.equal(zones.reduce((sum, zone) => sum + zone.defaultCount, 0), 200);
  assert.deepEqual(
    zones.map((zone) => [zone.key, zone.defaultCount]),
    [
      ['shanghai', 30],
      ['china', 70],
      ['malaysia', 30],
      ['otherAsia', 35],
      ['europe', 20],
      ['longHaulOther', 15],
    ]
  );
  assert.equal(input.travel.length, 6);
  assert.deepEqual(input.hotel, { sharePct: 100, nights: 3, guestsPerRoom: 1 });
  assert.deepEqual(input.meals, { lunchStyle: 'mixed', galaStyle: 'banquet' });
  assert.deepEqual(input.shuttle, { busKm: 160, passengersPerCoach: 30 });
  assert.deepEqual(input.materialsWaste, { perAttendeeKgCO2e: 3.1 });
  assert.equal(input.venue.actualKwh, null);
});

test('calculates the ICLCA 2026 baseline and annual report metrics', () => {
  const report = calculateIclca2026(baseline(), data);
  const r = report.results;
  const category = (key) => r.byCategory[key];

  assert.equal(report.mode, 'iclca2026');
  assert.equal(report.status, 'ASSUMPTION-BASED-SCREENING');
  assert.equal(report.factorSetVersion, data.factorSetVersion);
  assert.deepEqual(report.participants, { total: 200, local: 30, outOfTown: 170 });
  assert.equal(report.event.name, data.event.name);

  assert.equal(r.totalKgCO2e, 199436.347);
  assert.equal(r.totalTonnesCO2e, 199.436347);
  assert.equal(r.perAttendeeKgCO2e, 997.181735);
  assert.equal(r.perAttendeeCoreDayKgCO2e, 498.5908675);
  assert.equal(r.coreDays, 2);

  assert.equal(category('travel').label, 'Travel');
  assert.equal(category('travel').kg, 174390);
  assert.equal(category('travel').tonnes, 174.39);
  assert.equal(category('travel').sharePct, 87.4414);
  assert.equal(category('accommodation').kg, 21418.011);
  assert.equal(category('accommodation').sharePct, 10.7393);
  assert.equal(category('venue').kg, 635.088);
  assert.equal(category('venue').sharePct, 0.3184);
  assert.equal(category('catering').kg, 2240);
  assert.equal(category('catering').sharePct, 1.1232);
  assert.equal(category('shuttle').kg, 133.248);
  assert.equal(category('shuttle').sharePct, 0.0668);
  assert.equal(category('materialsWaste').kg, 620);
  assert.equal(category('materialsWaste').sharePct, 0.3109);

  assert.equal(r.byScope.scope1KgCO2e, 0);
  assert.equal(r.byScope.scope2KgCO2e, 635.088);
  assert.equal(r.byScope.scope3KgCO2e, 198801.259);

  assert.equal(r.travel.totalKg, 174390);
  assert.equal(r.travel.byZone.length, 6);
  assert.equal(r.travel.byZone.find((zone) => zone.key === 'shanghai').kg, 0);
  assert.equal(r.travel.byZone.find((zone) => zone.key === 'china').kg, 38472);
  assert.equal(r.travel.byZone.find((zone) => zone.key === 'malaysia').kg, 28728);
  assert.equal(r.travel.byZone.find((zone) => zone.key === 'otherAsia').kg, 26460);
  assert.equal(r.travel.byZone.find((zone) => zone.key === 'europe').kg, 42120);
  assert.equal(r.travel.byZone.find((zone) => zone.key === 'longHaulOther').kg, 38610);

  assert.equal(r.accommodation.roomNights, 510);
  assert.equal(r.accommodation.factorKgPerRoomNight, 41.9961);
  assert.equal(r.accommodation.kg, 21418.011);
  assert.equal(r.venue.kwh, 1212);
  assert.equal(r.venue.source, 'estimated');
  assert.equal(r.venue.factorKgPerKwh, 0.524);
  assert.equal(r.venue.kg, 635.088);
  assert.equal(r.catering.lunchMeals, 400);
  assert.equal(r.catering.galaMeals, 200);
  assert.equal(r.catering.coffeeBreaks, 800);
  assert.equal(r.catering.lunchKg, 1000);
  assert.equal(r.catering.galaKg, 1000);
  assert.equal(r.catering.coffeeKg, 240);
  assert.equal(r.catering.kg, 2240);
  assert.equal(r.shuttle.busKm, 160);
  assert.equal(r.shuttle.passengersPerCoach, 30);
  assert.equal(r.shuttle.passengerKm, 4800);
  assert.equal(r.shuttle.kg, 133.248);
  assert.equal(r.materialsWaste.kg, 620);
});

test('ranks event-specific actions by indicative saving', () => {
  const report = calculateIclca2026(baseline(), data);

  assert.deepEqual(
    report.actions.map((action) => action.id),
    [
      'hotel-double',
      'china-rail',
      'long-haul-virtual',
      'catering-plant-forward',
      'materials-half',
      'venue-cut-20',
      'shuttle-cut-20',
    ]
  );
  assert.equal(report.actions[0].savingKg, 10709.0055);
  assert.equal(report.actions[0].savingTonnes, 10.7090055);
  assert.equal(report.actions[0].tier, 'major');
  assert.equal(report.actions[1].savingKg, 8128.68);
  assert.equal(report.actions[2].savingKg, 8073);
  assert.equal(report.actions[3].savingKg, 980);
  assert.equal(report.actions[3].tier, 'major');
  assert.equal(report.actions[4].savingKg, 310);
  assert.equal(report.actions[4].tier, 'quick');
  assert.equal(report.actions[5].savingKg, 127.0176);
  assert.equal(report.actions[6].savingKg, 26.6496);
  assert.ok(report.actions.every((action) => typeof action.title === 'string' && action.title.length > 5));
  assert.ok(report.actions.every((action) => typeof action.detail === 'string' && action.detail.length > 10));
});

test('keeps assumptions, facts, gaps, exclusions and sources with the report', () => {
  const report = calculateIclca2026(baseline(), data);

  assert.ok(report.assumptions.some((item) => item.label === 'Participants in scenario'));
  assert.ok(report.assumptions.some((item) => item.label === 'Origin mix'));
  assert.ok(report.assumptions.some((item) => item.label === 'Hotel stays'));
  assert.ok(report.assumptions.some((item) => item.label === 'Venue electricity'));
  assert.ok(report.assumptions.some((item) => item.label === 'Meals'));
  assert.ok(report.assumptions.some((item) => item.label === 'Shuttle and tour coaches'));
  assert.ok(report.assumptions.some((item) => item.label === 'Materials and waste'));
  assert.ok(report.facts.some((fact) => fact.label === 'Scale'));
  assert.ok(report.facts.some((fact) => fact.label === 'Venue'));
  assert.equal(report.sources.length, data.sources.length);
  assert.deepEqual(report.dataGaps, data.dataGaps);
  assert.deepEqual(report.exclusions, data.exclusions);
  assert.equal(report.methodology, data.methodology);
});

test('updates totals when venue, hotel, travel, and meal assumptions change', () => {
  const actualVenue = baseline();
  actualVenue.venue.actualKwh = 500;
  let report = calculateIclca2026(actualVenue, data);
  assert.equal(report.results.venue.kwh, 500);
  assert.equal(report.results.venue.source, 'actual');
  assert.equal(report.results.venue.kg, 262);
  assert.equal(report.results.totalKgCO2e, 199063.259);
  assert.match(
    report.assumptions.find((item) => item.label === 'Venue electricity').note,
    /Actual venue electricity entered/
  );

  const sharedRooms = baseline();
  sharedRooms.hotel.guestsPerRoom = 2;
  report = calculateIclca2026(sharedRooms, data);
  assert.equal(report.results.accommodation.roomNights, 255);
  assert.equal(report.results.accommodation.kg, 10709.0055);
  assert.equal(report.results.totalKgCO2e, 188727.3415);
  assert.ok(!report.actions.some((action) => action.id === 'hotel-double'));

  const halfHotels = baseline();
  halfHotels.hotel.sharePct = 50;
  report = calculateIclca2026(halfHotels, data);
  const hotelAssumption = report.assumptions.find((item) => item.label === 'Hotel stays');
  assert.match(hotelAssumption.value, /50% stay in hotels/);
  assert.match(hotelAssumption.note, /50% of out-of-town participants/);
  assert.doesNotMatch(hotelAssumption.note, /all out-of-town/);

  const editedParticipants = baseline();
  editedParticipants.travel[0].count = 50;
  report = calculateIclca2026(editedParticipants, data);
  assert.match(
    report.assumptions.find((item) => item.label === 'Participants in scenario').note,
    /edited total of 220/
  );
  assert.match(
    report.assumptions.find((item) => item.label === 'Travel factors').note,
    /UK-territory based/
  );

  const railChina = baseline();
  railChina.travel.find((zone) => zone.zone === 'china').mode = 'rail';
  report = calculateIclca2026(railChina, data);
  assert.equal(report.results.travel.byZone.find((zone) => zone.key === 'china').kg, 5957.28);
  assert.equal(report.results.travel.totalKg, 141875.28);
  assert.equal(report.results.totalKgCO2e, 166921.627);
  assert.ok(!report.actions.some((action) => action.id === 'china-rail'));

  const plantForward = baseline();
  plantForward.meals.lunchStyle = 'vegetarian';
  plantForward.meals.galaStyle = 'vegan';
  report = calculateIclca2026(plantForward, data);
  assert.equal(report.results.catering.kg, 1200);
  const lunchAction = report.actions.find((action) => action.id === 'catering-plant-forward');
  assert.equal(lunchAction.savingKg, 120);
  assert.equal(lunchAction.title, 'Make lunches plant-forward');
  assert.match(lunchAction.detail, /the 2 lunches .*\(vegan mains\)/);

  const fullyPlant = baseline();
  fullyPlant.meals.lunchStyle = 'vegan';
  fullyPlant.meals.galaStyle = 'vegan';
  report = calculateIclca2026(fullyPlant, data);
  assert.ok(!report.actions.some((action) => action.id === 'catering-plant-forward'));
});

test('hotel room-nights follow the assumed Shanghai-local share', () => {
  const input = baseline();
  input.travel.find((zone) => zone.zone === 'shanghai').count = 40;
  input.travel.find((zone) => zone.zone === 'china').count = 60;
  const report = calculateIclca2026(input, data);

  assert.deepEqual(report.participants, { total: 200, local: 40, outOfTown: 160 });
  assert.equal(report.results.accommodation.roomNights, 480);
  assert.equal(report.results.travel.byZone.find((zone) => zone.key === 'china').kg, 32976);
});

test('rejects malformed ICLCA datasets and invalid scenarios', () => {
  assert.throws(() => calculateIclca2026(baseline(), null), /ICLCA/i);
  assert.throws(
    () => calculateIclca2026(baseline(), { ...data, factors: { ...data.factors, grid: null } }),
    /factors|grid/i
  );
  assert.throws(
    () => calculateIclca2026(baseline(), { ...data, event: { ...data.event, coreDays: 0 } }),
    /coreDays|event/i
  );
  assert.throws(() => calculateIclca2026(null, data), /input/i);

  const missingZone = baseline();
  missingZone.travel.pop();
  assert.throws(() => calculateIclca2026(missingZone, data), /travel zone/i);

  const duplicateZone = baseline();
  duplicateZone.travel.push({ ...duplicateZone.travel[1] });
  assert.throws(() => calculateIclca2026(duplicateZone, data), /duplicate travel zone/i);

  const unknownZone = baseline();
  unknownZone.travel[0].zone = 'mars';
  assert.throws(() => calculateIclca2026(unknownZone, data), /unknown travel zone/i);

  const badCount = baseline();
  badCount.travel[0].count = -1;
  assert.throws(() => calculateIclca2026(badCount, data), /count|non-negative/i);

  const fractionalCount = baseline();
  fractionalCount.travel[0].count = 1.5;
  assert.throws(() => calculateIclca2026(fractionalCount, data), /count/i);

  const badMode = baseline();
  badMode.travel[0].mode = 'teleport';
  assert.throws(() => calculateIclca2026(badMode, data), /mode/i);

  const noParticipants = baseline();
  noParticipants.travel.forEach((zone) => {
    zone.count = 0;
  });
  assert.throws(() => calculateIclca2026(noParticipants, data), /participant/i);

  const badHotel = baseline();
  badHotel.hotel = { sharePct: 101, nights: 3, guestsPerRoom: 1 };
  assert.throws(() => calculateIclca2026(badHotel, data), /sharePct/i);
  const negativeNights = baseline();
  negativeNights.hotel = { sharePct: 100, nights: -1, guestsPerRoom: 1 };
  assert.throws(() => calculateIclca2026(negativeNights, data), /nights/i);
  const zeroGuests = baseline();
  zeroGuests.hotel = { sharePct: 100, nights: 3, guestsPerRoom: 0 };
  assert.throws(() => calculateIclca2026(zeroGuests, data), /guestsPerRoom/i);

  const badVenue = baseline();
  badVenue.venue.actualKwh = -1;
  assert.throws(() => calculateIclca2026(badVenue, data), /actualKwh/i);
  const nanVenue = baseline();
  nanVenue.venue.actualKwh = NaN;
  assert.throws(() => calculateIclca2026(nanVenue, data), /actualKwh/i);

  const badLunch = baseline();
  badLunch.meals.lunchStyle = 'fish';
  assert.throws(() => calculateIclca2026(badLunch, data), /lunch style/i);
  const badGala = baseline();
  badGala.meals.galaStyle = 'buffet';
  assert.throws(() => calculateIclca2026(badGala, data), /gala/i);

  const badShuttle = baseline();
  badShuttle.shuttle.busKm = -1;
  assert.throws(() => calculateIclca2026(badShuttle, data), /busKm/i);
  const noRiders = baseline();
  noRiders.shuttle.passengersPerCoach = 0;
  assert.throws(() => calculateIclca2026(noRiders, data), /passengersPerCoach/i);

  const badMaterials = baseline();
  badMaterials.materialsWaste.perAttendeeKgCO2e = -1;
  assert.throws(() => calculateIclca2026(badMaterials, data), /perAttendeeKgCO2e/i);

  const overflow = baseline();
  overflow.travel[0].count = 1e308;
  assert.throws(() => calculateIclca2026(overflow, data), /finite/i);
});

test('iclca2026ToCsv exports summary, categories, assumptions, actions and sources', () => {
  const report = calculateIclca2026(baseline(), data);
  const csv = iclca2026ToCsv(report);
  const lines = csv.split('\n');

  assert.equal(lines[0], '"Section","Metric","Value","Unit","Details"');
  assert.ok(
    csv.includes(
      '"Summary","Total footprint","199.436347","tCO2e","Assumption-based screening estimate for ICLCA 2026"'
    )
  );
  assert.ok(csv.includes('"Summary","Per attendee","997.181735","kgCO2e","200 participants"'));
  assert.ok(
    csv.includes(
      '"Summary","Per attendee per core conference day","498.5908675","kgCO2e","2 core conference days"'
    )
  );
  assert.ok(csv.includes('"Scope","Scope 2 - purchased venue electricity","0.635088","tCO2e"'));
  assert.ok(csv.includes('"Category","Travel","174.39","tCO2e","87.4414% of total"'));
  assert.ok(
    csv.includes(
      '"Travel zone","China outside Shanghai","38.472","tCO2e","70 people; air; 2400 km round trip"'
    )
  );
  assert.ok(
    csv.includes(
      '"Action","Book twin rooms for out-of-town guests","10.7090055","tCO2e"'
    )
  );
  assert.ok(
    csv.includes(
      '"Known fact","Scale","More than 200 participants from 24 countries","","utmnews, sjtu"'
    )
  );
  assert.ok(csv.includes('"Known fact","Meals","'));
  assert.ok(csv.includes('"Source","Electricity CO2 emission factors 2021–2024",'));
  assert.ok(csv.includes('"Data gap","Participant counts by country and travel mode",'));
  assert.ok(csv.includes('"Not included","Airport transfers and self-arranged travel'));
  for (const line of lines) {
    assert.equal((line.match(/"/g) || []).length % 2, 0, `unbalanced quotes: ${line}`);
  }
});
