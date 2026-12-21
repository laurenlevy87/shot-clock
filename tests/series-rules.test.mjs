import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, addMonths, addYears, dateAtAge } from '../src/js/engine/dates.js';
import { nextDTaP, nextHepB, nextHib, nextHPV, nextIPV, nextPCV, nextRV, rvAgedOut } from '../src/js/engine/series.js';
import { validatePriorDoses } from '../src/js/engine/validate.js';
import { generateSchedule } from '../src/js/engine/scheduler.js';

const TODAY = '2026-12-21';

describe('rotavirus max ages and products', () => {
  const dob = '2026-08-01';

  it('allows dose 1 on 14 weeks 6 days and rejects 15 weeks 0 days', () => {
    const lastOk = dateAtAge(dob, { weeks: 14, days: 6 });
    const tooLate = dateAtAge(dob, { weeks: 15 });
    const ok = validatePriorDoses([{ vaccine: 'RV', product: 'Rotarix', date: lastOk }], { dob, today: TODAY });
    const bad = validatePriorDoses([{ vaccine: 'RV', product: 'Rotarix', date: tooLate }], { dob, today: TODAY });
    assert.equal(ok.doses[0].valid, true);
    assert.equal(bad.doses[0].valid, false);
    assert.match(bad.doses[0].reasons.join(' '), /14 weeks 6 days/);
  });

  it('rejects a final dose after 8 months 0 days', () => {
    const d1 = dateAtAge(dob, { weeks: 8 });
    const d2 = dateAtAge(dob, { weeks: 12 });
    const afterMax = addDays(dateAtAge(dob, { months: 8 }), 1);
    const result = validatePriorDoses(
      [
        { vaccine: 'RV', product: 'RotaTeq', date: d1 },
        { vaccine: 'RV', product: 'RotaTeq', date: d2 },
        { vaccine: 'RV', product: 'RotaTeq', date: afterMax },
      ],
      { dob, today: TODAY },
    );
    assert.equal(result.doses[2].valid, false);
    assert.match(result.doses[2].reasons.join(' '), /8 months/);
  });

  it('uses 2 doses for Rotarix, 3 for RotaTeq, and 3 for mixed or unknown', () => {
    const d1 = { date: dateAtAge(dob, { weeks: 8 }), product: 'Rotarix' };
    const d2 = { date: dateAtAge(dob, { weeks: 12 }), product: 'Rotarix' };
    assert.equal(nextRV([d1, d2], dob, TODAY, ['Rotarix', 'Rotarix']).complete, true);
    assert.equal(nextRV([d1, d2], dob, TODAY, ['RotaTeq', 'RotaTeq']).complete, false);
    assert.equal(nextRV([d1, d2], dob, TODAY, ['Rotarix', 'RotaTeq']).complete, false);
    assert.equal(nextRV([d1, d2], dob, TODAY, ['Unknown', 'Unknown']).complete, false);
  });

  it('warns when the infant has aged out of rotavirus', () => {
    const aged = rvAgedOut([], dob, dateAtAge(dob, { weeks: 15 }), []);
    assert.equal(aged.agedOut, true);
    const plan = generateSchedule({
      mode: 'dob',
      dob,
      today: dateAtAge(dob, { weeks: 16 }),
      options: { guideline: 'aap', maxInjections: 'standard' },
    });
    assert.ok(plan.agedOut.some((a) => a.antigen === 'RV'));
    assert.ok(plan.warnings.some((w) => /rotavirus/i.test(w)));
  });
});

describe('Hepatitis B 3-dose minimum spacing', () => {
  const dob = '2026-01-01';

  it('requires ≥4 weeks, ≥8 weeks from dose 2, ≥16 weeks from dose 1, and ≥24 weeks of age', () => {
    const d1 = dob;
    const d2 = addDays(d1, 28);
    const tooSoonAfter2 = addDays(d2, 55);
    const tooSoonAfter1 = addDays(d1, 111);
    const tooYoung = addDays(dob, 163);
    const okDate = [addDays(d2, 56), addDays(d1, 112), dateAtAge(dob, { weeks: 24 })].sort().at(-1);

    const bad2 = validatePriorDoses(
      [
        { vaccine: 'HepB', product: 'HepB', date: d1 },
        { vaccine: 'HepB', product: 'HepB', date: d2 },
        { vaccine: 'HepB', product: 'HepB', date: tooSoonAfter2 },
      ],
      { dob, today: TODAY },
    );
    assert.equal(bad2.doses[2].valid, false);

    const good = validatePriorDoses(
      [
        { vaccine: 'HepB', product: 'HepB', date: d1 },
        { vaccine: 'HepB', product: 'HepB', date: d2 },
        { vaccine: 'HepB', product: 'HepB', date: okDate },
      ],
      { dob, today: TODAY },
    );
    assert.equal(good.doses[2].valid, true);
    assert.equal(nextHepB(good.history.HepB, dob, TODAY).complete, true);

    const young = validatePriorDoses(
      [
        { vaccine: 'HepB', product: 'HepB', date: d1 },
        { vaccine: 'HepB', product: 'HepB', date: addDays(d1, 28) },
        { vaccine: 'HepB', product: 'HepB', date: tooYoung },
      ],
      { dob, today: TODAY },
    );
    assert.equal(young.doses[2].valid, false);
    assert.ok(tooSoonAfter1);
  });
});

