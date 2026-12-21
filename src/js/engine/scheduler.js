import { ANTIGEN_META, CORE_ANTIGENS, PACK_PRIORITY, OPTIONAL_ANTIGENS } from './catalog.js';
import {
  addDays,
  addMonths,
  addYears,
  compareISO,
  dateAtAge,
  formatAge,
  formatDisplayDate,
  impliedDobFromAge,
  maxISO,
  minISO,
  todayISO,
} from './dates.js';
import { FLORIDA_CHECKPOINTS } from '../data/differences.js';
import { bundleVisit, countInjections, countOral } from './combos.js';
import { cloneHistory, emptyHistory, recordValidDose } from './history.js';
import {
  inRsvSeason,
  nextCOVID,
  nextDTaP,
  nextFlu,
  nextHepA,
  nextHepB,
  nextHib,
  nextHPV,
  nextIPV,
  nextMenACWY,
  nextMMR,
  nextPCV,
  nextRSV,
  nextRV,
  nextTdap,
  nextVAR,
} from './series.js';
import { validatePriorDoses } from './validate.js';

const ALL_TRACKED = [...CORE_ANTIGENS, ...OPTIONAL_ANTIGENS];

export function defaultOptions() {
  return {
    guideline: 'aap',
    maxInjections: 'standard',
    spacingWeeks: 4,
    dontStartUntil: null,
    vaccines: {},
    useCombos: false,
    mmrvParentPreference: false,
    includeFlu: false,
    includeCovid: false,
    includeRsv: false,
    floridaCheckpoints: false,
  };
}

export function resolvePatientDob(input, today) {
  if (input.mode === 'age') {
    return impliedDobFromAge(today, {
      years: input.ageYears,
      months: input.ageMonths,
      days: input.ageDays,
    });
  }
  return input.dob;
}

function prefFor(options, antigen) {
  const key = antigen === 'Tdap' ? 'DTaP' : antigen;
  return options.vaccines?.[key] || { status: 'include' };
}

function delayDate(dob, pref, options) {
  const dates = [];
  if (options.dontStartUntil) {
    dates.push(dateAtAge(dob, options.dontStartUntil));
  }
  if (pref.status === 'delay' && pref.until) {
    dates.push(dateAtAge(dob, pref.until));
  }
  return dates.length ? maxISO(...dates) : null;
}

function liveBlockedUntil(history) {
  const dates = [...(history.live || []), ...(history.invalidLive || [])].map((d) => d.date).sort();
  if (!dates.length) return null;
  return addDays(dates[dates.length - 1], 28);
}

function nextForAntigen(antigen, history, dob, asOf, guideline, options) {
  switch (antigen) {
    case 'HepB':
      return nextHepB(history.HepB, dob, asOf);
    case 'RV':
      return nextRV(history.RV, dob, asOf, (history.RV || []).map((d) => d.product));
    case 'DTaP':
      return nextDTaP(history.DTaP, dob, asOf);
    case 'Tdap':
      return nextTdap(history.Tdap, history.DTaP, dob, asOf);
    case 'Hib':
      return nextHib(history.Hib, dob, asOf);
    case 'PCV':
      return nextPCV(history.PCV, dob, asOf);
    case 'IPV':
      return nextIPV(history.IPV, dob, asOf);
    case 'MMR':
      return nextMMR(history.MMR, dob);
    case 'VAR':
      return nextVAR(history.VAR, dob, asOf);
    case 'HepA':
      return nextHepA(history.HepA, dob);
    case 'HPV':
      return nextHPV(history.HPV, dob, guideline);
    case 'MenACWY':
      return nextMenACWY(history.MenACWY, dob, asOf);
    case 'Flu':
      return options.includeFlu ? nextFlu(history.Flu, dob, asOf, guideline) : { complete: true, skippedOptional: true };
    case 'COVID':
      return options.includeCovid ? nextCOVID(history.COVID, dob, asOf, guideline) : { complete: true, skippedOptional: true };
    case 'RSV':
      return options.includeRsv ? nextRSV(history.RSV, dob, asOf, guideline) : { complete: true, skippedOptional: true };
    default: {
      const _never = antigen;
      return { complete: true };
    }
  }
}

