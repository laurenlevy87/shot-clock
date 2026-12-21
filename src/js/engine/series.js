// Catch-up and next-dose rules from AAP 2026 Table 2/Notes and CDC posted 2025 Table 2/Notes.
// Healthy routine + catch-up only. High-risk series are out of scope.

import { hibProductClass, intervalDate, lastDose, rvProducts } from './series-helpers.js';
import { addDays, addMonths, addYears, ageParts, dateAtAge, diffDays } from './dates.js';
import { rvSeriesLength } from './catalog.js';

function yearsMonths(dob, on) {
  return ageParts(dob, on);
}

function beforeBirthday(dob, date, years) {
  return date < addYears(dob, years);
}

function onOrAfterAge(dob, date, spec) {
  return date >= dateAtAge(dob, spec);
}

export function hepbComplete(doses, dob) {
  if (doses.length < 3) return false;
  const d1 = doses[0];
  const prev = doses[doses.length - 2];
  const last = doses[doses.length - 1];
  return (
    last.date >= dateAtAge(dob, { weeks: 24 }) &&
    last.date >= addDays(prev.date, 56) &&
    last.date >= addDays(d1.date, 112)
  );
}

export function nextHepB(doses, dob, asOf) {
  if (hepbComplete(doses, dob)) return { complete: true };
  const n = doses.length + 1;
  let earliest = dob;
  const notes = [];
  if (n === 1) {
    earliest = dob;
    notes.push('Hepatitis B minimum age is birth. Monovalent HepB is used before 6 weeks.');
  } else if (n === 2) {
    earliest = addDays(doses[0].date, 28);
    notes.push('Dose 2 minimum interval is 4 weeks after dose 1.');
  } else {
    const prev = doses[doses.length - 1];
    earliest = [
      addDays(prev.date, 56),
      addDays(doses[0].date, 112),
      dateAtAge(dob, { weeks: 24 }),
    ].sort().at(-1);
    notes.push('Final Hepatitis B dose: ≥8 weeks after the previous dose, ≥16 weeks after dose 1, and minimum age 24 weeks.');
    if (n === 4) notes.push('A 4th Hepatitis B dose is allowed when a combination vaccine that contains HepB is used after the birth dose.');
  }
  const routine = n === 1 ? dob : n === 2 ? addMonths(dob, 1) : addMonths(dob, 6);
  return { complete: false, doseNumber: n, earliest, routine, notes, antigen: 'HepB' };
}

export function rvAgedOut(doses, dob, asOf, products) {
  const needed = rvSeriesLength(products);
  if (doses.length >= needed) return { agedOut: false, complete: true };
  if (doses.length === 0 && asOf > dateAtAge(dob, { weeks: 14, days: 6 })) {
    return { agedOut: true, complete: false, reason: 'Rotavirus dose 1 cannot be started after 14 weeks 6 days (do not start on or after 15 weeks 0 days).' };
  }
  if (asOf > dateAtAge(dob, { months: 8 })) {
    return { agedOut: true, complete: false, reason: 'Rotavirus final dose maximum age is 8 months 0 days.' };
  }
  return { agedOut: false, complete: false };
}

export function nextRV(doses, dob, asOf, products) {
  const needed = rvSeriesLength(products);
  const aged = rvAgedOut(doses, dob, asOf, products);
  if (aged.complete) return { complete: true };
  if (doses.length === 0 && asOf > dateAtAge(dob, { weeks: 14, days: 6 })) {
    return { complete: false, agedOut: true, reason: aged.reason };
  }
  if (doses.length > 0 && asOf > dateAtAge(dob, { months: 8 })) {
    return { complete: false, agedOut: true, reason: 'Rotavirus final dose maximum age is 8 months 0 days.' };
  }
  const n = doses.length + 1;
  let earliest = dateAtAge(dob, { weeks: 6 });
  const notes = ['Oral rotavirus; any interval with injectable live or non-live vaccines. Does not count as an injection.'];
  if (n === 1) {
    notes.push('Dose 1 maximum age is 14 weeks 6 days.');
  } else {
    earliest = addDays(doses[doses.length - 1].date, 28);
    notes.push('Minimum interval between rotavirus doses is 4 weeks. Final dose maximum age is 8 months 0 days.');
  }
  if (needed === 2) notes.push('Rotarix is a 2-dose series.');
  else notes.push('RotaTeq, mixed products, or unknown product: 3-dose series.');
  const maxDate = n === 1 ? dateAtAge(dob, { weeks: 14, days: 6 }) : dateAtAge(dob, { months: 8 });
  const routineMonths = n === 1 ? 2 : n === 2 ? 4 : 6;
  return {
    complete: false,
    doseNumber: n,
    earliest,
    latest: maxDate,
    routine: addMonths(dob, routineMonths),
    notes,
    antigen: 'RV',
    oral: true,
  };
}

