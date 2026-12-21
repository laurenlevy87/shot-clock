import { COMBO_COMPONENTS, expandProduct } from './catalog.js';
import { addDays, addMonths, addYears, dateAtAge, diffDays } from './dates.js';

export function emptyHistory() {
  return {
    HepB: [],
    RV: [],
    DTaP: [],
    Hib: [],
    PCV: [],
    IPV: [],
    MMR: [],
    VAR: [],
    HepA: [],
    HPV: [],
    MenACWY: [],
    Tdap: [],
    Flu: [],
    COVID: [],
    RSV: [],
    live: [],
    invalidLive: [],
    mmrv: [],
  };
}

export function cloneHistory(history) {
  const next = emptyHistory();
  for (const key of Object.keys(next)) next[key] = (history[key] || []).map((d) => ({ ...d }));
  return next;
}

export function resolveDoseDate(dose, dob) {
  if (dose.date) return dose.date;
  if (dose.age && dob) {
    return dateAtAge(dob, {
      years: Number(dose.age.years) || 0,
      months: Number(dose.age.months) || 0,
      weeks: Number(dose.age.weeks) || 0,
      days: Number(dose.age.days) || 0,
    });
  }
  return null;
}

export function normalizePriorDoses(priorDoses, dob) {
  return (priorDoses || [])
    .map((dose, index) => {
      const product = dose.product || dose.vaccine;
      const antigens = dose.antigens?.length ? dose.antigens : expandProduct(product, dose.vaccine);
      return {
        id: dose.id || `prior-${index + 1}`,
        vaccine: dose.vaccine || product,
        product,
        date: resolveDoseDate(dose, dob),
        antigens,
        source: 'prior',
      };
    })
    .filter((d) => d.date && d.antigens.length)
    .sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : a.date < b.date ? -1 : 1));
}

export function lastDose(history, antigen) {
  const list = history[antigen] || [];
  return list.length ? list[list.length - 1] : null;
}

export function lastLive(history) {
  return history.live.length ? history.live[history.live.length - 1] : null;
}

export function recordValidDose(history, entry) {
  for (const antigen of entry.antigens) {
    if (!history[antigen]) history[antigen] = [];
    history[antigen].push({
      date: entry.date,
      product: entry.product,
      combo: entry.combo || null,
      doseNumber: history[antigen].length + 1,
    });
  }
  const liveAntigens = entry.antigens.filter((a) => a === 'MMR' || a === 'VAR');
  if (entry.product === 'LAIV' || entry.antigens.includes('LAIV')) {
    history.live.push({ date: entry.date, product: 'LAIV', antigens: ['LAIV'] });
  } else if (liveAntigens.length) {
    history.live.push({ date: entry.date, product: entry.product, antigens: liveAntigens });
  }
  if (entry.product === 'ProQuad' || entry.product === 'MMRV') {
    history.mmrv.push({ date: entry.date, product: entry.product });
  }
}

export function recordInvalidLive(history, entry) {
  history.invalidLive.push({ date: entry.date, product: entry.product, antigens: entry.antigens });
}

export function hibProductClass(doses) {
  if (!doses.length) return 'unknown';
  if (doses.every((d) => d.product === 'PedvaxHIB')) return 'PedvaxHIB';
  return 'PRP-T';
}

export function firstDoseBeforeFirstBirthday(doses, dob) {
  if (!doses.length) return false;
  return doses[0].date < addYears(dob, 1);
}

export function ageAtLeast(dob, on, spec) {
  return on >= dateAtAge(dob, spec);
}

export function minAgeDate(dob, spec) {
  return dateAtAge(dob, spec);
}

export function intervalDate(prevDate, interval) {
  if (!prevDate) return null;
  if (interval.months) return addMonths(prevDate, interval.months);
  if (interval.weeks) return addDays(prevDate, interval.weeks * 7);
  return addDays(prevDate, interval.days || 0);
}

export function comboAntigens(product) {
  return COMBO_COMPONENTS[product] ? [...COMBO_COMPONENTS[product]] : null;
}

export function daysBetween(a, b) {
  return diffDays(a, b);
}
