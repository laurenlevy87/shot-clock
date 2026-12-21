# Shot Clock

Shot Clock is a bright, mobile- and desktop-friendly pediatric vaccine schedule web app for families and clinicians who want a brand-new, visit-by-visit immunization plan when vaccines will be delayed or split up.

It supports:

- **AAP 2026 (Red Book)**, updated September 2, 2026 — the default guideline
- **CDC (Currently Posted 2025 Schedule, July 2, 2025 addendum)** — used because a federal court stayed the January 2026 CDC schedule on March 16, 2026 (*AAP v. Kennedy*; appeal argued October 6, 2026, pending as of December 2026)

The app is a static HTML/CSS/JavaScript PWA. Every calculation runs in the browser. Dates of birth, ages, and prior doses are kept in memory only and are wiped by **New Patient / Reset**.

## Disclaimer

> Educational planning tool for parents and clinicians. Verify every dose against official AAP and CDC schedules and with the child’s pediatrician before administering. All calculations run locally in the browser with zero data stored or transmitted.

Shot Clock is not a medical order and is not a substitute for the official schedules or clinical judgment.

## Development

Requires Node 22 or newer (CI uses Node 24). There are no npm dependencies.

```bash
node tools/build.mjs          # builds dist/ from src/
node --test tests/*.test.mjs  # clinical-rule unit tests
node tools/sanity.mjs         # checks dist/ files and scans for secrets/PHI/emails
npm start                     # serves dist/ at http://127.0.0.1:4173/
```

The app uses relative URLs and hash routes, so one build works at a domain root and under a GitHub Pages project path such as `/shot-clock/`.

## Continuous integration

`.github/workflows/ci-and-pages.yml` builds the app, runs the Node test suite, and runs the sanity sweep on every push and pull request. After tests pass on `main`, it publishes `dist/` to GitHub Pages.

## Copyright

© 2026 Lauren Levy · Shot Clock™. All rights reserved.
