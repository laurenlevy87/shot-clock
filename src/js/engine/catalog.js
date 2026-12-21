// Vaccine catalog and combination products. Every age, interval, and license limit
// is taken from uploads/clinical-and-conventions.md (AAP 2026 / CDC posted 2025).

export const LIVE_INJECTABLE = new Set(['MMR', 'VAR', 'MMRV', 'LAIV']);

export const COMBO_PRODUCTS = {
  Pediarix: {
    id: 'Pediarix',
    label: 'Pediarix (DTaP-HepB-IPV)',
    antigens: ['DTaP', 'HepB', 'IPV'],
    minAge: { weeks: 6 },
    maxAgeExclusive: { years: 7 },
    notes: 'Licensed 6 weeks through 6 years (prior to 7th birthday). 3-dose primary series. Not before 6 weeks. Only for infants of HBsAg-negative mothers.',
  },
  Pentacel: {
    id: 'Pentacel',
    label: 'Pentacel (DTaP-IPV/Hib)',
    antigens: ['DTaP', 'IPV', 'Hib'],
    minAge: { weeks: 6 },
    maxAgeExclusive: { years: 5 },
    notes: 'Licensed 6 weeks through 4 years (prior to 5th birthday). 4-dose series including the Hib booster.',
  },
  Vaxelis: {
    id: 'Vaxelis',
    label: 'Vaxelis (DTaP-IPV-Hib-HepB)',
    antigens: ['DTaP', 'IPV', 'Hib', 'HepB'],
    minAge: { weeks: 6 },
    maxAgeExclusive: { years: 5 },
    hibBooster: false,
    notes: 'Licensed 6 weeks through 4 years (prior to 5th birthday). 3-dose series; not recommended as the Hib booster.',
  },
  Kinrix: {
    id: 'Kinrix',
    label: 'Kinrix (DTaP-IPV)',
    antigens: ['DTaP', 'IPV'],
    minAge: { years: 4 },
    maxAgeExclusive: { years: 7 },
    notes: 'Licensed 4 through 6 years. 5th DTaP + 4th IPV. Prior DTaP with INFANRIX and/or PEDIARIX for the first 3 doses and INFANRIX for the 4th.',
  },
  Quadracel: {
    id: 'Quadracel',
    label: 'Quadracel (DTaP-IPV)',
    antigens: ['DTaP', 'IPV'],
    minAge: { years: 4 },
    maxAgeExclusive: { years: 7 },
    notes: 'Licensed 4 through 6 years. 5th DTaP + 4th or 5th IPV. Prior DTaP with Pentacel, DAPTACEL and/or Vaxelis.',
  },
  ProQuad: {
    id: 'ProQuad',
    label: 'ProQuad (MMRV)',
    antigens: ['MMR', 'VAR'],
    minAge: { months: 12 },
    maxAgeExclusive: { years: 13 },
    live: true,
    notes: 'Licensed 12 months through 12 years. MMRV-to-MMRV interval ≥3 months.',
  },
};

export const COMBO_COMPONENTS = Object.fromEntries(
  Object.values(COMBO_PRODUCTS).map((p) => [p.id, p.antigens]),
);

export const PRIOR_PRODUCTS = {
  HepB: ['HepB', 'Pediarix', 'Vaxelis'],
  RV: ['Rotarix', 'RotaTeq', 'Unknown'],
  DTaP: ['DTaP', 'Pediarix', 'Pentacel', 'Vaxelis', 'Kinrix', 'Quadracel'],
  Hib: ['ActHIB', 'Hiberix', 'PedvaxHIB', 'Pentacel', 'Vaxelis', 'Unknown'],
  PCV: ['PCV15', 'PCV20', 'Unknown'],
  IPV: ['IPV', 'Pediarix', 'Pentacel', 'Vaxelis', 'Kinrix', 'Quadracel'],
  MMR: ['MMR', 'ProQuad'],
  VAR: ['VAR', 'ProQuad'],
  HepA: ['HepA'],
  HPV: ['HPV'],
  MenACWY: ['MenACWY'],
  Tdap: ['Tdap', 'Td'],
  Flu: ['IIV', 'LAIV', 'Unknown'],
  COVID: ['COVID-19'],
  RSV: ['Nirsevimab', 'Clesrovimab'],
};