export function dtapComplete(doses, dob) {
  if (doses.length >= 5) return true;
  if (doses.length === 4) {
    const d4 = doses[3];
    const d3 = doses[2];
    return d4.date >= addYears(dob, 4) && d4.date >= addMonths(d3.date, 6);
  }
  return false;
}

export function nextDTaP(doses, dob, asOf) {
  if (asOf >= addYears(dob, 7)) return { complete: true, switchToTdap: true };
  if (dtapComplete(doses, dob)) return { complete: true };
  const n = doses.length + 1;
  let earliest = dateAtAge(dob, { weeks: 6 });
  const notes = ['DTaP minimum age is 6 weeks. DTaP is used under age 7 years.'];
  if (n === 2 || n === 3) {
    earliest = addDays(doses[n - 2].date, 28);
    notes.push(`Dose ${n} minimum interval is 4 weeks after dose ${n - 1}.`);
  } else if (n === 4) {
    earliest = [addMonths(doses[2].date, 6), addMonths(dob, 12)].sort().at(-1);
    notes.push('Dose 4 is given as early as 12 months if ≥6 months since dose 3. A dose 4 already given at ≥12 months counts if ≥4 months after dose 3.');
  } else if (n === 5) {
    earliest = addMonths(doses[3].date, 6);
    notes.push('Dose 5 minimum interval is 6 months after dose 4. Dose 5 is not needed if dose 4 was given at ≥4 years and ≥6 months after dose 3.');
  }
  const routine = [2, 4, 6, 15, 48][n - 1];
  return {
    complete: false,
    doseNumber: n,
    earliest,
    routine: routine >= 48 ? addYears(dob, 4) : addMonths(dob, routine),
    notes,
    antigen: 'DTaP',
  };
}

export function fullyVaccinatedDTaP(dtapDoses, dob) {
  return dtapComplete(dtapDoses, dob);
}

export function nextTdap(tdapDoses, dtapDoses, dob, asOf) {
  const age7 = addYears(dob, 7);
  const age11 = addYears(dob, 11);
  const age10 = addYears(dob, 10);
  const age13 = addYears(dob, 13);
  const fully = fullyVaccinatedDTaP(dtapDoses, dob);
  const notes = [];

  if (asOf < age7 && fully) {
    return {
      complete: false,
      doseNumber: 1,
      earliest: age11,
      routine: age11,
      notes: ['Tdap is routine at 11–12 years.'],
      antigen: 'Tdap',
      adolescent: true,
    };
  }

  if (asOf < age7 && !fully) {
    return { complete: false, waitingForDTaP: true, earliest: age7, antigen: 'Tdap' };
  }

  const catchup = tdapDoses.filter((d) => d.date >= age7);
  if (!fully) {
    const n = catchup.length + 1;
    let earliest = age7;
    if (n === 1) {
      notes.push('At age ≥7 years, Tdap/Td is used for catch-up. Fully vaccinated means 5 valid DTaP doses, or 4 if dose 4 was at ≥4 years.');
    } else if (n === 2) {
      earliest = addDays(catchup[0].date, 28);
      notes.push('Catch-up Tdap/Td dose 2 minimum interval is 4 weeks.');
    } else if (n === 3) {
      const firstDTaPEarly = dtapDoses[0] && dtapDoses[0].date < addYears(dob, 1);
      earliest = firstDTaPEarly ? addDays(catchup[1].date, 28) : addMonths(catchup[1].date, 6);
      notes.push(firstDTaPEarly
        ? 'Dose 3 minimum interval is 4 weeks if the first DTaP/DT dose was before the 1st birthday.'
        : 'Dose 3 minimum interval is 6 months (final) if the first DTaP/DT dose was not before the 1st birthday.');
    } else if (n === 4) {
      const firstDTaPEarly = dtapDoses[0] && dtapDoses[0].date < addYears(dob, 1);
      if (!firstDTaPEarly) return adolescentTdap(tdapDoses, dob, fully);
      earliest = addMonths(catchup[2].date, 6);
      notes.push('Dose 4 minimum interval is 6 months if the first DTaP/DT dose was before the 1st birthday.');
    } else {
      return adolescentTdap(tdapDoses, dob, true);
    }
    return { complete: false, doseNumber: n, earliest, routine: earliest, notes, antigen: 'Tdap', catchup: true };
  }

  return adolescentTdap(tdapDoses, dob, fully);
}

