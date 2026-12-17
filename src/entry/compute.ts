// Derived fields for the EM and Foundation saved lists. Shared by the browser and the server,
// so stored statuses always come from the server's own calculation.

type Rec = Record<string, any>;
const num = (v: unknown) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? 0 : Number(v));
const flag = (v: unknown) => v === true || v === 'true' || v === 'on';

/** EU GMP Annex 1 (2022) Tables 1, 2 and 6 limits per grade, as used by REV16. */
export const EM_LIMITS: Record<string, Record<'atRest' | 'operational', { p05: number | null; p50: number | null; viable: number; surface: number; personnel: number }>> = {
  A: { atRest: { p05: 3520, p50: 20, viable: 1, surface: 3, personnel: 3 }, operational: { p05: 3520, p50: 20, viable: 1, surface: 3, personnel: 3 } },
  B: { atRest: { p05: 3520, p50: 29, viable: 10, surface: 10, personnel: 5 }, operational: { p05: 352000, p50: 2900, viable: 10, surface: 10, personnel: 5 } },
  C: { atRest: { p05: 352000, p50: 2900, viable: 100, surface: 50, personnel: 25 }, operational: { p05: 3520000, p50: 29000, viable: 100, surface: 50, personnel: 25 } },
  D: { atRest: { p05: 3520000, p50: 29000, viable: 200, surface: 100, personnel: 50 }, operational: { p05: null, p50: null, viable: 200, surface: 100, personnel: 50 } },
};

// REV16 rule: above the limit is Alert; above the limit times `factor` is Action. No limit means OK.
const level = (v: number, limit: number | null, factor: number) =>
  limit === null ? 'OK' : v > limit * factor ? 'ACTION' : v > limit ? 'ALERT' : 'OK';

const limitsFor = (r: Rec, operational: boolean) => {
  const g = EM_LIMITS[r.grade];
  if (!g) throw new Error('Grade must be A, B, C or D');
  return g[operational && r.state === 'Operational' ? 'operational' : 'atRest'];
};

const base = (r: Rec) => ({ ...r, date: String(r.date ?? '').slice(0, 10) });

export const COMPUTE: Record<string, (r: Rec) => Rec> = {
  'em-nvp': r => {
    const L = limitsFor(r, true), c05 = num(r.count_0_5), c50 = num(r.count_5_0);
    const s05 = level(c05, L.p05, 1.2), s50 = level(c50, L.p50, 1.2);
    return { ...base(r), count_0_5: c05, count_5_0: c50, status_0_5: s05, status_5_0: s50,
      alert_0_5: s05 === 'ALERT', action_0_5: s05 === 'ACTION', alert_5_0: s50 === 'ALERT', action_5_0: s50 === 'ACTION' };
  },
  'em-viable': r => {
    const cfu = num(r.cfu), status = level(cfu, limitsFor(r, true).viable, 1.5);
    return { ...base(r), cfu, sentinelFlag: flag(r.sentinelFlag), status, alert: status === 'ALERT', action: status === 'ACTION' };
  },
  'em-surface': r => {
    const cfu = num(r.cfu), status = level(cfu, limitsFor(r, false).surface, 1.5);
    return { ...base(r), cfu, status, alert: status === 'ALERT', action: status === 'ACTION' };
  },
  'em-personnel': r => {
    const cfu = num(r.cfu), mediaFillFail = flag(r.mediaFillFail);
    const status = mediaFillFail ? 'ACTION' : level(cfu, limitsFor(r, false).personnel, 1.5);
    return { ...base(r), cfu, mediaFillFail, status, alert: status === 'ALERT', action: status === 'ACTION' };
  },
  'training-records': r => {
    const assessmentScore = num(r.assessmentScore), behaviorScore = num(r.behaviorScore);
    const tei = Math.round(assessmentScore * 0.6 + behaviorScore * 0.4);
    return { ...r, completionDate: String(r.completionDate ?? '').slice(0, 10), assessmentScore, behaviorScore, tei, status: tei >= 85 ? 'Qualified' : 'Retraining Required' };
  },
  'qrm-risks': r => {
    const [severity, occurrence, detectability] = [r.severity, r.occurrence, r.detectability].map(v => Math.min(5, Math.max(1, num(v))));
    const rpn = severity * occurrence * detectability;
    return { ...r, severity, occurrence, detectability, rpn, riskLevel: rpn >= 100 ? 'HIGH' : rpn >= 50 ? 'MEDIUM' : 'LOW' };
  },
  'foundation-measures': r => ({ ...r, date: String(r.date ?? '').slice(0, 10), value: num(r.value) }),
};