function antigensInPlay(options) {
  const list = [...CORE_ANTIGENS];
  if (options.includeFlu) list.push('Flu');
  if (options.includeCovid) list.push('COVID');
  if (options.includeRsv) list.push('RSV');
  return list;
}

function dueOnDate(antigen, history, dob, date, today, guideline, options) {
  const pref = prefFor(options, antigen);
  if (pref.status === 'skip') return { due: false, deferred: true };
  const next = nextForAntigen(antigen, history, dob, date, guideline, options);
  if (next.complete || next.waitingForDTaP) return { due: false, next };
  if (next.agedOut) return { due: false, agedOut: true, next };

  const delay = delayDate(dob, pref, options);
  let earliest = next.earliest;
  if (delay) earliest = maxISO(earliest, delay);
  if (next.live) {
    const blocked = liveBlockedUntil(history);
    if (blocked && date < blocked && !(history.live || []).some((d) => d.date === date)) {
      earliest = maxISO(earliest, blocked);
    }
  }
  if (antigen === 'RSV' && options.includeRsv && !inRsvSeason(date) && date < addMonths(dob, 8)) {
    const year = Number(date.slice(0, 4));
    const month = Number(date.slice(5, 7));
    const seasonOpen = month < 10 ? `${year}-10-01` : `${year}-10-01`;
    earliest = maxISO(earliest, month >= 4 && month <= 9 ? `${year}-10-01` : earliest);
  }
  if (next.latest && date > next.latest) return { due: false, agedOut: true, next };

  const routine = next.routine || earliest;
  const overdue = today >= routine;
  const target = overdue ? earliest : maxISO(earliest, routine);
  if (date < target) return { due: false, next: { ...next, earliest: target } };
  return {
    due: true,
    next: { ...next, earliest: target, antigen, label: ANTIGEN_META[antigen]?.name || antigen },
  };
}

function earliestFuture(history, dob, fromDate, today, end, guideline, options) {
  let best = null;
  for (const antigen of antigensInPlay(options)) {
    const pref = prefFor(options, antigen);
    if (pref.status === 'skip') continue;
    const probe = dueOnDate(antigen, history, dob, fromDate, today, guideline, options);
    if (probe.due) return fromDate;
    const next = probe.next;
    if (!next || next.complete || next.agedOut || next.waitingForDTaP) continue;
    let candidate = next.earliest || next.routine;
    const delay = delayDate(dob, pref, options);
    if (delay) candidate = maxISO(candidate, delay);
    if (next.live) {
      const blocked = liveBlockedUntil(history);
      if (blocked) candidate = maxISO(candidate, blocked);
    }
    if (candidate && candidate >= fromDate && candidate < end) {
      best = best ? minISO(best, candidate) : candidate;
    }
  }
  return best;
}

function packDue(dueItems, maxInjections) {
  const oral = dueItems.filter((d) => d.antigen === 'RV');
  const rest = PACK_PRIORITY.map((id) => dueItems.find((d) => d.antigen === id)).filter(Boolean).filter((d) => d.antigen !== 'RV');
  if (maxInjections === 'standard') return [...oral, ...rest];
  return [...oral, ...rest];
}

function floridaTags(history, visitAntigens, dob, date, enabled) {
  if (!enabled) return [];
  const tags = [];
  const has = (a) => (history[a] || []).length;
  const childcareNeed = ['DTaP', 'IPV', 'MMR', 'VAR', 'Hib', 'PCV', 'HepB'];
  if (visitAntigens.some((a) => childcareNeed.includes(a)) && date < addYears(dob, 6)) {
    tags.push(FLORIDA_CHECKPOINTS.childcare);
  }
  const kReady =
    (history.DTaP || []).length >= 4 &&
    (history.IPV || []).length >= 3 &&
    (history.MMR || []).filter((d) => d.date >= addMonths(dob, 12)).length >= 2 &&
    (history.HepB || []).length >= 3 &&
    (history.VAR || []).length >= 2;
  if (kReady && visitAntigens.some((a) => ['DTaP', 'IPV', 'MMR', 'VAR', 'HepB'].includes(a))) {
    tags.push(FLORIDA_CHECKPOINTS.kindergarten);
  }
  if (visitAntigens.includes('Tdap') && date >= addYears(dob, 10)) {
    tags.push(FLORIDA_CHECKPOINTS.seventh);
  }
  return tags;
}