function adolescentTdap(tdapDoses, dob, fully) {
  const age11 = addYears(dob, 11);
  const age10 = addYears(dob, 10);
  const adolescent = tdapDoses.filter((d) => d.date >= age10);
  const givenAt7to9 = tdapDoses.some((d) => d.date >= addYears(dob, 7) && d.date < age10);
  if (adolescent.length) return { complete: true };
  if (!fully && !tdapDoses.length) {
    return { complete: false, doseNumber: 1, earliest: addYears(dob, 7), routine: addYears(dob, 7), notes: ['Tdap/Td catch-up starts at age 7 years.'], antigen: 'Tdap' };
  }
  const notes = ['Adolescent Tdap is routine at 11–12 years.'];
  if (givenAt7to9) notes.push('Age 7–9 years who received Tdap still need adolescent Tdap at 11–12 years.');
  return { complete: false, doseNumber: tdapDoses.length + 1, earliest: age11, routine: age11, notes, antigen: 'Tdap', adolescent: true };
}

export function hibComplete(doses, dob, asOf) {
  const ageMo = (() => {
    const p = ageParts(asOf >= dob ? dob : dob, asOf);
    return p.years * 12 + p.months;
  })();
  if (!doses.length) return asOf >= addYears(dob, 5);
  if (doses.some((d) => onOrAfterAge(dob, d.date, { months: 15 }))) return true;
  const kind = hibProductClass(doses);
  if (kind === 'PedvaxHIB' && doses.length >= 3 && doses[2].date >= addMonths(dob, 12)) return true;
  if (doses.length >= 4) return true;
  if (doses.length === 3 && doses.every((d) => d.date < addYears(dob, 1)) && asOf >= addYears(dob, 5)) return true;
  if (doses.length >= 2 && asOf >= addYears(dob, 5)) return true;
  return false;
}

export function nextHib(doses, dob, asOf) {
  if (hibComplete(doses, dob, asOf) && (doses.length > 0 || asOf >= addYears(dob, 5))) {
    if (!doses.length && asOf >= addYears(dob, 5)) {
      return { complete: true, notes: ['Healthy children ≥60 months who are unvaccinated do not need Hib catch-up.'] };
    }
    if (doses.length) return { complete: true };
  }
  if (!doses.length && asOf >= addYears(dob, 5)) {
    return { complete: true, notes: ['Healthy children ≥60 months who are unvaccinated do not need Hib catch-up.'] };
  }

  const kind = hibProductClass(doses);
  const notes = [];
  if (!doses.length) {
    if (asOf >= addMonths(dob, 15) || dateAtAge(dob, { months: 15 }) <= asOf) {
      return {
        complete: false,
        doseNumber: 1,
        earliest: dateAtAge(dob, { months: 15 }) > dateAtAge(dob, { weeks: 6 }) ? maxDate(dateAtAge(dob, { weeks: 6 }), asOf >= addMonths(dob, 15) ? dateAtAge(dob, { weeks: 6 }) : dateAtAge(dob, { months: 15 })) : dateAtAge(dob, { weeks: 6 }),
        routine: asOf >= addMonths(dob, 15) ? asOf : addMonths(dob, 2),
        notes: asOf >= addMonths(dob, 15)
          ? ['Unvaccinated children 15–59 months: 1 Hib dose.']
          : ['Hib minimum age is 6 weeks. PRP-T routine is 4 doses; PedvaxHIB routine is 3 doses.'],
        antigen: 'Hib',
        final: asOf >= addMonths(dob, 15),
      };
    }
    return {
      complete: false,
      doseNumber: 1,
      earliest: dateAtAge(dob, { weeks: 6 }),
      routine: addMonths(dob, 2),
      notes: ['Hib minimum age is 6 weeks. PRP-T (ActHIB, Hiberix, Pentacel, Vaxelis) is a 4-dose series; PedvaxHIB is a 3-dose series.'],
      antigen: 'Hib',
    };
  }

  if (doses.some((d) => d.date >= addMonths(dob, 15))) return { complete: true };

  const n = doses.length + 1;
  const d1 = doses[0];
  const last = doses[doses.length - 1];

  if (n === 2) {
    if (d1.date >= addMonths(dob, 15)) return { complete: true };
    if (d1.date >= addMonths(dob, 12)) {
      return {
        complete: false,
        doseNumber: 2,
        earliest: addDays(d1.date, 56),
        routine: addDays(d1.date, 56),
        notes: ['If Hib dose 1 was given at 12–14 months, dose 2 is ≥8 weeks later and is the final dose.'],
        antigen: 'Hib',
        final: true,
      };
    }
    return {
      complete: false,
      doseNumber: 2,
      earliest: addDays(d1.date, 28),
      routine: addMonths(dob, 4),
      notes: ['If Hib dose 1 was given before the 1st birthday, dose 2 minimum interval is 4 weeks.'],
      antigen: 'Hib',
    };
  }

  if (n === 3) {
    if (last.date >= addMonths(dob, 15)) return { complete: true };
    const bothPedvaxEarly = doses.length === 2 && doses.every((d) => d.product === 'PedvaxHIB' && d.date < addYears(dob, 1));
    if (bothPedvaxEarly) {
      return {
        complete: false,
        doseNumber: 3,
        earliest: maxDate(addDays(last.date, 56), addMonths(dob, 12)),
        routine: addMonths(dob, 12),
        notes: ['PedvaxHIB: dose 3 is ≥8 weeks after dose 2, at 12–15 months, and is the final dose. Vaxelis is not used as the Hib booster.'],
        antigen: 'Hib',
        booster: true,
        final: true,
      };
    }
    if (asOf < addYears(dob, 1) && d1.date < addMonths(dob, 7) && kind !== 'PedvaxHIB') {
      return {
        complete: false,
        doseNumber: 3,
        earliest: addDays(last.date, 28),
        routine: addMonths(dob, 6),
        notes: ['If current age is <12 months, dose 1 was <7 months, and the product is PRP-T, Vaxelis, or unknown, dose 3 minimum interval is 4 weeks.'],
        antigen: 'Hib',
      };
    }
    const waitUntil12 =
      (asOf < addYears(dob, 1) && d1.date >= addMonths(dob, 7) && d1.date < addMonths(dob, 12)) ||
      (asOf >= addYears(dob, 1) && asOf < addYears(dob, 5) && d1.date < addYears(dob, 1) && doses[1].date < addMonths(dob, 15));
    if (waitUntil12 || asOf >= addYears(dob, 1)) {
      return {
        complete: false,
        doseNumber: 3,
        earliest: maxDate(addDays(last.date, 56), addMonths(dob, 12)),
        routine: addMonths(dob, 12),
        notes: ['Hib dose 3 is ≥8 weeks after the previous dose and is the final dose at 12–59 months in this catch-up situation. Vaxelis is not recommended as the booster.'],
        antigen: 'Hib',
        booster: true,
        final: true,
      };
    }
    return {
      complete: false,
      doseNumber: 3,
      earliest: addDays(last.date, 28),
      routine: addMonths(dob, 6),
      notes: ['Continue the Hib primary series.'],
      antigen: 'Hib',
    };
  }

  if (n === 4) {
    const threeBeforeFirst = doses.length === 3 && doses.every((d) => d.date < addYears(dob, 1));
    if (threeBeforeFirst && asOf < addYears(dob, 5)) {
      return {
        complete: false,
        doseNumber: 4,
        earliest: maxDate(addDays(last.date, 56), addMonths(dob, 12)),
        routine: addMonths(dob, 12),
        notes: ['Hib dose 4 is ≥8 weeks after dose 3 and is the final dose, for children 12–59 months who received 3 doses before the 1st birthday. Vaxelis is not recommended as the booster.'],
        antigen: 'Hib',
        booster: true,
        final: true,
      };
    }
    return { complete: true };
  }

  return { complete: true };
}

