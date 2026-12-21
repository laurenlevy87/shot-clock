import { PRIOR_PRODUCTS, VACCINE_CONTROLS } from './engine/catalog.js';
import { impliedDobFromAge, todayISO } from './engine/dates.js';
import { generateSchedule, planToPlainText } from './engine/scheduler.js';
import { validatePriorDoses } from './engine/validate.js';
import { COURT_STAY_NOTE, DIFFERENCES, GUIDELINE_SOURCES } from './data/differences.js';

const state = {
  prior: [],
  plan: null,
};

const $ = (id) => document.getElementById(id);

function currentTheme() {
  return document.documentElement.getAttribute('data-theme');
}

function applyTheme(theme) {
  if (theme === 'dark' || theme === 'light') document.documentElement.setAttribute('data-theme', theme);
  else document.documentElement.removeAttribute('data-theme');
}

function initTheme() {
  try {
    const saved = localStorage.getItem('shotclock.theme');
    if (saved === 'dark' || saved === 'light') applyTheme(saved);
  } catch {
    /* theme only; never patient data */
  }
}

function toggleTheme() {
  const next = currentTheme() === 'dark' || (!currentTheme() && matchMedia('(prefers-color-scheme: dark)').matches) ? 'light' : 'dark';
  applyTheme(next);
  try { localStorage.setItem('shotclock.theme', next); } catch { /* ignore */ }
}

function route() {
  const hash = location.hash.replace('#', '') || '/plan';
  const name = hash.startsWith('/differences') ? 'differences' : hash.startsWith('/about') ? 'about' : 'plan';
  for (const view of ['plan', 'differences', 'about']) {
    $(`view-${view}`).classList.toggle('hidden', view !== name);
  }
  for (const link of document.querySelectorAll('.tabs a')) {
    link.setAttribute('aria-current', link.dataset.route === name ? 'page' : 'false');
  }
}

function mode() {
  return document.querySelector('input[name="mode"]:checked').value;
}

function guideline() {
  return document.querySelector('input[name="guideline"]:checked').value;
}

function syncMode() {
  const age = mode() === 'age';
  $('dob-fields').classList.toggle('hidden', age);
  $('age-fields').classList.toggle('hidden', !age);
}

function vaccinePrefsFromDom() {
  const vaccines = {};
  for (const item of VACCINE_CONTROLS) {
    const status = $(`pref-${item.id}`).value;
    const until = {
      years: Number($(`pref-${item.id}-y`).value) || 0,
      months: Number($(`pref-${item.id}-m`).value) || 0,
    };
    vaccines[item.id] = status === 'delay' ? { status, until } : { status };
  }
  return vaccines;
}

function readInput() {
  const today = todayISO();
  const input = {
    mode: mode(),
    today,
    dob: $('dob').value || null,
    ageYears: Number($('age-years').value) || 0,
    ageMonths: Number($('age-months').value) || 0,
    ageDays: Number($('age-days').value) || 0,
    priorDoses: state.prior.map((row) => ({
      id: row.id,
      vaccine: row.vaccine,
      product: row.product,
      date: mode() === 'dob' ? row.date : null,
      age: mode() === 'age' ? { years: row.ageYears, months: row.ageMonths, days: row.ageDays } : null,
    })),
    options: {
      guideline: guideline(),
      maxInjections: $('max-inj').value === 'standard' ? 'standard' : Number($('max-inj').value),
      spacingWeeks: Number($('spacing').value),
      dontStartUntil: $('delay-start').checked
        ? { years: Number($('delay-years').value) || 0, months: Number($('delay-months').value) || 0 }
        : null,
      vaccines: vaccinePrefsFromDom(),
      useCombos: $('use-combos').checked,
      mmrvParentPreference: $('mmrv-pref').checked,
      includeFlu: $('include-flu').checked,
      includeCovid: $('include-covid').checked,
      includeRsv: $('include-rsv').checked,
      floridaCheckpoints: $('florida').checked,
    },
  };
  return input;
}

function patientDob(input) {
  if (input.mode === 'age') return impliedDobFromAge(input.today, { years: input.ageYears, months: input.ageMonths, days: input.ageDays });
  return input.dob;
}

function renderPrefs() {
  $('vaccine-prefs').innerHTML = VACCINE_CONTROLS.map((item) => `
    <div class="pref-row">
      <strong>${item.label}</strong>
      <select id="pref-${item.id}" aria-label="${item.label} status">
        <option value="include">Include</option>
        <option value="delay">Delay until age…</option>
        <option value="skip">Skip / Defer</option>
      </select>
      <div class="grid-2">
        <input id="pref-${item.id}-y" type="number" min="0" max="18" value="0" aria-label="${item.label} delay years">
        <input id="pref-${item.id}-m" type="number" min="0" max="11" value="0" aria-label="${item.label} delay months">
      </div>
    </div>
  `).join('');
}

function productOptions(vaccine) {
  const list = PRIOR_PRODUCTS[vaccine] || [vaccine];
  return list.map((p) => `<option value="${p}">${p}</option>`).join('');
}

