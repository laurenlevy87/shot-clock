import { ANTIGEN_META, COMBO_PRODUCTS, LIVE_INJECTABLE } from './catalog.js';
import {
  addDays,
  addMonths,
  addYears,
  dateAtAge,
  diffDays,
  meetsMinimumDate,
} from './dates.js';
import {
  cloneHistory,
  emptyHistory,
  lastDose,
  normalizePriorDoses,
  recordInvalidLive,
  recordValidDose,
} from './history.js';
import {
  dtapComplete,
  fluCutoff,
  nextDTaP,
  nextHepA,
  nextHepB,
  nextHib,
  nextHPV,
  nextIPV,
  nextMenACWY,
  nextMMR,
  nextPCV,
  nextRV,
  nextTdap,
  nextVAR,
  rvAgedOut,
} from './series.js';

function liveAntigensOf(dose) {
  const live = [];
  if (dose.product === 'LAIV' || dose.antigens.includes('LAIV')) live.push('LAIV');
  if (dose.antigens.includes('MMR')) live.push('MMR');
  if (dose.antigens.includes('VAR')) live.push('VAR');
  if (dose.product === 'ProQuad' || dose.product === 'MMRV') {
    if (!live.includes('MMR')) live.push('MMR');
    if (!live.includes('VAR')) live.push('VAR');
  }
  return live;
}

function minAgeSpec(antigen, product) {
  switch (antigen) {
    case 'HepB':
      return { days: 0 };
    case 'RV':
    case 'DTaP':
    case 'Hib':
    case 'PCV':
    case 'IPV':
      return { weeks: 6 };
    case 'MMR':
    case 'VAR':
      return { months: 12 };
    case 'HepA':
      return { months: 12 };
    case 'HPV':
      return { years: 9 };
    case 'MenACWY':
      return { years: 0 };
    case 'Tdap':
      return { years: 7 };
    case 'Flu':
      return product === 'LAIV' ? { years: 2 } : { months: 6 };
    case 'COVID':
      return { months: 6 };
    case 'RSV':
      return { days: 0 };
    default: {
      const _exhaustive = antigen;
      return { days: 0 };
    }
  }
}

function comboAgeOk(product, dob, date) {
  const combo = COMBO_PRODUCTS[product];
  if (!combo) return { ok: true };
  const min = dateAtAge(dob, combo.minAge);
  const maxEx = dateAtAge(dob, combo.maxAgeExclusive);
  if (!meetsMinimumDate(date, min, { grace: true })) {
    return { ok: false, reason: `${product} minimum age is not met (licensed from ${JSON.stringify(combo.minAge)}).` };
  }
  if (date >= maxEx) {
    return { ok: false, reason: `${product} is licensed only before ${JSON.stringify(combo.maxAgeExclusive).replace(/[{}"]/g, '')}.` };
  }
  return { ok: true };
}

