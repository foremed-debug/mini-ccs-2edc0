import { describe, expect, it } from 'vitest';
import { classify, completion, overdueKeys, toCSV, worst, type Metric } from './limits';

const cfu: Metric = { key: 'cfu', label: 'CFU', unit: 'CFU', direction: 'max', alert: 5, action: 10 };
const dp: Metric = { key: 'dp', label: 'DP', unit: 'Pa', direction: 'min', alert: 12, action: 10 };

describe('classify', () => {
  it('flags higher-is-worse values at the limit', () => {
    expect(classify(4, cfu)).toBe('OK');
    expect(classify(5, cfu)).toBe('Alert');
    expect(classify(10, cfu)).toBe('Action');
  });
  it('flags lower-is-worse values at the limit', () => {
    expect(classify(15, dp)).toBe('OK');
    expect(classify(12, dp)).toBe('Alert');
    expect(classify(9.5, dp)).toBe('Action');
  });
  it('ignores blank and non-numeric values', () => {
    expect(classify('', cfu)).toBe('OK');
    expect(classify('n/a', cfu)).toBe('OK');
  });
  it('treats an action-only limit of 1 as "no growth"', () => {
    const noGrowth: Metric = { key: 'g', label: 'g', unit: 'CFU', direction: 'max', action: 1 };
    expect(classify(0, noGrowth)).toBe('OK');
    expect(classify(1, noGrowth)).toBe('Action');
  });
});

it('worst picks the most severe level across metrics', () => {
  expect(worst({ cfu: 6, dp: 9 }, [cfu, dp])).toBe('Action');
  expect(worst({ cfu: 6, dp: 20 }, [cfu, dp])).toBe('Alert');
});

it('completion scores Partial as half and leaves out N/A', () => {
  expect(completion(['Compliant', 'Partial', 'Gap', 'N/A'])).toBe(50);
  expect(completion(['N/A'])).toBe(0);
});

it('overdueKeys uses the latest record per key', () => {
  const today = new Date('2026-12-17');
  const recs = [
    { op: 'A', date: '2025-06-01' },
    { op: 'A', date: '2026-06-01' },
    { op: 'B', date: '2025-11-01' },
  ];
  expect(overdueKeys(recs, 'op', 365, today)).toEqual(['B']);
});

it('toCSV quotes commas and quotes', () => {
  expect(toCSV([{ a: 'x, "y"' }], [{ key: 'a', label: 'A' }])).toBe('A\n"x, ""y"""');
});
