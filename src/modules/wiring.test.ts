import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { MODULES, MODULES_BY_TITLE } from './registry';

const BUILT = ['Environmental Monitoring', 'HVAC Telemetry', 'Foundation Elements', 'Validation of Controls', 'Facility / Utility / Equipment Qualification', 'CCS Audit & eCTD'];
const src = readFileSync(new URL('../CCSeCTDDashboard.tsx', import.meta.url), 'utf8');

it('every tile on the main page opens a dashboard that exists', () => {
  const targets = [...src.matchAll(/(?:navigateToDashboard|onNavigate)\('([^']+)'\)|target: '([^']+)'/g)].map(m => m[1] ?? m[2]);
  expect(targets.length).toBeGreaterThan(10);
  for (const t of targets) expect(BUILT.includes(t) || t in MODULES_BY_TITLE, t).toBe(true);
});

it('every module has requirements, a date field and at least one metric', () => {
  for (const m of MODULES) {
    expect(m.requirements.length, m.id).toBeGreaterThan(0);
    expect(m.fields[0].key, m.id).toBe('date');
    for (const x of m.metrics) expect(m.fields.some(f => f.key === x.key), `${m.id}.${x.key}`).toBe(true);
  }
});