function renderPrior() {
  $('prior-list').innerHTML = state.prior.map((row, index) => `
    <div class="prior-card" data-index="${index}">
      <div class="grid-2">
        <label>Vaccine
          <select data-field="vaccine">${['HepB','RV','DTaP','Hib','PCV','IPV','MMR','VAR','HepA','HPV','MenACWY','Tdap','Flu','COVID','RSV','Pediarix','Pentacel','Vaxelis','Kinrix','Quadracel','ProQuad'].map((v) => `<option ${row.vaccine === v ? 'selected' : ''}>${v}</option>`).join('')}</select>
        </label>
        <label>Product
          <select data-field="product">${productOptions(row.vaccine)}</select>
        </label>
      </div>
      ${mode() === 'dob'
        ? `<label>Date given <input data-field="date" type="date" value="${row.date || ''}"></label>`
        : `<div class="grid-3">
            <label>Years <input data-field="ageYears" type="number" min="0" max="18" value="${row.ageYears || 0}"></label>
            <label>Months <input data-field="ageMonths" type="number" min="0" max="11" value="${row.ageMonths || 0}"></label>
            <label>Days <input data-field="ageDays" type="number" min="0" max="30" value="${row.ageDays || 0}"></label>
          </div>`}
      <button type="button" class="ghost" data-remove="${index}">Remove</button>
    </div>
  `).join('');
  for (const card of $('prior-list').querySelectorAll('.prior-card')) {
    const index = Number(card.dataset.index);
    const product = card.querySelector('[data-field="product"]');
    if (product) product.value = state.prior[index].product;
  }
  refreshPriorFlags();
}

function refreshPriorFlags() {
  const input = readInput();
  const dob = patientDob(input);
  if (!dob || !state.prior.length) {
    $('prior-flags').innerHTML = '';
    return;
  }
  const result = validatePriorDoses(input.priorDoses, { dob, today: input.today, guideline: guideline() });
  $('prior-flags').innerHTML = result.doses.map((dose) => {
    if (dose.valid) return `<div class="flag ok">${dose.product} counts toward ${dose.validAntigens.join(', ')}.</div>`;
    return `<div class="flag bad">${dose.product} does not fully count. ${dose.reasons.join(' ')}</div>`;
  }).join('');
}

function visitNotes(visit) {
  return visit.notes
    .filter((note) => !/minimum age is|Routine series is|used under age 7|Monovalent HepB is used before/i.test(note))
    .slice(0, 4);
}

function renderPlan(plan) {
  if (plan.error) {
    $('empty-state').classList.remove('hidden');
    $('plan-output').classList.add('hidden');
    $('empty-state').innerHTML = `<h2>Visit-by-visit plan</h2><p>${plan.error}</p>`;
    return;
  }
  $('empty-state').classList.add('hidden');
  $('plan-output').classList.remove('hidden');
  const warnings = [
    ...plan.warnings,
    ...plan.agedOut.map((a) => a.reason),
  ];
  const invalid = plan.validation.doses.filter((d) => !d.valid);
  $('plan-output').innerHTML = `
    <div class="panel">
      <h2>Brand-new visit plan</h2>
      <p class="hint">${plan.guideline === 'cdc' ? 'CDC (Currently Posted 2025 Schedule)' : 'AAP 2026 (Red Book)'} · ${plan.mode === 'age' ? 'Ages only, no date of birth stored' : 'Calendar dates from the entered date of birth'}</p>
      <div class="summary">
        <div class="stat"><strong>${plan.summary.visits}</strong><span>Total visits</span></div>
        <div class="stat"><strong>${plan.summary.maxInjections}</strong><span>Max injections in any visit</span></div>
        <div class="stat"><strong>${plan.summary.completionAge}</strong><span>Completion age</span></div>
        <div class="stat"><strong>${plan.summary.agedOut + plan.summary.deferred}</strong><span>Aged-out or deferred</span></div>
      </div>
      <div class="toolbar">
        <button type="button" class="primary" id="print-btn" style="width:auto">Print visit handout</button>
        <button type="button" class="ghost" id="copy-btn">Copy Plain-Text Plan</button>
      </div>
      ${warnings.length ? `<div class="warn-box">${[...new Set(warnings)].map((w) => `<p>${w}</p>`).join('')}</div>` : ''}
      ${invalid.length ? `<div class="bad-box"><strong>Prior doses that will be repeated</strong>${invalid.map((d) => `<p>${d.product} (${d.date}): ${d.reasons.join(' ')}</p>`).join('')}</div>` : ''}
      ${plan.visits.map((visit) => `
        <article class="visit">
          <h3>Visit ${visit.index}: ${plan.mode === 'age' ? visit.ageLabel : `${visit.dateLabel} · ${visit.ageLabel}`}</h3>
          <p>${visit.injections} injection${visit.injections === 1 ? '' : 's'}${visit.oral ? ` · ${visit.oral} oral` : ''}</p>
          <div class="badges">${visit.products.map((p) => `<span class="badge">${p.label}</span>`).join('')}</div>
          ${visit.tags.length ? `<div class="badges">${visit.tags.map((t) => `<span class="tag">${t.label}</span>`).join('')}</div>` : ''}
          ${visitNotes(visit).length ? `<ul>${visitNotes(visit).map((n) => `<li>${n}</li>`).join('')}</ul>` : ''}
        </article>
      `).join('')}
      <aside class="disclaimer-banner">Educational planning tool for parents and clinicians. Verify every dose against official AAP/CDC schedules and with the child’s pediatrician before administering. All calculations run locally in the browser with zero data stored or transmitted.</aside>
    </div>
  `;
  $('print-btn').addEventListener('click', () => window.print());
  $('copy-btn').addEventListener('click', async () => {
    const text = planToPlainText(plan);
    try {
      await navigator.clipboard.writeText(text);
      $('copy-btn').textContent = 'Copied';
    } catch {
      $('copy-btn').textContent = 'Copy failed';
    }
  });
}

