import { expect, it } from 'vitest';
import { CHECKLISTS } from '../modules/assessments';
import { ELEMENTS } from './elements';
import { tilePercentages, TILES, unitStatus } from './summary';

it('every element and tile points at a checklist that exists', () => {
  expect(ELEMENTS.map(e => e.code)).toEqual(['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi']);
  const ids = [...ELEMENTS.flatMap(e => e.units), ...Object.values(TILES).flatMap(g => (Array.isArray(g) ? g : Object.values(g).flat()))];
  for (const id of ids) expect(CHECKLISTS[id], id).toBeDefined();
  // every checklist feeds a main page tile
  const onTiles = new Set(Object.values(TILES).flatMap(g => (Array.isArray(g) ? g : Object.values(g).flat())));
  for (const id of Object.keys(CHECKLISTS)) expect(onTiles.has(id), id).toBe(true);
});

it('counts unsaved requirements as not assessed and averages several units on one tile', () => {
  const rows = [
    ...CHECKLISTS.hvac.requirements.map((_, i) => ({ module_id: 'hvac', key: String(i), status: 'Compliant' })),
    { module_id: 'water', key: '0', status: 'Gap' },
    { module_id: 'water', key: '1', status: 'bogus' },
  ];
  const units = unitStatus(rows);
  expect(units.hvac).toMatchObject({ pct: 100, assessed: CHECKLISTS.hvac.requirements.length });
  expect(units.water).toMatchObject({ pct: 0, gaps: 1, assessed: 1 });
  const tiles = tilePercentages(units);
  expect(tiles.monitoring.utility).toBe(33); // HVAC 100, water 0, steam 0
  expect(tiles.governance.percentage).toBe(0);
});
