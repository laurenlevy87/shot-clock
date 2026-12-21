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
  const dark = theme === 'dark' || (!theme && matchMedia('(prefers-color-scheme: dark)').matches);
  const toggle = $('theme-toggle');
  if (toggle) toggle.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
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

function setPill(id, value) {
  $(id).value = value;
  const group = document.querySelector(`[data-pills="${id}"]`);
  if (!group) return;
  for (const btn of group.querySelectorAll('button')) {
    btn.classList.toggle('is-on', btn.dataset.value === String(value));
  }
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
  return {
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
}

function patientDob(input) {
  if (input.mode === 'age') return impliedDobFromAge(input.today, { years: input.ageYears, months: input.ageMonths, days: input.ageDays });
  return input.dob;
}

function updateBadges() {
  const priorCount = state.prior.length;
  $('badge-prior').textContent = `${priorCount} prior dose${priorCount === 1 ? '' : 's'}`;
  const prefs = vaccinePrefsFromDom();
  const delayed = Object.values(prefs).filter((p) => p.status !== 'include').length + ($('delay-start').checked ? 1 : 0);
  $('badge-delay').textContent = delayed ? `${delayed} custom` : 'All included';
  const extras = [];
  if ($('use-combos').checked) extras.push('Combos on');
  if ($('include-flu').checked || $('include-covid').checked || $('include-rsv').checked) extras.push('Seasonal on');
  if ($('florida').checked) extras.push('FL checkpoints');
  $('badge-options').textContent = extras.length ? extras.join(' · ') : 'Combos off';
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
  updateBadges();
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

function productPill(product) {
  const kind = product.oral ? 'oral' : product.antigens.length > 1 ? 'combo' : 'shot';
  const subtitle = product.antigens.length > 1 ? product.antigens.join(' · ') : product.oral ? 'Oral dose' : 'Injection';
  return `<span class="vax ${kind}">${product.label}<small>${subtitle}</small></span>`;
}

function reasonBadges(visit) {
  const badges = [];
  if (visit.notes.some((n) => /28-day live/i.test(n))) badges.push('28-day live spacing');
  if (visit.notes.some((n) => /aged out|14 weeks 6 days|8 months 0 days/i.test(n))) badges.push('Age window');
  return badges.map((b) => `<span class="reason">${b}</span>`).join('');
}

function showJump(count) {
  $('jump-count').textContent = String(count);
  $('jump-schedule').classList.remove('hidden');
}

function hideJump() {
  $('jump-schedule').classList.add('hidden');
}

function jumpToSchedule() {
  const target = $('plan-output').classList.contains('hidden') ? $('empty-state') : $('plan-output');
  target.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderPlan(plan) {
  if (plan.error) {
    hideJump();
    $('empty-state').classList.remove('hidden');
    $('plan-output').classList.add('hidden');
    $('empty-state').innerHTML = `<h2>Visit-by-visit schedule</h2><p>${plan.error}</p>`;
    return;
  }
  $('empty-state').classList.add('hidden');
  $('plan-output').classList.remove('hidden');
  const warnings = [...plan.warnings, ...plan.agedOut.map((a) => a.reason)];
  const invalid = plan.validation.doses.filter((d) => !d.valid);
  showJump(plan.summary.visits);
  $('plan-output').innerHTML = `
    <div class="panel plan-card">
      <h2>Visit-by-visit schedule</h2>
      <p class="plan-kicker">${plan.guideline === 'cdc' ? 'CDC (Currently Posted 2025 Schedule)' : 'AAP 2026 (Red Book)'} · ${plan.mode === 'age' ? 'Ages only' : 'Calendar dates from the entered date of birth'}</p>
      <div class="summary">
        <div class="stat"><strong class="num">${plan.summary.visits}</strong><span>Total visits</span></div>
        <div class="stat"><strong class="num">${plan.summary.maxInjections}</strong><span>Max shots / visit</span></div>
        <div class="stat"><strong class="num">${plan.summary.completionAge}</strong><span>Finishes at age</span></div>
        <div class="stat"><strong class="num">${plan.summary.agedOut + plan.summary.deferred}</strong><span>Deferred / aged out</span></div>
      </div>
      <div class="toolbar">
        <button type="button" class="primary" id="print-btn">Print handout</button>
        <button type="button" class="ghost" id="copy-btn">Copy Plan</button>
      </div>
      ${warnings.length ? `<div class="warn-box">${[...new Set(warnings)].map((w) => `<p>${w}</p>`).join('')}</div>` : ''}
      ${invalid.length ? `<div class="bad-box"><strong>Prior doses that will be repeated</strong>${invalid.map((d) => `<p>${d.product} (${d.date}): ${d.reasons.join(' ')}</p>`).join('')}</div>` : ''}
      <div class="timeline">
        ${plan.visits.map((visit) => `
          <article class="visit">
            <div class="visit-meta">
              <span>Visit ${visit.index}</span>
              <span>${visit.injections} shot${visit.injections === 1 ? '' : 's'}${visit.oral ? ` · ${visit.oral} oral` : ''}</span>
            </div>
            <h3>${plan.mode === 'age' ? visit.ageLabel : `${visit.dateLabel}`}</h3>
            <div class="visit-meta"><span>${visit.ageLabel}</span></div>
            <div class="badges">${visit.products.map(productPill).join('')}</div>
            <div class="badges">
              ${reasonBadges(visit)}
              ${visit.tags.map((t) => `<span class="tag">${t.label}</span>`).join('')}
            </div>
            ${visitNotes(visit).length ? `<ul>${visitNotes(visit).map((n) => `<li>${n}</li>`).join('')}</ul>` : ''}
          </article>
        `).join('')}
      </div>
      <aside class="disclaimer-banner print-disclaimer">Educational planning tool for parents and clinicians. Verify every dose against official AAP/CDC schedules and with the child’s pediatrician before administering. All calculations run locally in the browser with zero data stored or transmitted.</aside>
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
  if (matchMedia('(max-width: 959px)').matches) {
    $('plan-output').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function resetAll() {
  $('intake').reset();
  state.prior = [];
  state.plan = null;
  $('dob').value = '';
  setPill('max-inj', 'standard');
  setPill('spacing', '4');
  renderPrior();
  syncMode();
  updateBadges();
  $('empty-state').classList.remove('hidden');
  $('empty-state').innerHTML = '<div class="empty-mark" aria-hidden="true"><svg viewBox="0 0 64 64" width="36" height="36"><circle cx="30" cy="34" r="16" fill="none" stroke="#5b4bdb" stroke-width="3.5"/><path d="M30 24v11l8 4.5" fill="none" stroke="#5b4bdb" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><rect x="44" y="12" width="8" height="15" rx="2.5" fill="#e0a100"/><rect x="46.2" y="9.5" width="3.6" height="3.6" rx="1" fill="#e0a100"/></svg></div><h2>Visit-by-visit schedule</h2><p>Enter a date of birth or current age, then build a plan. Each patient starts from a blank slate.</p>';
  $('plan-output').classList.add('hidden');
  $('plan-output').innerHTML = '';
  $('prior-flags').innerHTML = '';
  hideJump();
}

function renderDifferences() {
  $('stay-note').textContent = 'CDC here means the schedule CDC currently posts (2025). A March 16, 2026 court stay paused the January 2026 CDC schedule.';
  $('diff-intro').textContent = COURT_STAY_NOTE;
  $('diff-cards').innerHTML = DIFFERENCES.map((row) => `
    <article class="diff-card">
      <h3>${row.id}. ${row.topic}</h3>
      <div class="diff-pair">
        <div><span class="src-badge cdc">CDC 2025</span><p>${row.cdc}</p></div>
        <div><span class="src-badge aap">AAP 2026</span><p>${row.aap}</p></div>
      </div>
    </article>
  `).join('');
  $('diff-body').innerHTML = DIFFERENCES.map((row) => `
    <tr>
      <td class="num">${row.id}</td>
      <td>${row.topic}</td>
      <td>${row.cdc}</td>
      <td>${row.aap}</td>
    </tr>
  `).join('');
  $('diff-sources').innerHTML = `
    <a href="${GUIDELINE_SOURCES.aap.url}">AAP 2026 schedule</a>
    <a href="${GUIDELINE_SOURCES.aap.policyUrl}">AAP 2026 policy</a>
    <a href="${GUIDELINE_SOURCES.cdc.url}">CDC posted 2025 schedule</a>
    <a href="${GUIDELINE_SOURCES.cdc.catchUpUrl}">CDC catch-up</a>
    <a href="${GUIDELINE_SOURCES.cdc.notesUrl}">CDC notes</a>
    <a href="${GUIDELINE_SOURCES.stay.crs}">CRS stay note</a>
    <a href="${GUIDELINE_SOURCES.timing}">CDC timing and spacing</a>
    <a href="${GUIDELINE_SOURCES.florida}">Florida immunization</a>
  `;
}

let legalReturnFocus = null;

function legalOpen() {
  return !$('legal-modal').hidden;
}

function openLegal() {
  legalReturnFocus = document.activeElement;
  $('legal-modal').hidden = false;
  $('legal-modal').classList.remove('hidden');
  document.body.classList.add('modal-open');
  $('legal-close').focus();
}

function closeLegal() {
  if (!legalOpen()) return;
  $('legal-modal').hidden = true;
  $('legal-modal').classList.add('hidden');
  document.body.classList.remove('modal-open');
  if (legalReturnFocus && typeof legalReturnFocus.focus === 'function') legalReturnFocus.focus();
  legalReturnFocus = null;
}

function bindLegal() {
  for (const btn of document.querySelectorAll('[data-legal-open]')) {
    btn.addEventListener('click', openLegal);
  }
  $('jump-schedule').addEventListener('click', jumpToSchedule);
  $('legal-close').addEventListener('click', closeLegal);
  $('legal-modal').addEventListener('click', (event) => {
    if (event.target === $('legal-modal')) closeLegal();
  });
  document.addEventListener('keydown', (event) => {
    if (!legalOpen()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeLegal();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...$('legal-modal').querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => !el.hasAttribute('disabled'));
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
}

function bind() {
  $('theme-toggle').addEventListener('click', toggleTheme);
  $('reset-btn').addEventListener('click', resetAll);
  bindLegal();
  $('intake').addEventListener('submit', buildPlan);
  $('intake').addEventListener('change', (event) => {
    if (event.target.name === 'mode') {
      syncMode();
      renderPrior();
    } else if (!event.target.closest('#prior-list')) {
      refreshPriorFlags();
    }
    updateBadges();
  });
  $('intake').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-pills] button');
    if (!btn) return;
    setPill(btn.parentElement.dataset.pills, btn.dataset.value);
    updateBadges();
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
applyTheme(currentTheme());
renderPrefs();
renderPrior();
renderDifferences();
syncMode();
updateBadges();
bind();
route();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