function maxDate(a, b) {
  return a > b ? a : b;
}

export function pcvComplete(doses, dob, asOf) {
  if (!doses.length) return asOf >= addYears(dob, 5);
  if (doses.some((d) => d.date >= addYears(dob, 2)) && doses.length >= 1 && doses[0].date >= addYears(dob, 2)) return true;
  if (doses.length >= 2 && doses[0].date >= addYears(dob, 1) && doses[0].date < addYears(dob, 2)) return true;
  if (doses.length >= 4) return true;
  if (doses.length >= 3 && doses[2].date >= addYears(dob, 1) && !(doses.every((d) => d.date < addYears(dob, 1)))) return true;
  if (asOf >= addYears(dob, 2) && asOf < addYears(dob, 5) && doses.length >= 1 && doses.some((d) => d.date >= addYears(dob, 2))) return true;
  return false;
}

export function nextPCV(doses, dob, asOf) {
  if (!doses.length && asOf >= addYears(dob, 5)) {
    return { complete: true, notes: ['Healthy children 5 years and older with no PCV doses are outside the healthy 2–4 year catch-up rule used here.'] };
  }
  if (!doses.length) {
    if (asOf >= addYears(dob, 2)) {
      return {
        complete: false,
        doseNumber: 1,
        earliest: dateAtAge(dob, { weeks: 6 }),
        routine: asOf,
        notes: ['Healthy children 2–4 years with an incomplete PCV series: 1 dose. Dose 1 at ≥24 months completes the healthy series.'],
        antigen: 'PCV',
        final: true,
      };
    }
    return {
      complete: false,
      doseNumber: 1,
      earliest: dateAtAge(dob, { weeks: 6 }),
      routine: addMonths(dob, 2),
      notes: ['PCV15/PCV20 minimum age is 6 weeks. Routine series is 2, 4, 6, and 12–15 months.'],
      antigen: 'PCV',
    };
  }

  if (doses[0].date >= addYears(dob, 2)) return { complete: true };
  if (doses.length >= 2 && doses[0].date >= addYears(dob, 1)) return { complete: true };

  const last = doses[doses.length - 1];
  if (last.date >= addYears(dob, 2) && doses.length >= 1 && asOf >= addYears(dob, 2)) {
    // previous dose at ≥24 months completes healthy series
    if (doses.length >= 1 && last.date >= addYears(dob, 2)) return { complete: true };
  }

  const n = doses.length + 1;
  if (n === 2) {
    if (doses[0].date >= addYears(dob, 1)) {
      return {
        complete: false,
        doseNumber: 2,
        earliest: addDays(doses[0].date, 56),
        routine: addDays(doses[0].date, 56),
        notes: ['If PCV dose 1 was given at or after the 1st birthday, dose 2 is ≥8 weeks later and is the final dose for healthy children.'],
        antigen: 'PCV',
        final: true,
      };
    }
    return {
      complete: false,
      doseNumber: 2,
      earliest: addDays(doses[0].date, 28),
      routine: addMonths(dob, 4),
      notes: ['If PCV dose 1 was given before the 1st birthday, dose 2 minimum interval is 4 weeks.'],
      antigen: 'PCV',
    };
  }

  if (n === 3) {
    if (last.date >= addYears(dob, 2)) return { complete: true };
    if (asOf < addYears(dob, 1) && last.date < addMonths(dob, 7)) {
      return {
        complete: false,
        doseNumber: 3,
        earliest: addDays(last.date, 28),
        routine: addMonths(dob, 6),
        notes: ['If current age is <12 months and the previous PCV dose was <7 months, dose 3 minimum interval is 4 weeks.'],
        antigen: 'PCV',
      };
    }
    return {
      complete: false,
      doseNumber: 3,
      earliest: maxDate(addDays(last.date, 56), addMonths(dob, 12)),
      routine: addMonths(dob, 12),
      notes: ['PCV dose 3 is ≥8 weeks later and is the final healthy dose if the previous dose was 7–11 months (wait until ≥12 months) or current age is ≥12 months with ≥1 dose before 12 months.'],
      antigen: 'PCV',
      final: asOf >= addYears(dob, 2) ? false : true,
    };
  }

  if (n === 4) {
    const threeBefore12 = doses.length === 3 && doses.every((d) => d.date < addYears(dob, 1));
    if (threeBefore12 && asOf < addYears(dob, 5)) {
      return {
        complete: false,
        doseNumber: 4,
        earliest: maxDate(addDays(last.date, 56), addMonths(dob, 12)),
        routine: addMonths(dob, 12),
        notes: ['PCV dose 4 is ≥8 weeks after dose 3 and is the final dose for children 12–59 months who received 3 doses before 12 months.'],
        antigen: 'PCV',
        final: true,
      };
    }
    if (asOf >= addYears(dob, 2) && asOf < addYears(dob, 5)) {
      return {
        complete: false,
        doseNumber: n,
        earliest: addDays(last.date, 56),
        routine: asOf,
        notes: ['Healthy children 2–4 years with an incomplete PCV series: 1 dose.'],
        antigen: 'PCV',
        final: true,
      };
    }
    return { complete: true };
  }

  if (asOf >= addYears(dob, 2) && asOf < addYears(dob, 5) && !pcvHealthyComplete(doses, dob)) {
    return {
      complete: false,
      doseNumber: doses.length + 1,
      earliest: addDays(last.date, 56),
      routine: asOf,
      notes: ['Healthy children 2–4 years with an incomplete PCV series: 1 dose.'],
      antigen: 'PCV',
      final: true,
    };
  }

  return { complete: pcvHealthyComplete(doses, dob) };
}

