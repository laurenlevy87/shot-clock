import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { addMonths, addYears, dateAtAge } from '../src/js/engine/dates.js';
import { bundleVisit, vaxelisAllowedAsHibBooster } from '../src/js/engine/combos.js';
import { generateSchedule } from '../src/js/engine/scheduler.js';
import { DIFFERENCES } from '../src/js/data/differences.js';
import { validatePriorDoses } from '../src/js/engine/validate.js';
import { emptyHistory } from '../src/js/engine/history.js';

const TODAY = '2026-12-21';

describe('combination vaccine bundling and age/booster limits', () => {
  it('credits combo components and refuses Vaxelis as the Hib booster', () => {
    const dob = '2026-04-01';
    const result = validatePriorDoses(
      [{ vaccine: 'Vaxelis', product: 'Vaxelis', date: addMonths(dob, 2) }],
      { dob, today: TODAY },
    );
    assert.equal(result.history.DTaP.length, 1);
    assert.equal(result.history.IPV.length, 1);
    assert.equal(result.history.Hib.length, 1);
    assert.equal(result.history.HepB.length, 1);
    assert.equal(vaxelisAllowedAsHibBooster(), false);

    const history = emptyHistory();
    history.Hib = [
      { date: addMonths(dob, 2), product: 'Vaxelis' },
      { date: addMonths(dob, 4), product: 'Vaxelis' },
      { date: addMonths(dob, 6), product: 'Vaxelis' },
    ];
    const bundled = bundleVisit(
      [
        { antigen: 'DTaP', notes: [] },
        { antigen: 'IPV', notes: [] },
        { antigen: 'Hib', booster: true, notes: [] },
        { antigen: 'HepB', notes: [] },
      ],
      { dob, date: addMonths(dob, 12), history, guideline: 'aap', useCombos: true },
    );
    assert.equal(bundled.products.some((p) => p.id === 'Vaxelis'), false);
  });

  it('keeps Pediarix inside 6 weeks through 6 years and Kinrix/Quadracel at 4–6 years', () => {
    const dob = '2020-01-01';
    const tooYoung = validatePriorDoses(
      [{ vaccine: 'Pediarix', product: 'Pediarix', date: dateAtAge(dob, { weeks: 5 }) }],
      { dob, today: TODAY },
    );
    assert.equal(tooYoung.doses[0].valid, false);
    const tooOld = validatePriorDoses(
      [{ vaccine: 'Kinrix', product: 'Kinrix', date: addYears(dob, 7) }],
      { dob, today: TODAY },
    );
    assert.equal(tooOld.doses[0].valid, false);
  });

  it('uses CDC separate MMR + varicella preference for dose 1 at 12–47 months', () => {
    const dob = '2025-06-01';
    const date = addMonths(dob, 12);
    const history = emptyHistory();
    const cdc = bundleVisit(
      [
        { antigen: 'MMR', notes: [] },
        { antigen: 'VAR', notes: [] },
      ],
      { dob, date, history, guideline: 'cdc', useCombos: true, preferSeparateMmrv: false },
    );
    assert.equal(cdc.products.some((p) => p.id === 'ProQuad'), false);
    assert.ok(cdc.notes.some((n) => /separately/i.test(n)));

    const aap = bundleVisit(
      [
        { antigen: 'MMR', notes: [] },
        { antigen: 'VAR', notes: [] },
      ],
      { dob, date, history, guideline: 'aap', useCombos: true },
    );
    assert.equal(aap.products.some((p) => p.id === 'ProQuad'), true);
  });
});