function seriesCompleteAfter(history, dob, asOf, guideline, options) {
  const leftover = [];
  for (const antigen of antigensInPlay(options)) {
    const pref = prefFor(options, antigen);
    if (pref.status === 'skip') continue;
    const next = nextForAntigen(antigen, history, dob, asOf, guideline, options);
    if (!next.complete && !next.agedOut && !next.skippedOptional) leftover.push(antigen);
  }
  return leftover;
}

export function generateSchedule(input = {}) {
  const today = input.today || todayISO();
  const options = { ...defaultOptions(), ...(input.options || {}) };
  const guideline = options.guideline === 'cdc' ? 'cdc' : 'aap';
  const dob = resolvePatientDob(input, today);
  if (!dob) {
    return { error: 'Enter a date of birth or a current age.', visits: [], summary: null, validation: null };
  }
  if (dob > today) {
    return { error: 'Date of birth cannot be in the future.', visits: [], summary: null, validation: null };
  }

  const validation = validatePriorDoses(input.priorDoses || [], { dob, today, guideline });
  const history = cloneHistory(validation.history);
  const end = addYears(dob, 19);
  const start = maxISO(today, delayDate(dob, { status: 'include' }, options) || today);
  const spacingDays = options.maxInjections === 'standard' ? 1 : Number(options.spacingWeeks || 4) * 7;
  const maxInj = options.maxInjections === 'standard' ? Infinity : Number(options.maxInjections);

  const visits = [];
  const warnings = [];
  const agedOut = [];
  const deferred = [];

  for (const antigen of antigensInPlay(options)) {
    const pref = prefFor(options, antigen);
    if (pref.status === 'skip') deferred.push(antigen);
    const probe = nextForAntigen(antigen, history, dob, today, guideline, options);
    if (probe.agedOut) {
      agedOut.push({ antigen, reason: probe.reason });
      warnings.push(probe.reason);
    }
  }

  let cursor = start;
  let guard = 0;
  while (guard++ < 240 && cursor < end) {
    const dueItems = [];
    for (const antigen of antigensInPlay(options)) {
      const status = dueOnDate(antigen, history, dob, cursor, today, guideline, options);
      if (status.agedOut && !agedOut.some((a) => a.antigen === antigen)) {
        agedOut.push({ antigen, reason: status.next?.reason || `${antigen} aged out.` });
        warnings.push(status.next?.reason || `${antigen} aged out.`);
      }
      if (status.due) dueItems.push(status.next);
    }

    if (!dueItems.length) {
      const nextDate = earliestFuture(history, dob, addDays(cursor, 1), today, end, guideline, options);
      if (!nextDate) break;
      cursor = nextDate;
      continue;
    }

    const ordered = packDue(dueItems, options.maxInjections);
    const bundled = bundleVisit(ordered, {
      dob,
      date: cursor,
      history,
      guideline,
      useCombos: options.useCombos,
      preferSeparateMmrv: options.mmrvParentPreference,
    });

    const chosen = [];
    let injections = 0;
    for (const product of bundled.products) {
      const add = product.injections || 0;
      if (injections + add <= maxInj) {
        chosen.push(product);
        injections += add;
      }
    }

    if (!chosen.length) {
      cursor = addDays(cursor, 1);
      continue;
    }

    const visitAntigens = chosen.flatMap((p) => p.antigens);
    const notes = [...bundled.notes];
    for (const item of ordered) {
      if (visitAntigens.includes(item.antigen) && item.notes) notes.push(...item.notes);
    }
    if (chosen.some((p) => p.live) && chosen.filter((p) => p.live).length > 1) {
      notes.push('Live vaccines given on the same day.');
    }
    const liveUntil = liveBlockedUntil(history);
    if (liveUntil && cursor < liveUntil && dueItems.some((d) => d.live) && !chosen.some((p) => p.live)) {
      notes.push('28-day live-vaccine spacing: MMR, varicella, MMRV, and LAIV wait until 28 days after the previous live dose.');
    }
    if (chosen.some((p) => p.oral)) notes.push('Oral rotavirus does not count as an injection.');

    for (const product of chosen) {
      recordValidDose(history, {
        date: cursor,
        product: product.id,
        combo: product.antigens.length > 1 ? product.id : null,
        antigens: product.antigens,
      });
    }

    const tags = floridaTags(history, visitAntigens, dob, cursor, options.floridaCheckpoints);
    visits.push({
      index: visits.length + 1,
      date: cursor,
      ageLabel: formatAge(dob, cursor),
      dateLabel: input.mode === 'age' ? `Age ${formatAge(dob, cursor)}` : formatDisplayDate(cursor),
      products: chosen,
      antigens: visitAntigens,
      injections,
      oral: countOral(chosen),
      notes: [...new Set(notes)],
      tags,
    });

    const nextStart = options.maxInjections === 'standard' ? addDays(cursor, 1) : addDays(cursor, spacingDays);
    cursor = nextStart;
  }

  const leftover = seriesCompleteAfter(history, dob, minISO(addDays(end, -1), today) === today ? addDays(end, -1) : addDays(end, -1), guideline, options);
  const lastVisit = visits.at(-1);
  const summary = {
    visits: visits.length,
    maxInjections: visits.reduce((m, v) => Math.max(m, v.injections), 0),
    completionAge: lastVisit ? lastVisit.ageLabel : formatAge(dob, today),
    completionDate: lastVisit ? lastVisit.date : today,
    agedOut: agedOut.length,
    deferred: deferred.length,
    leftover,
    invalidPrior: validation.invalid.length,
  };

  return {
    dob,
    today,
    mode: input.mode || 'dob',
    guideline,
    options,
    visits,
    summary,
    validation,
    warnings: [...new Set(warnings)],
    agedOut,
    deferred,
    history,
  };
}