function buildPlan(event) {
  event?.preventDefault();
  const input = readInput();
  if (input.mode === 'dob' && !input.dob) {
    renderPlan({ error: 'Enter a date of birth, or switch to current-age mode.' });
    return;
  }
  state.plan = generateSchedule(input);
  renderPlan(state.plan);
}

function resetAll() {
  $('intake').reset();
  state.prior = [];
  state.plan = null;
  $('dob').value = '';
  renderPrior();
  syncMode();
  $('empty-state').classList.remove('hidden');
  $('empty-state').innerHTML = '<h2>Visit-by-visit plan</h2><p>Enter a date of birth or current age, then build a plan. The schedule is generated from scratch for this patient only.</p>';
  $('plan-output').classList.add('hidden');
  $('plan-output').innerHTML = '';
  $('prior-flags').innerHTML = '';
}

function renderDifferences() {
  $('stay-note').textContent = COURT_STAY_NOTE;
  $('diff-intro').textContent = COURT_STAY_NOTE;
  $('diff-body').innerHTML = DIFFERENCES.map((row) => `
    <tr>
      <td>${row.id}</td>
      <td>${row.topic}</td>
      <td>${row.cdc}</td>
      <td>${row.aap}</td>
    </tr>
  `).join('');
  $('diff-sources').innerHTML = `
    <li><a href="${GUIDELINE_SOURCES.aap.url}">AAP 2026 immunization schedule</a> (${GUIDELINE_SOURCES.aap.updated})</li>
    <li><a href="${GUIDELINE_SOURCES.aap.policyUrl}">AAP 2026 policy statement</a></li>
    <li><a href="${GUIDELINE_SOURCES.cdc.url}">CDC child and adolescent schedule, currently posted 2025</a></li>
    <li><a href="${GUIDELINE_SOURCES.cdc.catchUpUrl}">CDC catch-up schedule</a></li>
    <li><a href="${GUIDELINE_SOURCES.cdc.notesUrl}">CDC schedule notes</a></li>
    <li><a href="${GUIDELINE_SOURCES.stay.crs}">CRS Insight IN12684 on the March 16, 2026 stay</a></li>
    <li><a href="${GUIDELINE_SOURCES.timing}">CDC timing and spacing of immunobiologics</a></li>
    <li><a href="${GUIDELINE_SOURCES.florida}">Florida immunization information for parents</a></li>
  `;
}

function bind() {
  $('theme-toggle').addEventListener('click', toggleTheme);
  $('reset-btn').addEventListener('click', resetAll);
  $('intake').addEventListener('submit', buildPlan);
  $('intake').addEventListener('change', (event) => {
    if (event.target.name === 'mode') {
      syncMode();
      renderPrior();
    } else if (!event.target.closest('#prior-list')) {
      refreshPriorFlags();
    }
  });
  $('add-prior').addEventListener('click', () => {
    state.prior.push({
      id: `p-${Date.now()}-${state.prior.length}`,
      vaccine: 'HepB',
      product: 'HepB',
      date: '',
      ageYears: 0,
      ageMonths: 0,
      ageDays: 0,
    });
    renderPrior();
  });
  $('prior-list').addEventListener('change', (event) => {
    const card = event.target.closest('.prior-card');
    if (!card) return;
    const row = state.prior[Number(card.dataset.index)];
    const field = event.target.dataset.field;
    if (!field) return;
    row[field] = event.target.type === 'number' ? Number(event.target.value) : event.target.value;
    if (field === 'vaccine') {
      row.product = (PRIOR_PRODUCTS[row.vaccine] || [row.vaccine])[0];
      renderPrior();
      return;
    }
    refreshPriorFlags();
  });
  $('prior-list').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-remove]');
    if (!btn) return;
    state.prior.splice(Number(btn.dataset.remove), 1);
    renderPrior();
  });
  window.addEventListener('hashchange', route);
}

initTheme();
renderPrefs();
renderPrior();
renderDifferences();
syncMode();
bind();
route();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