export const ANTIGEN_META = {
  HepB: { name: 'Hepatitis B', short: 'HepB', oral: false, live: false, injection: true },
  RV: { name: 'Rotavirus', short: 'RV', oral: true, live: true, injection: false },
  DTaP: { name: 'DTaP', short: 'DTaP', oral: false, live: false, injection: true },
  Hib: { name: 'Hib', short: 'Hib', oral: false, live: false, injection: true },
  PCV: { name: 'PCV15/PCV20', short: 'PCV', oral: false, live: false, injection: true },
  IPV: { name: 'Polio (IPV)', short: 'IPV', oral: false, live: false, injection: true },
  MMR: { name: 'MMR', short: 'MMR', oral: false, live: true, injection: true },
  VAR: { name: 'Varicella', short: 'VAR', oral: false, live: true, injection: true },
  HepA: { name: 'Hepatitis A', short: 'HepA', oral: false, live: false, injection: true },
  HPV: { name: 'HPV', short: 'HPV', oral: false, live: false, injection: true },
  MenACWY: { name: 'MenACWY', short: 'MenACWY', oral: false, live: false, injection: true },
  Tdap: { name: 'Tdap', short: 'Tdap', oral: false, live: false, injection: true },
  Flu: { name: 'Influenza', short: 'Flu', oral: false, live: false, injection: true },
  COVID: { name: 'COVID-19', short: 'COVID-19', oral: false, live: false, injection: true },
  RSV: { name: 'RSV antibody', short: 'RSV', oral: false, live: false, injection: true },
};

export const CORE_ANTIGENS = ['HepB', 'RV', 'DTaP', 'Hib', 'PCV', 'IPV', 'MMR', 'VAR', 'HepA', 'HPV', 'MenACWY', 'Tdap'];
export const OPTIONAL_ANTIGENS = ['Flu', 'COVID', 'RSV'];

export const VACCINE_CONTROLS = [
  { id: 'HepB', label: 'Hepatitis B' },
  { id: 'RV', label: 'Rotavirus' },
  { id: 'DTaP', label: 'DTaP / Tdap' },
  { id: 'Hib', label: 'Hib' },
  { id: 'PCV', label: 'PCV15 / PCV20' },
  { id: 'IPV', label: 'Polio (IPV)' },
  { id: 'MMR', label: 'MMR' },
  { id: 'VAR', label: 'Varicella' },
  { id: 'HepA', label: 'Hepatitis A' },
  { id: 'HPV', label: 'HPV' },
  { id: 'MenACWY', label: 'MenACWY' },
];

export const PACK_PRIORITY = ['RV', 'HepB', 'DTaP', 'Tdap', 'Hib', 'PCV', 'IPV', 'MMR', 'VAR', 'HepA', 'HPV', 'MenACWY', 'Flu', 'COVID', 'RSV'];

const PRODUCT_ANTIGENS = {
  Rotarix: ['RV'],
  RotaTeq: ['RV'],
  Unknown: null,
  ActHIB: ['Hib'],
  Hiberix: ['Hib'],
  PedvaxHIB: ['Hib'],
  'PRP-T': ['Hib'],
  PCV15: ['PCV'],
  PCV20: ['PCV'],
  IIV: ['Flu'],
  LAIV: ['Flu'],
  'COVID-19': ['COVID'],
  Nirsevimab: ['RSV'],
  Clesrovimab: ['RSV'],
  Td: ['Tdap'],
  Tdap: ['Tdap'],
  MMRV: ['MMR', 'VAR'],
};

export function expandProduct(product, fallbackVaccine) {
  if (COMBO_COMPONENTS[product]) return [...COMBO_COMPONENTS[product]];
  if (PRODUCT_ANTIGENS[product]) return [...PRODUCT_ANTIGENS[product]];
  if (product === 'Unknown' && fallbackVaccine && ANTIGEN_META[fallbackVaccine]) return [fallbackVaccine];
  if (ANTIGEN_META[product]) return [product];
  if (fallbackVaccine && ANTIGEN_META[fallbackVaccine]) return [fallbackVaccine];
  return [];
}

export function isPedvax(product) {
  return product === 'PedvaxHIB';
}

export function isPrpTOrUnknown(product) {
  return !product || product === 'Unknown' || product === 'ActHIB' || product === 'Hiberix' || product === 'Pentacel' || product === 'Vaxelis' || product === 'PRP-T';
}

export function rvSeriesLength(products) {
  if (!products.length) return 3;
  if (products.every((p) => p === 'Rotarix')) return 2;
  return 3;
}