function pcvHealthyComplete(doses, dob) {
  if (!doses.length) return false;
  if (doses.some((d) => d.date >= addYears(dob, 2))) return true;
  if (doses.length >= 4) return true;
  if (doses.length >= 2 && doses[0].date >= addYears(dob, 1)) return true;
  if (doses.length >= 3 && doses[2].date >= addMonths(dob, 12) && !doses.every((d) => d.date < addYears(dob, 1))) return true;
  return false;
}

export function ipvComplete(doses, dob) {
  if (doses.length >= 4 && doses.some((d) => d.date >= addYears(dob, 4))) return true;
  if (doses.length >= 3) {
    const d3 = doses[2];
    const prev = doses[1];
    if (d3.date >= addYears(dob, 4) && d3.date >= addMonths(prev.date, 6)) return true;
  }
  return false;
}

export function nextIPV(doses, dob, asOf) {
  if (ipvComplete(doses, dob)) return { complete: true };
  const n = doses.length + 1;
  let earliest = dateAtAge(dob, { weeks: 6 });
  const notes = ['IPV minimum age is 6 weeks.'];
  if (n === 2) {
    earliest = addDays(doses[0].date, 28);
    notes.push('IPV dose 2 minimum interval is 4 weeks.');
  } else if (n === 3) {
    if (asOf >= addYears(dob, 4) || dateAtAge(dob, { years: 4 }) <= addDays(doses[1].date, 28)) {
      earliest = maxDate(addMonths(doses[1].date, 6), addYears(dob, 4));
      notes.push('If current age is ≥4 years, dose 3 minimum interval is 6 months and is the final dose.');
    } else {
      earliest = addDays(doses[1].date, 28);
      notes.push('If current age is <4 years, IPV dose 3 minimum interval is 4 weeks.');
    }
  } else if (n >= 4) {
    earliest = maxDate(addMonths(doses[doses.length - 1].date, 6), addYears(dob, 4));
    notes.push('The final IPV dose is given at ≥4 years and ≥6 months after the previous dose. Combination vaccines can give ≥4 IPV doses before age 4, but a dose is still recommended at ≥4 years and ≥6 months after the previous dose.');
    if (doses.length >= 3 && doses[2].date >= addYears(dob, 4) && doses[2].date < addMonths(doses[1].date, 6)) {
      notes.push('A 4th dose is indicated if dose 3 was <6 months after dose 2.');
    }
  }
  const routine = n === 1 ? addMonths(dob, 2) : n === 2 ? addMonths(dob, 4) : n === 3 ? addMonths(dob, 6) : addYears(dob, 4);
  return { complete: false, doseNumber: Math.min(n, 4) === n ? n : n, earliest, routine, notes, antigen: 'IPV' };
}