/** What can be measured on the Foundation page, with REV16's targets. */
export const MEASURES = [
  { id: 'tei', group: 'kpi', name: 'Training Effectiveness Index', target: 85, unit: '%', frequency: 'Monthly', owner: 'QA Training' },
  { id: 'gowningCompliance', group: 'kpi', name: 'Gowning Compliance Rate', target: 98, unit: '%', frequency: 'Weekly', owner: 'QA/Production' },
  { id: 'rft', group: 'kpi', name: 'Right-First-Time Rate', target: 97, unit: '%', frequency: 'Per batch', owner: 'Manufacturing' },
  { id: 'capaEffectiveness', group: 'kpi', name: 'CAPA Effectiveness', target: 90, unit: '%', frequency: 'Quarterly', owner: 'QA' },
  { id: 'speakingUp', group: 'behavior', name: 'Speaking-Up Index', target: 90 },
  { id: 'housekeeping', group: 'behavior', name: '5S Housekeeping', target: 95 },
  { id: 'psychSafety', group: 'behavior', name: 'Psychological Safety', target: 90 },
  { id: 'cleanroomScience', group: 'domain', name: 'Cleanroom & HVAC Science', target: 90 },
  { id: 'microbiology', group: 'domain', name: 'Microbiology', target: 90 },
  { id: 'dataIntegrity', group: 'domain', name: 'Data Integrity', target: 90 },
] as const;

const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);

/** Builds the Foundation page's data from saved lists; only measured items appear. */
export function buildFoundation(training: Rec[], risks: Rec[], measures: Rec[], emPersonnel: Rec[], kpiScore: (kpis: Rec[]) => number) {
  const series = (id: string) => measures.filter(m => m.metric === id).sort((a, b) => a.date.localeCompare(b.date)).map(m => ({ date: m.date, value: m.value }));
  const measured = MEASURES.map(d => ({ ...d, trend: series(d.id) })).filter(d => d.trend.length);
  const latest = (d: { trend: { value: number }[] }) => d.trend[d.trend.length - 1].value;
  const kpis = measured.filter(d => d.group === 'kpi').map(d => {
    const current = latest(d);
    return { ...d, current, status: current >= d.target ? 'GREEN' : current >= d.target * 0.95 ? 'AMBER' : 'RED' };
  });
  const domains = measured.filter(d => d.group === 'domain').map(d => ({ name: d.name, score: latest(d), target: d.target }));
  const high = risks.filter(r => r.riskLevel === 'HIGH').length;
  return {
    personnelData: {
      kpis,
      behavioralParams: measured.filter(d => d.group === 'behavior').map(d => ({ parameter: d.name, score: latest(d), target: d.target })),
      trainingRecords: training,
      emPersonnelData: emPersonnel,
      compositeScore: kpiScore(kpis),
    },
    qrmData: {
      risks,
      metrics: {
        riskRegisterCoverage: risks.length ? 100 : 0,
        residualRiskDistribution: { high, medium: risks.filter(r => r.riskLevel === 'MEDIUM').length, low: risks.filter(r => r.riskLevel === 'LOW').length },
        topRiskDrift: 0,
      },
      // Share of registered risks that are not HIGH.
      compositeScore: risks.length ? Math.round(100 * (1 - high / risks.length)) : 0,
    },
    scientificData: { domains, compositeScore: mean(domains.map(d => d.score)) },
  };
}