function intervalForAntigen(antigen, history, dob, date, product) {
  const doses = history[antigen] || [];
  if (!doses.length) return { ok: true };
  const prev = doses[doses.length - 1];
  const n = doses.length + 1;

  if (antigen === 'HepB') {
    if (n === 2) {
      const min = addDays(prev.date, 28);
      return checkInterval(date, min, true, 'Hepatitis B dose 2 minimum interval is 4 weeks after dose 1.');
    }
    const min = [addDays(prev.date, 56), addDays(doses[0].date, 112), dateAtAge(dob, { weeks: 24 })].sort().at(-1);
    if (date < dateAtAge(dob, { weeks: 24 }) && !meetsMinimumDate(date, dateAtAge(dob, { weeks: 24 }), { grace: true })) {
      return { ok: false, reason: 'Final Hepatitis B dose minimum age is 24 weeks.' };
    }
    return checkInterval(date, min, true, 'Final Hepatitis B dose: ≥8 weeks after the previous dose, ≥16 weeks after dose 1, and minimum age 24 weeks.');
  }

  if (antigen === 'RV') {
    return checkInterval(date, addDays(prev.date, 28), true, 'Rotavirus minimum interval between doses is 4 weeks.');
  }

  if (antigen === 'DTaP') {
    if (n === 2 || n === 3) return checkInterval(date, addDays(prev.date, 28), true, `DTaP dose ${n} minimum interval is 4 weeks.`);
    if (n === 4) {
      const minAge = addMonths(dob, 12);
      if (!meetsMinimumDate(date, minAge, { grace: true })) {
        return { ok: false, reason: 'DTaP dose 4 counts only if given at ≥12 months.' };
      }
      const retro = addMonths(prev.date, 4);
      return checkInterval(date, retro, true, 'DTaP dose 4 given at ≥12 months counts if ≥4 months after dose 3.');
    }
    if (n === 5) return checkInterval(date, addMonths(prev.date, 6), true, 'DTaP dose 5 minimum interval is 6 months after dose 4.');
  }

  if (antigen === 'Hib') {
    const next = nextHib(doses, dob, date);
    if (next.complete) return { ok: true, extra: true };
    return checkInterval(date, next.earliest, true, next.notes?.[0] || 'Hib minimum interval is not met.');
  }

  if (antigen === 'PCV') {
    const next = nextPCV(doses, dob, date);
    if (next.complete) return { ok: true, extra: true };
    return checkInterval(date, next.earliest, true, next.notes?.[0] || 'PCV minimum interval is not met.');
  }

  if (antigen === 'IPV') {
    if (n === 2) return checkInterval(date, addDays(prev.date, 28), true, 'IPV dose 2 minimum interval is 4 weeks.');
    if (n === 3) {
      if (date >= addYears(dob, 4) || meetsMinimumDate(date, addYears(dob, 4), { grace: true })) {
        return checkInterval(date, addMonths(prev.date, 6), true, 'If age ≥4 years, IPV dose 3 minimum interval is 6 months.');
      }
      return checkInterval(date, addDays(prev.date, 28), true, 'If age <4 years, IPV dose 3 minimum interval is 4 weeks.');
    }
    const min = [addMonths(prev.date, 6), addYears(dob, 4)].sort().at(-1);
    return checkInterval(date, min, true, 'Final IPV dose must be at ≥4 years and ≥6 months after the previous dose.');
  }

  if (antigen === 'MMR') {
    const counted = doses.filter((d) => d.date >= addMonths(dob, 12));
    if (!counted.length) return { ok: true };
    return checkInterval(date, addDays(counted[counted.length - 1].date, 28), true, 'MMR dose 2 minimum interval is 4 weeks.');
  }

  if (antigen === 'VAR') {
    if (date >= addYears(dob, 13) || prev.date >= addYears(dob, 13)) {
      return checkInterval(date, addDays(prev.date, 28), true, 'Varicella dose 2 minimum interval is 4 weeks at age ≥13 years.');
    }
    const threeMonths = addMonths(prev.date, 3);
    if (date >= threeMonths || meetsMinimumDate(date, threeMonths, { grace: true })) return { ok: true };
    if (diffDays(prev.date, date) >= 28) {
      return { ok: true, note: 'Varicella dose 2 given after ≥4 weeks may count even though the routine interval is 3 months. The 4-day grace period is not added on top of that allowance.' };
    }
    return { ok: false, reason: 'Varicella dose 2 is 3 months after dose 1 if younger than 13 years (a dose after ≥4 weeks may count).' };
  }

  if (antigen === 'HepA') return checkInterval(date, addMonths(prev.date, 6), true, 'Hepatitis A doses must be ≥6 months apart.');

  if (antigen === 'HPV') {
    const startedYoung = doses[0].date < addYears(dob, 15);
    if (startedYoung) return checkInterval(date, addMonths(prev.date, 5), true, 'HPV 2-dose series minimum interval is 5 months.');
    if (n === 2) return checkInterval(date, addDays(prev.date, 28), true, 'HPV 3-dose series: dose 2 minimum interval is 4 weeks.');
    const min = [addDays(prev.date, 84), addMonths(doses[0].date, 5)].sort().at(-1);
    return checkInterval(date, min, true, 'HPV dose 3: ≥12 weeks after dose 2 and ≥5 months after dose 1.');
  }

  if (antigen === 'MenACWY') return checkInterval(date, addDays(prev.date, 56), true, 'MenACWY booster minimum interval is 8 weeks.');

  if (antigen === 'Tdap') return checkInterval(date, addDays(prev.date, 28), true, 'Tdap/Td minimum interval is 4 weeks for early catch-up doses.');

  if (antigen === 'Flu') return checkInterval(date, addDays(prev.date, 28), true, 'Influenza dose 2 minimum interval is 4 weeks.');

  if (antigen === 'COVID') return checkInterval(date, addDays(prev.date, 28), true, 'COVID-19 minimum interval used here is 4 weeks.');

  return { ok: true };
}

