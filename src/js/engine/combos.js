import { ANTIGEN_META, COMBO_PRODUCTS } from './catalog.js';
import { addMonths, addYears, ageParts, dateAtAge } from './dates.js';

function ageOk(dob, date, combo) {
  return date >= dateAtAge(dob, combo.minAge) && date < dateAtAge(dob, combo.maxAgeExclusive);
}

function monthsOld(dob, date) {
  const p = ageParts(dob, date);
  return p.years * 12 + p.months;
}

export function chooseKinrixOrQuadracel(history) {
  const dtap = history.DTaP || [];
  const products = dtap.map((d) => d.product || d.combo || '');
  const pentacelFamily = products.some((p) => p === 'Pentacel' || p === 'Vaxelis' || p === 'DAPTACEL' || p === 'Quadracel');
  const infanrixFamily = products.some((p) => p === 'Pediarix' || p === 'Kinrix' || p === 'INFANRIX' || p === 'DTaP');
  if (pentacelFamily && !infanrixFamily) return COMBO_PRODUCTS.Quadracel;
  return COMBO_PRODUCTS.Kinrix;
}

export function bundleVisit(due, { dob, date, history, guideline, useCombos, preferSeparateMmrv = false }) {
  const remaining = new Set(due.map((d) => d.antigen));
  const products = [];
  const notes = [];

  const take = (combo, antigens) => {
    products.push({
      id: combo.id,
      label: combo.label,
      antigens,
      injections: 1,
      oral: 0,
      live: Boolean(combo.live),
      notes: [combo.notes],
    });
    for (const a of antigens) remaining.delete(a);
  };

  if (useCombos) {
    const hibDue = due.find((d) => d.antigen === 'Hib');
    const hibBooster = Boolean(hibDue?.booster);
    if (
      remaining.has('DTaP') &&
      remaining.has('IPV') &&
      remaining.has('Hib') &&
      remaining.has('HepB') &&
      ageOk(dob, date, COMBO_PRODUCTS.Vaxelis) &&
      !hibBooster
    ) {
      take(COMBO_PRODUCTS.Vaxelis, ['DTaP', 'IPV', 'Hib', 'HepB']);
    } else if (
      remaining.has('DTaP') &&
      remaining.has('IPV') &&
      remaining.has('Hib') &&
      ageOk(dob, date, COMBO_PRODUCTS.Pentacel)
    ) {
      take(COMBO_PRODUCTS.Pentacel, ['DTaP', 'IPV', 'Hib']);
    } else if (
      remaining.has('DTaP') &&
      remaining.has('HepB') &&
      remaining.has('IPV') &&
      ageOk(dob, date, COMBO_PRODUCTS.Pediarix) &&
      date >= dateAtAge(dob, { weeks: 6 })
    ) {
      take(COMBO_PRODUCTS.Pediarix, ['DTaP', 'HepB', 'IPV']);
    }

    if (remaining.has('DTaP') && remaining.has('IPV') && ageOk(dob, date, COMBO_PRODUCTS.Kinrix)) {
      take(chooseKinrixOrQuadracel(history), ['DTaP', 'IPV']);
    }

    const mmrVarDue = remaining.has('MMR') && remaining.has('VAR');
    const ageMo = monthsOld(dob, date);
    const firstMmr = (history.MMR || []).filter((d) => d.date >= addMonths(dob, 12)).length === 0;
    const cdcSeparate = guideline === 'cdc' && firstMmr && ageMo >= 12 && ageMo < 48;
    if (mmrVarDue && ageOk(dob, date, COMBO_PRODUCTS.ProQuad)) {
      if (cdcSeparate && !preferSeparateMmrv) {
        notes.push('CDC posted 2025: administer MMR and varicella separately for the first dose at 12–47 months. MMRV may be used if parents or caregivers express a preference.');
      } else {
        if (cdcSeparate && preferSeparateMmrv) {
          notes.push('MMRV used because a parent or caregiver preference was recorded. CDC still recommends separate MMR and varicella for the first dose at 12–47 months.');
        } else if (guideline === 'aap' && firstMmr && ageMo < 48) {
          notes.push('AAP expresses no preference between MMR plus monovalent varicella or MMRV for the first dose; counsel on rare febrile seizure 1–2 weeks after first MMRV.');
        }
        const lastMmrv = (history.mmrv || []).at(-1);
        if (!lastMmrv || date >= addMonths(lastMmrv.date, 3)) {
          take(COMBO_PRODUCTS.ProQuad, ['MMR', 'VAR']);
        } else {
          notes.push('MMRV-to-MMRV interval is ≥3 months; MMR and varicella are listed separately at this visit.');
        }
      }
    }
  }

  for (const item of due) {
    if (!remaining.has(item.antigen)) continue;
    const meta = ANTIGEN_META[item.antigen];
    products.push({
      id: item.antigen,
      label: item.label || meta?.name || item.antigen,
      antigens: [item.antigen],
      injections: meta?.injection ? 1 : 0,
      oral: meta?.oral ? 1 : 0,
      live: Boolean(meta?.live && item.antigen !== 'RV'),
      notes: item.notes || [],
    });
    remaining.delete(item.antigen);
  }

  return { products, notes };
}

export function countInjections(products) {
  return products.reduce((sum, p) => sum + (p.injections || 0), 0);
}

export function countOral(products) {
  return products.reduce((sum, p) => sum + (p.oral || 0), 0);
}

export function productFitsAge(productId, dob, date) {
  const combo = COMBO_PRODUCTS[productId];
  if (!combo) return true;
  return ageOk(dob, date, combo);
}

export function vaxelisAllowedAsHibBooster() {
  return false;
}

export function mmrAgeMonths(dob, date) {
  return monthsOld(dob, date);
}

export function fourthBirthday(dob) {
  return addYears(dob, 4);
}
