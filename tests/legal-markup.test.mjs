import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');

describe('launch copyright and legal markup', () => {
  it('marks the home branding title with a trademark', () => {
    assert.match(html, /<h1>Shot Clock<sup class="tm">™<\/sup><\/h1>/);
  });

  it('includes the 2026 copyright footer and About & Legal control', () => {
    assert.match(html, /© 2026 Lauren Levy · Shot Clock™\. All rights reserved\./);
    assert.doesNotMatch(html, /© Lauren Levy, MD/);
    assert.doesNotMatch(readFileSync(new URL('../README.md', import.meta.url), 'utf8'), /© Lauren Levy, MD/);
    assert.match(html, /id="legal-open"[^>]*>About &amp; Legal</);
  });

  it('includes an accessible About & Legal dialog with the required notices', () => {
    assert.match(html, /id="legal-modal"/);
    assert.match(html, /role="dialog"/);
    assert.match(html, /aria-modal="true"/);
    assert.match(html, /Educational \/ Reference Use Only/);
    assert.match(html, /not medical advice and not a substitute for clinical judgment, state\/local immunization requirements, or primary CDC\/AAP schedules/);
    assert.match(html, /Trademarks &amp; Non-Affiliation/);
    assert.match(html, /Not affiliated with, endorsed by, sponsored by, or reviewed by the CDC, ACIP, or American Academy of Pediatrics \(AAP\)/);
  });
});