export function nextMMR(doses, dob) {
  if (doses.length >= 2) return { complete: true };
  const counted = doses.filter((d) => d.date >= addMonths(dob, 12));
  if (counted.length >= 2) return { complete: true };
  const n = counted.length + 1;
  let earliest = addMonths(dob, 12);
  const notes = ['MMR minimum age is 12 months for the routine series. An early dose at 6–11 months for travel or outbreak does not count toward the 2-dose series.'];
  if (n === 2) {
    earliest = addDays(counted[0].date, 28);
    notes.push('MMR dose 2 minimum interval is 4 weeks.');
  }
  return {
    complete: false,
    doseNumber: n,
    earliest,
    routine: n === 1 ? addMonths(dob, 12) : addYears(dob, 4),
    notes,
    antigen: 'MMR',
    live: true,
  };
}

export function nextVAR(doses, dob, asOf) {
  if (doses.length >= 2) return { complete: true };
  const n = doses.length + 1;
  let earliest = addMonths(dob, 12);
  const notes = ['Varicella minimum age is 12 months.'];
  if (n === 2) {
    const secondWouldBeUnder13 = true;
    const useFourWeeks = asOf >= addYears(dob, 13) || doses[0].date >= addYears(dob, 13);
    if (useFourWeeks) {
      earliest = addDays(doses[0].date, 28);
      notes.push('If age ≥13 years, varicella dose 2 minimum interval is 4 weeks.');
    } else {
      earliest = addMonths(doses[0].date, 3);
      notes.push('If age <13 years, varicella dose 2 is 3 months after dose 1. A dose inadvertently given after ≥4 weeks may count; the 4-day grace period is not added on top of that allowance.');
    }
  }
  return {
    complete: false,
    doseNumber: n,
    earliest,
    routine: n === 1 ? addMonths(dob, 12) : addYears(dob, 4),
    notes,
    antigen: 'VAR',
    live: true,
  };
}

export function nextHepA(doses, dob) {
  if (doses.length >= 2) return { complete: true };
  const n = doses.length + 1;
  let earliest = addMonths(dob, 12);
  const notes = ['Hepatitis A minimum age is 12 months. Catch-up continues through 18 years.'];
  if (n === 2) {
    earliest = addMonths(doses[0].date, 6);
    notes.push('Hepatitis A doses are ≥6 months apart.');
  }
  return {
    complete: false,
    doseNumber: n,
    earliest,
    routine: n === 1 ? addMonths(dob, 12) : addMonths(doses[0]?.date || addMonths(dob, 12), 6),
    notes,
    antigen: 'HepA',
  };
}