describe('split-up and delayed forward scheduler', () => {
  const dob = '2026-06-01';

  it('never exceeds 1 injection per visit when max is 1, and oral rotavirus does not count', () => {
    const plan = generateSchedule({
      mode: 'dob',
      dob,
      today: addMonths(dob, 2),
      options: { guideline: 'aap', maxInjections: 1, spacingWeeks: 4, useCombos: false },
    });
    assert.ok(plan.visits.length > 3);
    assert.ok(plan.visits.every((v) => v.injections <= 1));
    assert.ok(plan.visits.some((v) => v.oral >= 1 && v.injections <= 1));
  });

  it('never exceeds 2 injections per visit when max is 2', () => {
    const plan = generateSchedule({
      mode: 'dob',
      dob,
      today: addMonths(dob, 2),
      options: { guideline: 'aap', maxInjections: 2, spacingWeeks: 4, useCombos: true },
    });
    assert.ok(plan.visits.every((v) => v.injections <= 2));
  });

  it('honors custom visit spacing of 6 weeks', () => {
    const plan = generateSchedule({
      mode: 'dob',
      dob,
      today: addMonths(dob, 2),
      options: { guideline: 'aap', maxInjections: 1, spacingWeeks: 6 },
    });
    for (let i = 1; i < Math.min(plan.visits.length, 6); i += 1) {
      const gap = (Date.parse(plan.visits[i].date) - Date.parse(plan.visits[i - 1].date)) / 86400000;
      assert.ok(gap >= 42, `visit gap ${gap} < 42`);
    }
  });

  it('omits deferred vaccines and can delay MMR until a chosen age', () => {
    const plan = generateSchedule({
      mode: 'dob',
      dob: '2025-01-01',
      today: TODAY,
      options: {
        guideline: 'aap',
        maxInjections: 'standard',
        vaccines: {
          VAR: { status: 'skip' },
          MMR: { status: 'delay', until: { years: 4 } },
        },
      },
    });
    assert.equal(plan.visits.some((v) => v.antigens.includes('VAR')), false);
    const mmrVisit = plan.visits.find((v) => v.antigens.includes('MMR'));
    assert.ok(mmrVisit);
    assert.ok(mmrVisit.date >= addYears('2025-01-01', 4));
    assert.ok(plan.deferred.includes('VAR'));
  });

  it('builds a fresh stateless schedule and does not reuse prior in-memory history', () => {
    const first = generateSchedule({
      mode: 'dob',
      dob: '2026-01-01',
      today: TODAY,
      priorDoses: [{ vaccine: 'HepB', product: 'HepB', date: '2026-01-01' }],
      options: { guideline: 'aap' },
    });
    const second = generateSchedule({
      mode: 'dob',
      dob: '2026-01-01',
      today: TODAY,
      priorDoses: [],
      options: { guideline: 'aap' },
    });
    assert.ok(first.validation.history.HepB.length >= 1);
    assert.equal(second.validation.history.HepB.length, 0);
    assert.notEqual(first.visits[0]?.products.map((p) => p.id).join(','), undefined);
  });
});

describe('AAP 2026 vs CDC posted 2025 differences', () => {
  it('lists all 11 verified differences', () => {
    assert.equal(DIFFERENCES.length, 11);
    const topics = DIFFERENCES.map((d) => d.topic).join(' | ');
    assert.match(topics, /COVID-19, ages/);
    assert.match(topics, /COVID-19 products/);
    assert.match(topics, /HPV start age/);
    assert.match(topics, /MMRV/);
    assert.match(topics, /RSV infant products/);
    assert.match(topics, /RSV 2nd season/);
    assert.match(topics, /MenQuadfi/);
    assert.match(topics, /MenABCWY/);
    assert.match(topics, /RIV3/);
    assert.match(topics, /Influenza 2-dose/);
    assert.match(topics, /Abrysvo/);
  });

  it('starts HPV at 9 years on AAP and 11 years on CDC by default routine dating', () => {
    const dob = '2016-06-01';
    const aap = generateSchedule({ mode: 'dob', dob, today: TODAY, options: { guideline: 'aap' } });
    const cdc = generateSchedule({ mode: 'dob', dob, today: TODAY, options: { guideline: 'cdc' } });
    const aapHpv = aap.visits.find((v) => v.antigens.includes('HPV'));
    const cdcHpv = cdc.visits.find((v) => v.antigens.includes('HPV'));
    assert.ok(aapHpv.date >= addYears(dob, 9));
    assert.ok(cdcHpv.date >= addYears(dob, 11));
  });

  it('uses nirsevimab or clesrovimab wording on AAP and nirsevimab only on CDC', () => {
    const dob = '2026-10-01';
    const aap = generateSchedule({
      mode: 'dob',
      dob,
      today: '2026-12-21',
      options: { guideline: 'aap', includeRsv: true },
    });
    const cdc = generateSchedule({
      mode: 'dob',
      dob,
      today: '2026-12-21',
      options: { guideline: 'cdc', includeRsv: true },
    });
    const aapNote = aap.visits.flatMap((v) => v.notes).join(' ');
    const cdcNote = cdc.visits.flatMap((v) => v.notes).join(' ');
    assert.match(aapNote, /clesrovimab/);
    assert.match(cdcNote, /nirsevimab/);
    assert.equal(/clesrovimab/.test(cdcNote), false);
  });
});