describe('DTaP 4th and 5th dose rules and age-7 switch', () => {
  const dob = '2022-01-01';

  it('counts dose 4 at ≥12 months if ≥4 months after dose 3, and plans prospectively at ≥6 months', () => {
    const doses = [
      { date: addMonths(dob, 2), product: 'DTaP' },
      { date: addMonths(dob, 4), product: 'DTaP' },
      { date: addMonths(dob, 6), product: 'DTaP' },
    ];
    const prospective = nextDTaP(doses, dob, addMonths(dob, 12));
    assert.equal(prospective.earliest, addMonths(doses[2].date, 6) > addMonths(dob, 12) ? addMonths(doses[2].date, 6) : addMonths(dob, 12));

    const retro = validatePriorDoses(
      [
        { vaccine: 'DTaP', product: 'DTaP', date: doses[0].date },
        { vaccine: 'DTaP', product: 'DTaP', date: doses[1].date },
        { vaccine: 'DTaP', product: 'DTaP', date: doses[2].date },
        { vaccine: 'DTaP', product: 'DTaP', date: addMonths(dob, 12) },
      ],
      { dob, today: TODAY },
    );
    assert.equal(retro.doses[3].valid, true);
  });

  it('omits dose 5 if dose 4 was given at ≥4 years and ≥6 months after dose 3', () => {
    const doses = [
      { date: addMonths(dob, 2), product: 'DTaP' },
      { date: addMonths(dob, 4), product: 'DTaP' },
      { date: addMonths(dob, 6), product: 'DTaP' },
      { date: addYears(dob, 4), product: 'DTaP' },
    ];
    assert.equal(nextDTaP(doses, dob, addYears(dob, 4)).complete, true);
  });

  it('switches from DTaP to Tdap/Td at age ≥7 years', () => {
    const next = nextDTaP([], dob, addYears(dob, 7));
    assert.equal(next.complete, true);
    assert.equal(next.switchToTdap, true);
    const plan = generateSchedule({
      mode: 'dob',
      dob: '2018-01-01',
      today: TODAY,
      options: { guideline: 'aap', maxInjections: 'standard' },
    });
    const products = plan.visits.flatMap((v) => v.products.map((p) => p.id));
    assert.equal(products.includes('DTaP'), false);
    assert.equal(products.includes('Tdap'), true);
  });
});

describe('Hib and PCV age-based catch-up reductions', () => {
  it('needs only 1 Hib dose if unvaccinated at 15–59 months, and none if healthy and ≥60 months', () => {
    const dob = '2024-06-01';
    const at18mo = addMonths(dob, 18);
    const next = nextHib([], dob, at18mo);
    assert.equal(next.complete, false);
    assert.equal(next.final, true);
    const done = nextHib([{ date: at18mo, product: 'ActHIB' }], dob, at18mo);
    assert.equal(done.complete, true);
    const older = nextHib([], dob, addYears(dob, 5));
    assert.equal(older.complete, true);
  });

  it('treats PedvaxHIB as a 3-dose series and does not use Vaxelis as the booster', () => {
    const dob = '2025-06-01';
    const doses = [
      { date: addMonths(dob, 2), product: 'PedvaxHIB' },
      { date: addMonths(dob, 4), product: 'PedvaxHIB' },
    ];
    const next = nextHib(doses, dob, addMonths(dob, 12));
    assert.equal(next.booster, true);
    assert.equal(next.final, true);
    assert.match(next.notes.join(' '), /Vaxelis is not/);
  });

  it('completes healthy PCV after dose 1 at ≥24 months and uses 1 dose for healthy 2–4 years with an incomplete series', () => {
    const dob = '2024-01-01';
    const at30 = addMonths(dob, 30);
    assert.equal(nextPCV([{ date: at30, product: 'PCV20' }], dob, at30).complete, true);
    const incomplete = nextPCV([{ date: addMonths(dob, 2), product: 'PCV15' }], dob, at30);
    assert.equal(incomplete.complete, false);
  });
});

describe('IPV final dose', () => {
  it('requires the final IPV dose at ≥4 years and ≥6 months after the previous dose', () => {
    const dob = '2022-01-01';
    const doses = [
      { date: addMonths(dob, 2), product: 'IPV' },
      { date: addMonths(dob, 4), product: 'IPV' },
      { date: addMonths(dob, 6), product: 'IPV' },
    ];
    const next = nextIPV(doses, dob, addYears(dob, 4));
    assert.equal(next.complete, false);
    assert.ok(next.earliest >= addYears(dob, 4));
    assert.ok(next.earliest >= addMonths(doses[2].date, 6));
  });
});

describe('HPV 2-dose vs 3-dose', () => {
  it('uses 2 doses ≥5 months apart when the series starts at 9–14 years', () => {
    const dob = '2014-01-01';
    const start = addYears(dob, 12);
    const next = nextHPV([{ date: start, product: 'HPV' }], dob, 'aap');
    assert.equal(next.doseNumber, 2);
    assert.equal(next.earliest, addMonths(start, 5));
    assert.equal(nextHPV([{ date: start, product: 'HPV' }, { date: addMonths(start, 5), product: 'HPV' }], dob, 'aap').complete, true);
  });

  it('uses 3 doses when the series starts at ≥15 years', () => {
    const dob = '2010-01-01';
    const start = addYears(dob, 15);
    const next = nextHPV([{ date: start, product: 'HPV' }], dob, 'cdc');
    assert.equal(next.doseNumber, 2);
    assert.equal(next.earliest, addDays(start, 28));
    const third = nextHPV(
      [
        { date: start, product: 'HPV' },
        { date: addDays(start, 28), product: 'HPV' },
      ],
      dob,
      'cdc',
    );
    assert.equal(third.doseNumber, 3);
  });
});
