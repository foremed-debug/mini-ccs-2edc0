import { expect, it } from 'vitest';
import { buildFoundation, COMPUTE } from './compute';

it('classifies EM samples against the grade limits', () => {
  expect(COMPUTE['em-viable']({ grade: 'A', state: 'Operational', cfu: '1' }).status).toBe('OK');
  expect(COMPUTE['em-viable']({ grade: 'B', state: 'At-rest', cfu: '12' }).status).toBe('ALERT');
  expect(COMPUTE['em-viable']({ grade: 'B', state: 'At-rest', cfu: '16' })).toMatchObject({ status: 'ACTION', action: true, cfu: 16 });
  expect(COMPUTE['em-nvp']({ grade: 'D', state: 'Operational', count_0_5: 9e9, count_5_0: 9e9 })).toMatchObject({ status_0_5: 'OK', status_5_0: 'OK' });
  expect(COMPUTE['em-nvp']({ grade: 'A', state: 'At-rest', count_0_5: 5000, count_5_0: 21 })).toMatchObject({ status_0_5: 'ACTION', status_5_0: 'ALERT' });
  expect(COMPUTE['em-personnel']({ grade: 'A', cfu: 0, mediaFillFail: true }).status).toBe('ACTION');
  expect(COMPUTE['em-surface']({ grade: 'C', cfu: 60, date: '2026-12-01T10:00' })).toMatchObject({ status: 'ALERT', date: '2026-12-01' });
  expect(() => COMPUTE['em-surface']({ grade: 'Z', cfu: 1 })).toThrow(/Grade/);
});

it('scores training and risks', () => {
  expect(COMPUTE['training-records']({ assessmentScore: '90', behaviorScore: '80' })).toMatchObject({ tei: 86, status: 'Qualified' });
  expect(COMPUTE['qrm-risks']({ severity: 5, occurrence: 5, detectability: 9 })).toMatchObject({ detectability: 5, rpn: 125, riskLevel: 'HIGH' });
});

it('builds the Foundation page from measurements, latest value wins', () => {
  const f = buildFoundation([], [{ riskLevel: 'HIGH' }, { riskLevel: 'LOW' }], [
    { metric: 'rft', date: '2026-12-02', value: 99 },
    { metric: 'rft', date: '2026-11-01', value: 90 },
    { metric: 'microbiology', date: '2026-12-01', value: 80 },
  ], [], kpis => kpis.length);
  expect(f.personnelData.kpis).toHaveLength(1);
  expect(f.personnelData.kpis[0]).toMatchObject({ current: 99, status: 'GREEN', trend: [{ value: 90 }, { value: 99 }] });
  expect(f.qrmData.compositeScore).toBe(50);
  expect(f.scientificData).toMatchObject({ compositeScore: 80, domains: [{ name: 'Microbiology', score: 80 }] });
});
