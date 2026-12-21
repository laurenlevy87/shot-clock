import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, addMonths, meetsMinimumDate } from '../src/js/engine/dates.js';
import { liveSpacingValid, validatePriorDoses } from '../src/js/engine/validate.js';

const DOB = '2024-01-15';
const TODAY = '2026-12-21';

describe('4-day grace period', () => {
  it('accepts a dose 4 days before the minimum age or interval', () => {
    const min = '2024-03-15';
    assert.equal(meetsMinimumDate(addDays(min, -4), min, { grace: true }), true);
    const result = validatePriorDoses(
      [
        { vaccine: 'HepB', product: 'HepB', date: DOB },
        { vaccine: 'HepB', product: 'HepB', date: addDays(addDays(DOB, 28), -4) },
      ],
      { dob: DOB, today: TODAY },
    );
    assert.equal(result.doses[1].valid, true);
  });

  it('rejects a dose 5 days before the minimum age or interval', () => {
    const min = addDays(DOB, 28);
    assert.equal(meetsMinimumDate(addDays(min, -5), min, { grace: true }), false);
    const result = validatePriorDoses(
      [
        { vaccine: 'HepB', product: 'HepB', date: DOB },
        { vaccine: 'HepB', product: 'HepB', date: addDays(min, -5) },
      ],
      { dob: DOB, today: TODAY },
    );
    assert.equal(result.doses[1].valid, false);
    assert.match(result.doses[1].reasons.join(' '), /4 weeks|grace|early|interval/i);
  });

  it('does not apply the grace period to 28-day live-vaccine spacing', () => {
    const mmr = addMonths(DOB, 12);
    const varicellaEarly = addDays(mmr, 24);
    assert.equal(liveSpacingValid(mmr, varicellaEarly), false);
    const result = validatePriorDoses(
      [
        { vaccine: 'MMR', product: 'MMR', date: mmr },
        { vaccine: 'VAR', product: 'VAR', date: varicellaEarly },
      ],
      { dob: DOB, today: TODAY },
    );
    assert.equal(result.doses[1].valid, false);
    assert.match(result.doses[1].reasons.join(' '), /28 days|grace period does not/i);
  });
});

describe('live-vaccine 28-day spacing', () => {
  const mmr = addMonths(DOB, 12);

  it('accepts MMR and varicella on the same day', () => {
    const result = validatePriorDoses(
      [
        { vaccine: 'MMR', product: 'MMR', date: mmr },
        { vaccine: 'VAR', product: 'VAR', date: mmr },
      ],
      { dob: DOB, today: TODAY },
    );
    assert.equal(result.doses[0].valid, true);
    assert.equal(result.doses[1].valid, true);
  });

  it('rejects MMR and varicella 14 days apart and does not count the second dose', () => {
    const result = validatePriorDoses(
      [
        { vaccine: 'MMR', product: 'MMR', date: mmr },
        { vaccine: 'VAR', product: 'VAR', date: addDays(mmr, 14) },
      ],
      { dob: DOB, today: TODAY },
    );
    assert.equal(result.doses[1].valid, false);
    assert.equal(result.history.VAR.length, 0);
  });

  it('accepts MMR and varicella 28 days apart', () => {
    const result = validatePriorDoses(
      [
        { vaccine: 'MMR', product: 'MMR', date: mmr },
        { vaccine: 'VAR', product: 'VAR', date: addDays(mmr, 28) },
      ],
      { dob: DOB, today: TODAY },
    );
    assert.equal(result.doses[1].valid, true);
    assert.equal(result.history.VAR.length, 1);
  });

  it('accepts oral rotavirus and MMR 10 days apart', () => {
    const infant = '2026-01-15';
    const rv = addDays(infant, 70);
    const mmrEarly = addDays(rv, 10);
    const result = validatePriorDoses(
      [
        { vaccine: 'RV', product: 'Rotarix', date: rv },
        { vaccine: 'MMR', product: 'MMR', date: mmrEarly },
      ],
      { dob: infant, today: TODAY },
    );
    assert.equal(result.doses[0].valid, true);
    assert.equal(result.doses[1].reasons.join(' ').includes('28 days'), false);

    const laterRv = validatePriorDoses(
      [
        { vaccine: 'MMR', product: 'MMR', date: addMonths(infant, 12) },
        { vaccine: 'RV', product: 'RotaTeq', date: addDays(addMonths(infant, 12), 10) },
      ],
      { dob: infant, today: '2027-03-01' },
    );
    assert.equal(laterRv.doses[1].reasons.join(' ').includes('28 days'), false);
    assert.match(laterRv.doses[1].reasons.join(' '), /8 months/);
  });
});
