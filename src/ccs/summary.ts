import { completion, type ReqStatus } from '../modules/limits.js';
import { CHECKLISTS } from '../modules/assessments.js';

export interface UnitStatus { pct: number; total: number; assessed: number; compliant: number; partial: number; gaps: number; notAssessed: number; na: number }

/**
 * Completion of each unit from its saved requirement statuses.
 * A requirement with no saved status counts as "Not assessed" (0%); N/A is left out of the percentage.
 */
export function unitStatus(rows: { module_id: string; key: string; status: string | null }[]): Record<string, UnitStatus> {
  const out: Record<string, UnitStatus> = {};
  for (const [id, c] of Object.entries(CHECKLISTS)) {
    const statuses: ReqStatus[] = c.requirements.map((_, i) => {
      const s = rows.find(r => r.module_id === id && r.key === String(i))?.status;
      return (['Compliant', 'Partial', 'Gap', 'N/A'].includes(s ?? '') ? s : 'Not assessed') as ReqStatus;
    });
    const count = (s: ReqStatus) => statuses.filter(x => x === s).length;
    out[id] = {
      pct: completion(statuses),
      total: statuses.length,
      assessed: statuses.length - count('Not assessed'),
      compliant: count('Compliant'),
      partial: count('Partial'),
      gaps: count('Gap'),
      notAssessed: count('Not assessed'),
      na: count('N/A'),
    };
  }
  return out;
}

/** Plain average of whole percentages, rounded; 0 for none. */
export const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);

/** Which units feed each tile on the main page. A tile with several units shows their average. */
export const TILES = {
  governance: ['governance'],
  monitoring: {
    personnel: ['personnel-monitoring'],
    inProcess: ['in-process'],
    material: ['material'],
    environmental: ['environmental'],
    utility: ['hvac', 'water', 'steam-gases'],
    pest: ['pest'],
  },
  validation: {
    personnelQual: ['personnel-qual'],
    processQual: ['process-qual'],
    analyticalQual: ['analytical-qual'],
    facilityQual: ['facility-qual'],
  },
  contamination: {
    personnelTraining: ['cc-personnel'],
    processDesign: ['cc-process'],
    vendorMaterial: ['cc-vendor'],
    equipmentDesign: ['cc-equipment'],
    facilityDesign: ['cc-facility'],
  },
  foundation: {
    personnelAwareness: ['quality-culture'],
    qualityRisk: ['qrm'],
    scientificKnowledge: ['scientific-knowledge'],
  },
} as const;

type Group = Record<string, readonly string[]>;

/** Main page numbers: each tile's percentage and each area's overall (average of its tiles). */
export function tilePercentages(units: Record<string, UnitStatus>) {
  const pct = (ids: readonly string[]) => mean(ids.map(id => units[id]?.pct ?? 0));
  const group = <G extends Group>(g: G) => {
    const tiles = Object.fromEntries(Object.entries(g).map(([k, ids]) => [k, pct(ids)])) as { [K in keyof G]: number };
    return { ...tiles, overall: mean(Object.values(tiles) as number[]) };
  };
  return {
    governance: { percentage: pct(TILES.governance) },
    monitoring: group(TILES.monitoring),
    validation: group(TILES.validation),
    contamination: group(TILES.contamination),
    foundation: group(TILES.foundation),
  };
}
