export const GUIDELINE_SOURCES = {
  aap: {
    id: 'aap',
    label: 'AAP 2026 (Red Book)',
    short: 'AAP 2026',
    updated: 'Updated September 2, 2026',
    url: 'https://downloads.aap.org/AAP/PDF/AAP-Immunization-Schedule.pdf',
    policyUrl: 'https://publications.aap.org/pediatrics/article/157/3/e2025075754/206175/Recommended-Childhood-and-Adolescent-Immunization',
  },
  cdc: {
    id: 'cdc',
    label: 'CDC (Currently Posted 2025 Schedule)',
    short: 'CDC posted 2025',
    updated: 'Addendum updated July 2, 2025',
    url: 'https://www.cdc.gov/vaccines/hcp/imz-schedules/child-adolescent-age.html',
    catchUpUrl: 'https://www.cdc.gov/vaccines/hcp/imz-schedules/child-adolescent-catch-up.html',
    notesUrl: 'https://www.cdc.gov/vaccines/hcp/imz-schedules/child-adolescent-notes.html',
  },
  stay: {
    crs: 'https://www.congress.gov/crs-product/IN12684',
    stayedSchedule: 'https://web.archive.org/web/20260105223912/https://www.hhs.gov/childhood-immunization-schedule/index.html',
    stayedFactSheet: 'https://web.archive.org/web/20260105195437/https://www.hhs.gov/press-room/fact-sheet-cdc-childhood-immunization-recommendations.html',
  },
  timing: 'https://www.cdc.gov/vaccines/hcp/imz-best-practices/timing-spacing-immunobiologics.html',
  florida: 'https://www.floridahealth.gov/individual-family-health/immunization/parents-children-and-adolescents/',
  covidGuide: 'https://www.aap.org/CovidVaccineGuide',
};

export const COURT_STAY_NOTE =
  'CDC (ACIP) in this app means the child and adolescent schedule CDC currently posts (2025, addendum July 2, 2025). HHS/CDC issued a revised 2026 schedule on January 5, 2026. On March 16, 2026 a federal district court in AAP v. Kennedy stayed that schedule; posted schedules reverted to the versions as of July 2, 2025. HHS appealed; First Circuit oral argument was October 6, 2026, and no decision had been issued as of December 2026. AAP 2026 is the default because the AAP no longer endorses the CDC childhood schedule.';

export const DIFFERENCES = [
  {
    id: 1,
    topic: 'COVID-19, ages 6 months–17/18 years',
    cdc: 'Shared clinical decision-making for ages 6 months–17 years who are not moderately or severely immunocompromised; a parent’s desire for vaccination is handled within that shared decision.',
    aap: 'Routine for everyone 6–23 months. Ages 2–18 years in risk groups (high risk of severe COVID-19, congregate settings, never vaccinated, or household contacts at high risk) are routinely recommended. Ages 2–18 years not in risk groups whose parent or guardian desires protection should be offered a single dose.',
  },
  {
    id: 2,
    topic: 'COVID-19 products',
    cdc: 'Minimum age 6 months (Moderna, Pfizer-BioNTech) and 12 years (Novavax); 2024–25 formulations; ages 6 months–4 years use the same manufacturer for all doses.',
    aap: 'Minimum age 6 months for Moderna Spikevax, 5 years for Pfizer-BioNTech Comirnaty, 12 years for Novavax Nuvaxovid and Moderna mNEXSPIKE; 2026–2027 vaccine. Full product-specific dosing is deferred to the AAP COVID-19 guide.',
  },
  {
    id: 3,
    topic: 'HPV start age',
    cdc: 'Routinely recommended at age 11–12 years (can start at age 9 years).',
    aap: 'Recommends starting the series between the ages of 9 and 12 years.',
  },
  {
    id: 4,
    topic: 'MMRV vs MMR + varicella, first dose at 12–47 months',
    cdc: 'Recommended to administer MMR and varicella vaccines separately. MMRV may be used if parents or caregivers express a preference.',
    aap: 'Expresses no preference between MMR plus monovalent varicella vaccine or MMRV; counsel on rare febrile seizure 1–2 weeks after first MMRV. For the 2nd dose at 4–6 years, MMRV is generally preferred to minimize injections.',
  },
  {
    id: 5,
    topic: 'RSV infant products',
    cdc: 'Nirsevimab (Beyfortus) only.',
    aap: 'Nirsevimab or clesrovimab (Enflonsia) for infants younger than 8 months; the 2nd-season dose is nirsevimab.',
  },
  {
    id: 6,
    topic: 'RSV 2nd season (8–19 months) high-risk criteria',
    cdc: 'Chronic lung disease of prematurity needing medical support in the prior 6 months; severe immunocompromise; cystic fibrosis with weight-for-length <10th percentile or severe lung disease; American Indian/Alaska Native.',
    aap: 'Adds: preterm <32 weeks 0 days regardless of support; chronic lung disease from other significant neonatal conditions; hemodynamically significant congenital heart disease; anatomic pulmonary abnormalities or neuromuscular disorders; Down syndrome or other chromosomal differences.',
  },
  {
    id: 7,
    topic: 'MenACWY-TT (MenQuadfi) minimum age',
    cdc: '2 years.',
    aap: '6 weeks (changed September 1, 2026). High-risk infant schedules list MenQuadfi or Menveo, with the first MenQuadfi dose as early as 6 weeks.',
  },
  {
    id: 8,
    topic: 'MenABCWY products',
    cdc: 'Penbraya only (minimum age 10 years).',
    aap: 'Penbraya and Penmenvy (both minimum age 10 years); not interchangeable.',
  },
  {
    id: 9,
    topic: 'Recombinant influenza (RIV3) minimum age',
    cdc: '18 years.',
    aap: '9 years.',
  },
  {
    id: 10,
    topic: 'Influenza 2-dose history cutoff (6 months–8 years)',
    cdc: 'Fewer than 2 influenza vaccine doses before July 1, 2024.',
    aap: 'Fewer than 2 influenza vaccine doses before July 1, 2026 (season-year update).',
  },
  {
    id: 11,
    topic: 'Maternal RSV vaccine (Abrysvo) season',
    cdc: 'September through January.',
    aap: 'September through March 1 (per ACOG).',
  },
];

export const FLORIDA_CHECKPOINTS = {
  childcare: {
    id: 'childcare',
    label: 'Florida childcare',
    detail: 'Childcare/preschool: DTaP, IPV, MMR, varicella, Hib, PCV15/20, HepB. Documented on Form DH 680.',
  },
  kindergarten: {
    id: 'kindergarten',
    label: 'Florida kindergarten',
    detail: 'K–12: 4–5 DTaP, 4–5 IPV, 2 MMR, 3 HepB, 2 varicella. Documented on Form DH 680.',
  },
  seventh: {
    id: 'seventh',
    label: 'Florida 7th grade',
    detail: 'K–12 also requires 1 Tdap. Documented on Form DH 680.',
  },
};