export function nextHPV(doses, dob, guideline) {
  const startAge = guideline === 'cdc' ? 11 : 9;
  if (!doses.length) {
    return {
      complete: false,
      doseNumber: 1,
      earliest: addYears(dob, 9),
      routine: addYears(dob, startAge),
      notes: [
        guideline === 'cdc'
          ? 'CDC: HPV is routinely recommended at 11–12 years and can start at 9 years. Minimum age is 9 years.'
          : 'AAP: start the HPV series between 9 and 12 years. Minimum age is 9 years.',
      ],
      antigen: 'HPV',
    };
  }
  const startedYoung = doses[0].date < addYears(dob, 15);
  if (startedYoung) {
    if (doses.length >= 2) return { complete: true };
    return {
      complete: false,
      doseNumber: 2,
      earliest: addMonths(doses[0].date, 5),
      routine: addMonths(doses[0].date, 6),
      notes: ['If the HPV series starts at 9–14 years: 2 doses, minimum interval 5 months (routine 6–12 months).'],
      antigen: 'HPV',
    };
  }
  if (doses.length >= 3) return { complete: true };
  if (doses.length === 1) {
    return {
      complete: false,
      doseNumber: 2,
      earliest: addDays(doses[0].date, 28),
      routine: addMonths(doses[0].date, 1),
      notes: ['If the HPV series starts at ≥15 years: 3 doses. Dose 2 minimum interval is 4 weeks.'],
      antigen: 'HPV',
    };
  }
  return {
    complete: false,
    doseNumber: 3,
    earliest: [addDays(doses[1].date, 84), addMonths(doses[0].date, 5)].sort().at(-1),
    routine: addMonths(doses[0].date, 6),
    notes: ['HPV dose 3: ≥12 weeks after dose 2 and ≥5 months after dose 1.'],
    antigen: 'HPV',
  };
}

export function nextMenACWY(doses, dob, asOf) {
  const age11 = addYears(dob, 11);
  const age13 = addYears(dob, 13);
  const age16 = addYears(dob, 16);
  const age19 = addYears(dob, 19);
  if (asOf >= age19 && !doses.length) return { complete: true };
  const routineDoses = doses.filter((d) => d.date >= addYears(dob, 10));
  if (!routineDoses.length) {
    if (asOf >= age16) {
      return {
        complete: false,
        doseNumber: 1,
        earliest: age16,
        routine: age16,
        notes: ['MenACWY catch-up at 16–18 years: 1 dose.'],
        antigen: 'MenACWY',
      };
    }
    return {
      complete: false,
      doseNumber: 1,
      earliest: age11,
      routine: age11,
      notes: ['MenACWY is routine at 11–12 years and 16 years. Catch-up at 13–15 years: 1 dose now and a booster at 16–18 years (≥8 weeks later).'],
      antigen: 'MenACWY',
    };
  }
  if (routineDoses.length === 1) {
    const first = routineDoses[0];
    if (first.date >= age16) return { complete: true };
    return {
      complete: false,
      doseNumber: 2,
      earliest: maxDate(addDays(first.date, 56), age16),
      routine: age16,
      notes: ['MenACWY booster at 16 years, ≥8 weeks after the previous dose.'],
      antigen: 'MenACWY',
    };
  }
  return { complete: true };
}

export function fluCutoff(guideline) {
  return guideline === 'cdc' ? '2024-07-01' : '2026-07-01';
}

export function nextFlu(doses, dob, asOf, guideline) {
  if (asOf < addMonths(dob, 6)) {
    return { complete: false, doseNumber: 1, earliest: addMonths(dob, 6), routine: addMonths(dob, 6), notes: ['Influenza minimum age is 6 months (IIV3).'], antigen: 'Flu' };
  }
  const cutoff = fluCutoff(guideline);
  const beforeCutoff = doses.filter((d) => d.date < cutoff).length;
  const seasonStart = fluSeasonStart(asOf);
  const seasonDoses = doses.filter((d) => d.date >= seasonStart);
  const needsTwo = asOf < addYears(dob, 9) && beforeCutoff < 2;
  if (!seasonDoses.length) {
    return {
      complete: false,
      doseNumber: 1,
      earliest: maxDate(addMonths(dob, 6), seasonStart),
      routine: asOf,
      notes: [
        needsTwo
          ? `Ages 6 months–8 years need 2 influenza doses ≥4 weeks apart if fewer than 2 lifetime doses before ${guideline === 'cdc' ? 'July 1, 2024' : 'July 1, 2026'} (or history unknown).`
          : 'Annual influenza: 1 dose this season.',
        guideline === 'aap' ? 'AAP: recombinant influenza (RIV3) minimum age is 9 years.' : 'CDC posted 2025: recombinant influenza (RIV3) minimum age is 18 years.',
      ],
      antigen: 'Flu',
      needsTwo,
    };
  }
  if (needsTwo && seasonDoses.length === 1) {
    return {
      complete: false,
      doseNumber: 2,
      earliest: addDays(seasonDoses[0].date, 28),
      routine: addDays(seasonDoses[0].date, 28),
      notes: ['Give influenza dose 2 even if the child turns 9 years between doses. Minimum interval 4 weeks.'],
      antigen: 'Flu',
    };
  }
  return { complete: true, seasonal: true };
}