function checkInterval(date, minimum, grace, reason) {
  if (meetsMinimumDate(date, minimum, { grace })) return { ok: true };
  const short = diffDays(date, minimum);
  return { ok: false, reason: `${reason} This dose is ${short} day${short === 1 ? '' : 's'} before the minimum${grace ? ' (grace period is 4 days)' : ''}.` };
}

function liveSpacingOk(history, dose) {
  const live = liveAntigensOf(dose);
  if (!live.length) return { ok: true };
  const previous = [...history.live, ...history.invalidLive].sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!previous.length) return { ok: true };
  const last = previous[previous.length - 1];
  if (last.date === dose.date) return { ok: true };
  const gap = diffDays(last.date, dose.date);
  if (gap >= 28) return { ok: true };
  return {
    ok: false,
    reason: `Live injectable/nasal vaccines (MMR, varicella, MMRV, LAIV) must be given on the same day or separated by ≥28 days. This dose is ${gap} days after the previous live dose. The 4-day grace period does not shorten the 28-day live-vaccine interval.`,
  };
}

function mmrvIntervalOk(history, dose) {
  if (dose.product !== 'ProQuad' && dose.product !== 'MMRV') return { ok: true };
  if (!history.mmrv.length) return { ok: true };
  const prev = history.mmrv[history.mmrv.length - 1];
  const min = addMonths(prev.date, 3);
  if (meetsMinimumDate(dose.date, min, { grace: true })) return { ok: true };
  return { ok: false, reason: 'If MMRV is used, the MMRV-to-MMRV interval is ≥3 months.' };
}