export function planToPlainText(plan, { displayMode } = {}) {
  if (!plan || plan.error) return plan?.error || '';
  const lines = [
    'Shot Clock — personalized immunization plan',
    `Guideline: ${plan.guideline === 'cdc' ? 'CDC (Currently Posted 2025 Schedule)' : 'AAP 2026 (Red Book)'}`,
    `Visits: ${plan.summary.visits} · Max injections in any visit: ${plan.summary.maxInjections} · Completion age: ${plan.summary.completionAge}`,
    '',
  ];
  if (plan.validation?.invalid?.length) {
    lines.push('Prior doses that do not count:');
    for (const dose of plan.validation.invalid) {
      lines.push(`- ${dose.product} on ${dose.date}: ${dose.reasons.join(' ')}`);
    }
    lines.push('');
  }
  for (const visit of plan.visits) {
    const when = displayMode === 'age' || plan.mode === 'age' ? visit.ageLabel : `${visit.dateLabel} (${visit.ageLabel})`;
    lines.push(`Visit ${visit.index}: ${when}`);
    lines.push(`  Injections: ${visit.injections}${visit.oral ? ` · Oral: ${visit.oral}` : ''}`);
    lines.push(`  ${visit.products.map((p) => p.label).join(', ')}`);
    if (visit.notes.length) lines.push(`  Notes: ${visit.notes.join(' ')}`);
    lines.push('');
  }
  lines.push('Educational planning tool. Verify every dose against official AAP/CDC schedules and with the child’s pediatrician before administering. All calculations run locally in the browser.');
  return lines.join('\n');
}

export { ALL_TRACKED, emptyHistory, compareISO };