export function fluSeasonStart(asOf) {
  const year = Number(asOf.slice(0, 4));
  const month = Number(asOf.slice(5, 7));
  return month >= 7 ? `${year}-07-01` : `${year - 1}-07-01`;
}

export function nextCOVID(doses, dob, asOf, guideline) {
  if (asOf < addMonths(dob, 6)) {
    return { complete: false, doseNumber: 1, earliest: addMonths(dob, 6), routine: addMonths(dob, 6), notes: ['COVID-19 minimum age is 6 months (Moderna).'], antigen: 'COVID' };
  }
  const young = asOf < addYears(dob, 2);
  if (guideline === 'aap') {
    if (young) {
      if (doses.length >= 2) return { complete: true };
      if (!doses.length) {
        return {
          complete: false,
          doseNumber: 1,
          earliest: addMonths(dob, 6),
          routine: asOf,
          notes: ['AAP 2026: COVID-19 is routine for ages 6–23 months. Unvaccinated: 2 doses Moderna Spikevax 0 and 4–8 weeks. Product-specific details: AAP COVID-19 dosing guide.'],
          antigen: 'COVID',
        };
      }
      return {
        complete: false,
        doseNumber: 2,
        earliest: addDays(doses[0].date, 28),
        routine: addDays(doses[0].date, 28),
        notes: ['AAP: second COVID-19 dose 4–8 weeks after dose 1 for unvaccinated ages 6–23 months.'],
        antigen: 'COVID',
      };
    }
    if (doses.length >= 1) return { complete: true };
    return {
      complete: false,
      doseNumber: 1,
      earliest: addYears(dob, 2),
      routine: asOf,
      notes: ['AAP 2026: ages 2–18 years in risk groups are routinely recommended; others whose parent desires protection should be offered a single dose. This plan uses the optional COVID-19 toggle as that request. Verify products in the AAP COVID-19 dosing guide.'],
      antigen: 'COVID',
    };
  }
  if (doses.length >= 1 && !young) return { complete: true };
  if (young) {
    if (doses.length >= 2) return { complete: true };
    if (!doses.length) {
      return {
        complete: false,
        doseNumber: 1,
        earliest: addMonths(dob, 6),
        routine: asOf,
        notes: ['CDC posted 2025: COVID-19 is shared clinical decision-making for ages 6 months–17 years. Ages 6 months–4 years use the same manufacturer for all doses. 2024–25 formulations.'],
        antigen: 'COVID',
      };
    }
    return {
      complete: false,
      doseNumber: 2,
      earliest: addDays(doses[0].date, 28),
      routine: addDays(doses[0].date, 28),
      notes: ['CDC posted 2025: complete the COVID-19 series with the same manufacturer for ages 6 months–4 years. Verify current CDC product notes.'],
      antigen: 'COVID',
    };
  }
  return {
    complete: false,
    doseNumber: 1,
    earliest: addMonths(dob, 6),
    routine: asOf,
    notes: ['CDC posted 2025: COVID-19 shared clinical decision-making. Parent desire is handled within that shared decision.'],
    antigen: 'COVID',
  };
}

export function nextRSV(doses, dob, asOf, guideline) {
  if (doses.length) return { complete: true };
  if (asOf >= addMonths(dob, 8)) {
    return {
      complete: true,
      notes: ['RSV infant antibody is for infants <8 months entering their first season. A 2nd-season dose at 8–19 months is only for high-risk children and is not auto-scheduled.'],
    };
  }
  const product = guideline === 'aap' ? 'nirsevimab or clesrovimab' : 'nirsevimab (Beyfortus)';
  return {
    complete: false,
    doseNumber: 1,
    earliest: dob,
    routine: asOf,
    notes: [
      `First-season RSV antibody (${product}) for infants <8 months if the mother was not vaccinated, status is unknown, or the infant was born <14 days after maternal vaccination.`,
      'Season is October–March in most of the continental US; Florida timing may differ — follow local guidance.',
    ],
    antigen: 'RSV',
  };
}

export function inRsvSeason(iso) {
  const month = Number(iso.slice(5, 7));
  return month >= 10 || month <= 3;
}

export { yearsMonths, beforeBirthday, intervalDate, lastDose, rvProducts };