export function validatePriorDoses(priorDoses, { dob, today, guideline = 'aap' } = {}) {
  const normalized = normalizePriorDoses(priorDoses, dob);
  const history = emptyHistory();
  const results = [];
  const invalid = [];

  for (const dose of normalized) {
    const reasons = [];
    const antigenResults = [];
    if (dose.date > today) reasons.push('Dose date is after today.');
    if (dose.date < dob) reasons.push('Dose date is before the date of birth.');

    const comboCheck = comboAgeOk(dose.product, dob, dose.date);
    if (!comboCheck.ok) reasons.push(comboCheck.reason);

    const liveCheck = liveSpacingOk(history, dose);
    if (!liveCheck.ok) reasons.push(liveCheck.reason);
    const dateBlocked = dose.date > today || dose.date < dob;
    const comboBlocked = !comboCheck.ok;

    const mmrvCheck = mmrvIntervalOk(history, dose);
    if (!mmrvCheck.ok) reasons.push(mmrvCheck.reason);

    for (const antigen of dose.antigens) {
      const antigenReasons = [];
      const minDate = dateAtAge(dob, minAgeSpec(antigen, dose.product));
      if (!meetsMinimumDate(dose.date, minDate, { grace: true })) {
        const short = diffDays(dose.date, minDate);
        antigenReasons.push(`${ANTIGEN_META[antigen]?.name || antigen} minimum age is not met. This dose is ${short} days early; doses ≥5 days before the minimum age are invalid and must be repeated.`);
      }

      if (antigen === 'RV') {
        if ((history.RV || []).length === 0 && dose.date > dateAtAge(dob, { weeks: 14, days: 6 })) {
          antigenReasons.push('Rotavirus dose 1 maximum age is 14 weeks 6 days.');
        }
        if (dose.date > dateAtAge(dob, { months: 8 })) {
          antigenReasons.push('Rotavirus final dose maximum age is 8 months 0 days.');
        }
      }

      if (antigen === 'DTaP' && dose.date >= addYears(dob, 7)) {
        antigenReasons.push('DTaP is for children younger than 7 years; at ≥7 years use Tdap/Td.');
      }

      if (antigen === 'MMR' && dose.date < addMonths(dob, 12) && meetsMinimumDate(dose.date, addMonths(dob, 6), { grace: true })) {
        antigenReasons.push('An MMR dose at 6–11 months does not count toward the routine 2-dose series.');
      }

      const interval = intervalForAntigen(antigen, history, dob, dose.date, dose.product);
      if (!interval.ok) antigenReasons.push(interval.reason);

      if (dateBlocked) antigenReasons.push(dose.date > today ? 'Dose date is after today.' : 'Dose date is before the date of birth.');
      if (comboBlocked) antigenReasons.push(comboCheck.reason);
      if (!liveCheck.ok && (antigen === 'MMR' || antigen === 'VAR')) antigenReasons.push(liveCheck.reason);
      if (!mmrvCheck.ok && (antigen === 'MMR' || antigen === 'VAR')) antigenReasons.push(mmrvCheck.reason);

      antigenResults.push({
        antigen,
        valid: antigenReasons.length === 0,
        reasons: antigenReasons,
        note: interval.note || null,
      });
      if (antigenReasons.length) reasons.push(...antigenReasons);
    }

    const validAntigens = antigenResults.filter((a) => a.valid).map((a) => a.antigen);
    const fullyValid = reasons.length === 0 && validAntigens.length === dose.antigens.length;
    const record = {
      ...dose,
      valid: fullyValid,
      validAntigens,
      reasons: [...new Set(reasons)],
      antigenResults,
    };
    results.push(record);

    if (validAntigens.length) {
      recordValidDose(history, { ...dose, antigens: validAntigens });
    } else {
      invalid.push(record);
      if (liveAntigensOf(dose).length) recordInvalidLive(history, dose);
    }
    if (!fullyValid && validAntigens.length && liveAntigensOf(dose).length && !liveCheck.ok) {
      recordInvalidLive(history, dose);
    }
  }

  return {
    doses: results,
    invalid,
    history: cloneHistory(history),
    validByAntigen: Object.fromEntries(
      ['HepB', 'RV', 'DTaP', 'Hib', 'PCV', 'IPV', 'MMR', 'VAR', 'HepA', 'HPV', 'MenACWY', 'Tdap', 'Flu', 'COVID', 'RSV'].map((k) => [k, history[k]]),
    ),
  };
}

export function liveSpacingValid(firstDate, secondDate) {
  if (firstDate === secondDate) return true;
  return diffDays(firstDate, secondDate) >= 28;
}

export function graceAccepted(actual, minimum) {
  return meetsMinimumDate(actual, minimum, { grace: true });
}

export {
  dtapComplete,
  fluCutoff,
  lastDose,
  nextDTaP,
  nextHepA,
  nextHepB,
  nextHib,
  nextHPV,
  nextIPV,
  nextMenACWY,
  nextMMR,
  nextPCV,
  nextRV,
  nextTdap,
  nextVAR,
  rvAgedOut,
};
