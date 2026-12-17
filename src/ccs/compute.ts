// Server-side shaping and scoring of the CCS audit, findings and CCS document lists.
// A function throws when an item is invalid; the API then refuses it.
import { ELEMENT_CODES, SEVERITIES } from './elements.js';

type Rec = Record<string, any>;
const s = (v: unknown, max = 4000) => (typeof v === 'string' ? v.trim().slice(0, max) : v === undefined || v === null ? '' : String(v).slice(0, max));
const date = (v: unknown, what: string, required = true) => {
  const d = s(v).slice(0, 10);
  if (!d && !required) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d))) throw new Error(`${what} must be a date`);
  return d;
};
const oneOf = <T extends string>(v: unknown, list: readonly T[], what: string): T => {
  if (!list.includes(v as T)) throw new Error(`${what} must be one of ${list.join(', ')}`);
  return v as T;
};

export const AUDIT_TYPES = ['Internal audit', 'Supplier audit', 'Mock inspection'] as const;

/** One audit against the sixteen Annex 1 §2.5 elements. Score 0–3 per element; blank means not audited. */
export function scoreAudit(r: Rec) {
  const responses: Record<string, { score: number | ''; evidence: string; comment: string }> = {};
  for (const code of ELEMENT_CODES) {
    const x = r.responses?.[code] ?? {};
    const raw = x.score;
    let score: number | '' = '';
    if (raw !== '' && raw !== undefined && raw !== null) {
      score = Number(raw);
      if (!Number.isInteger(score) || score < 0 || score > 3) throw new Error(`Score for element ${code} must be 0 to 3`);
    }
    responses[code] = { score, evidence: s(x.evidence, 1000), comment: s(x.comment, 2000) };
  }
  const scores = Object.values(responses).map(x => x.score).filter((x): x is number => x !== '');
  return {
    date: date(r.date, 'Audit date'),
    type: oneOf(r.type, AUDIT_TYPES, 'Audit type'),
    scope: s(r.scope, 500),
    leadAuditor: s(r.leadAuditor, 200),
    responses,
    scored: scores.length,
    scorePct: scores.length ? Math.round((100 * scores.reduce((a, b) => a + b, 0)) / (3 * scores.length)) : 0,
    weakElements: ELEMENT_CODES.filter(c => responses[c].score !== '' && (responses[c].score as number) <= 1),
  };
}

export const FINDING_STATUS = ['Open', 'Closed'] as const;

export function shapeFinding(r: Rec) {
  const description = s(r.description, 2000);
  if (!description) throw new Error('A finding needs a description');
  return {
    date: date(r.date, 'Finding date'),
    auditId: s(r.auditId, 100),
    element: oneOf(r.element, ELEMENT_CODES, 'Element'),
    severity: oneOf(r.severity, SEVERITIES, 'Severity'),
    description,
    owner: s(r.owner, 200),
    dueDate: date(r.dueDate, 'Due date', false),
    capaId: s(r.capaId, 100),
    status: oneOf(r.status ?? 'Open', FINDING_STATUS, 'Status'),
  };
}

export function shapeDocument(r: Rec) {
  const version = Number(r.version);
  if (!Number.isInteger(version) || version < 1) throw new Error('Version must be a whole number from 1');
  const narratives: Record<string, string> = {};
  for (const code of ELEMENT_CODES) narratives[code] = s(r.narratives?.[code], 20000);
  return {
    version,
    title: s(r.title, 300) || 'Contamination Control Strategy',
    site: s(r.site, 300),
    effectiveDate: date(r.effectiveDate, 'Effective date', false),
    product: s(r.product, 200),
    dosageForm: s(r.dosageForm, 200),
    manufacturer: s(r.manufacturer, 300),
    narratives,
  };
}

export const CCS_COMPUTE: Record<string, (r: Rec) => Rec> = {
  'ccs-audits': scoreAudit,
  'ccs-findings': shapeFinding,
  'ccs-documents': shapeDocument,
};
