import type { EntryType, FieldDef } from './EntryPanel';
import { MEASURES } from './compute';

const where: FieldDef[] = [
  { key: 'date', label: 'Date', type: 'date' },
  { key: 'site', label: 'Site', type: 'text', required: true },
  { key: 'room', label: 'Room', type: 'text', required: true },
  { key: 'grade', label: 'Grade', type: 'select', options: ['A', 'B', 'C', 'D'] },
];
const state: FieldDef = { key: 'state', label: 'State', type: 'select', options: ['At-rest', 'Operational'] };

export const EM_FORMS: EntryType[] = [
  { list: 'em-nvp', label: 'Particles', prefix: 'NVP', summary: r => `${r.date} ${r.room} grade ${r.grade}: ≥0.5 µm ${r.count_0_5} (${r.status_0_5}), ≥5 µm ${r.count_5_0} (${r.status_5_0})`,
    fields: [...where, state, { key: 'count_0_5', label: '≥0.5 µm per m³', type: 'number' }, { key: 'count_5_0', label: '≥5 µm per m³', type: 'number' }] },
  { list: 'em-viable', label: 'Viable air', prefix: 'VA', summary: r => `${r.date} ${r.room} grade ${r.grade}: ${r.cfu} CFU (${r.status})`,
    fields: [...where, state, { key: 'monitoringType', label: 'Method', type: 'select', options: ['Air Sampler', 'Settle Plates'] }, { key: 'cfu', label: 'CFU', type: 'number' },
      { key: 'organism', label: 'Organism', type: 'text' }, { key: 'sentinelFlag', label: 'Objectionable organism', type: 'checkbox' }] },
  { list: 'em-surface', label: 'Surface', prefix: 'SC', summary: r => `${r.date} ${r.room} ${r.surfaceType}: ${r.cfu} CFU (${r.status})`,
    fields: [...where, { key: 'surfaceType', label: 'Surface', type: 'text', required: true }, { key: 'cfu', label: 'CFU/plate', type: 'number' }] },
  { list: 'em-personnel', label: 'Personnel', prefix: 'PM', summary: r => `${r.date} ${r.operatorId} grade ${r.grade}: ${r.cfu} CFU (${r.status})`,
    fields: [...where, { key: 'operatorId', label: 'Operator ID', type: 'text', required: true }, { key: 'role', label: 'Role', type: 'select', options: ['Operator', 'Supervisor', 'QA'] },
      { key: 'cfu', label: 'Glove/gown CFU', type: 'number' }, { key: 'mediaFillFail', label: 'Media fill failure', type: 'checkbox' }] },
];

export const FOUNDATION_FORMS: EntryType[] = [
  { list: 'training-records', label: 'Training', prefix: 'TR', summary: r => `${r.completionDate} ${r.operatorId} ${r.module}: TEI ${r.tei} (${r.status})`,
    fields: [{ key: 'completionDate', label: 'Completed', type: 'date' }, { key: 'operatorId', label: 'Operator ID', type: 'text', required: true },
      { key: 'module', label: 'Module', type: 'select', options: ['Aseptic Technique', 'Gowning Qualification', 'GMP Basics'] },
      { key: 'assessmentScore', label: 'Assessment score (%)', type: 'number' }, { key: 'behaviorScore', label: 'Observed behaviour score (%)', type: 'number' }] },
  { list: 'qrm-risks', label: 'Risk', prefix: 'RISK', summary: r => `${r.process}: RPN ${r.rpn} (${r.riskLevel}), owner ${r.owner}`,
    fields: [{ key: 'process', label: 'Process', type: 'select', options: ['Aseptic Filling', 'Media Prep', 'Sterilization'] },
      ...(['severity', 'occurrence', 'detectability'] as const).map(k => ({ key: k, label: `${k[0].toUpperCase()}${k.slice(1)} (1–5)`, type: 'number' as const })),
      { key: 'owner', label: 'Owner', type: 'text', required: true }] },
  { list: 'foundation-measures', label: 'KPI or score', prefix: 'M', summary: r => `${r.date} ${MEASURES.find(m => m.id === r.metric)?.name ?? r.metric}: ${r.value}`,
    fields: [{ key: 'date', label: 'Date', type: 'date' }, { key: 'metric', label: 'Measure', type: 'select', options: MEASURES.map(m => m.id), labels: Object.fromEntries(MEASURES.map(m => [m.id, m.name])) },
      { key: 'value', label: 'Value (%)', type: 'number' }] },
];
