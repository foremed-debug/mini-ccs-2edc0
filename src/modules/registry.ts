import type { Metric } from './limits.js';

export interface Field {
  key: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'select';
  options?: string[];
}

export interface Requirement {
  ref: string;
  text: string;
}

export interface ModuleConfig {
  id: string;
  /** Must match the name passed to navigateToDashboard on the main page. */
  title: string;
  group: string;
  gradient: string;
  purpose: string;
  references: { code: string; title: string; url?: string }[];
  requirements: Requirement[];
  recordLabel: string;
  fields: Field[];
  metrics: Metric[];
  /** Fills derived fields (e.g. RPN) before a record is saved. */
  compute?: (r: Record<string, string>) => Record<string, string>;
  due?: { key: string; days: number; label: string };
  sample: Record<string, string>[];
}

const ANNEX1 = 'https://health.ec.europa.eu/system/files/2022-08/20220825_gmp-an1_en_0.pdf';
const ago = (d: number) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
const a1 = (sections: string) => ({ code: `EU GMP Annex 1 (2022) ${sections}`, title: 'Manufacture of Sterile Medicinal Products', url: ANNEX1 });

// Limits below are defaults taken from the cited text where it sets a number;
// elsewhere they are placeholders each site must replace with its validated limits.
export const MODULES: ModuleConfig[] = [
  {
    id: 'governance',
    title: 'Governance',
    group: 'Governance',
    gradient: 'from-blue-500 to-blue-600',
    purpose: 'Defined oversight of the CCS, periodic review and escalation of contamination issues to management.',
    references: [
      a1('§2.3–2.7, §3.1–3.2'),
      { code: 'EU GMP Part I Ch. 1 §1.6', title: 'Management review of the PQS' },
      { code: 'ICH Q10', title: 'Pharmaceutical Quality System: management responsibility and review' },
    ],
    requirements: [
      { ref: 'Annex 1 §2.3', text: 'A CCS is implemented across the facility, defining all critical control points and how their effectiveness is assessed.' },
      { ref: 'Annex 1 §2.5', text: 'The CCS addresses all sixteen elements listed (design, premises, personnel, utilities … continuous improvement).' },
      { ref: 'Annex 1 §2.6', text: 'The CCS is actively reviewed and updated, and its effectiveness is part of periodic management review.' },
      { ref: 'Annex 1 §3.1', text: 'The PQS covers sterile-specific contamination risks, risk management, root cause analysis and senior management oversight.' },
      { ref: 'Annex 1 §3.2', text: 'Non-conformities are investigated before batch release, including impact on other processes and batches.' },
      { ref: 'EU GMP Ch. 1 §1.6', text: 'Senior management reviews the PQS periodically; CCS outcomes are an input.' },
      { ref: 'ICH Q10', text: 'Escalation routes and timelines for quality issues to senior management are defined in writing.' },
    ],
    recordLabel: 'Review and escalation records',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'type', label: 'Type', type: 'select', options: ['Management review', 'CCS periodic review', 'Escalation'] },
      { key: 'topic', label: 'Topic', type: 'text' },
      { key: 'decision', label: 'Decision', type: 'text' },
      { key: 'owner', label: 'Owner', type: 'text' },
      { key: 'overdue', label: 'Overdue actions', type: 'number' },
    ],
    metrics: [{ key: 'overdue', label: 'Overdue actions', unit: 'actions', direction: 'max', alert: 2, action: 5 }],
    due: { key: 'type', days: 365, label: 'Review due' },
    sample: [
      { date: ago(300), type: 'Management review', topic: 'Annual PQS review incl. CCS', decision: 'CCS rev. 4 approved', owner: 'Head of QA', overdue: '1' },
      { date: ago(120), type: 'CCS periodic review', topic: 'EM trend Q2, grade B excursions', decision: 'Add sporicide frequency', owner: 'QA Micro', overdue: '3' },
      { date: ago(40), type: 'Escalation', topic: 'APS line 2 contaminated unit', decision: 'Line 2 on hold, investigation', owner: 'Site Head', overdue: '0' },
    ],
  },
  {
    id: 'in-process',
    title: 'In-process Monitoring',
    group: 'Monitoring of Controls',
    gradient: 'from-purple-500 to-purple-600',
    purpose: 'Pre-filtration bioburden, filter integrity, hold times and container closure integrity during each batch.',
    references: [a1('§5.2, §8.18, §8.22–8.24, §8.30–8.32, §8.86–8.87, §8.93')],
    requirements: [
      { ref: 'Annex 1 §8.93', text: 'Bioburden is sampled from the bulk and immediately before the final sterilising filter, without contaminating the product.' },
      { ref: 'Annex 1 §8.87', text: 'Sterilising filters are integrity tested before use (PUPSIT) and after use; any alternative is risk-assessed.' },
      { ref: 'Annex 1 §8.86', text: 'Routine records confirm validated filtration parameters; deviations are recorded and investigated.' },
      { ref: 'Annex 1 §8.18', text: 'Aseptic steps and hold times stay within validated maximum durations.' },
      { ref: 'Annex 1 §8.22–8.24', text: 'Container closure integrity is tested: 100% for fusion-sealed units, justified sampling otherwise.' },
      { ref: 'Annex 1 §8.30–8.32', text: 'Every filled container is inspected; manual inspectors requalified yearly; automated systems validated.' },
      { ref: 'Annex 1 §5.2', text: 'Process alarms are trended and critical alarms reviewed immediately.' },
    ],
    recordLabel: 'Batch in-process results',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'batch', label: 'Batch', type: 'text' },
      { key: 'point', label: 'Sample point', type: 'select', options: ['Bulk', 'Before final filter', 'After hold'] },
      { key: 'bioburden', label: 'Bioburden (CFU/100 mL)', type: 'number' },
      { key: 'hold', label: 'Hold time (h)', type: 'number' },
      { key: 'integrity', label: 'Filter integrity', type: 'select', options: ['Pass', 'Fail', 'Not tested'] },
    ],
    metrics: [
      { key: 'bioburden', label: 'Bioburden', unit: 'CFU/100 mL', direction: 'max', alert: 5, action: 10 },
      { key: 'hold', label: 'Hold time', unit: 'h', direction: 'max', alert: 20, action: 24 },
    ],
    sample: [
      { date: ago(26), batch: 'B2611', point: 'Before final filter', bioburden: '1', hold: '6', integrity: 'Pass' },
      { date: ago(19), batch: 'B2612', point: 'Before final filter', bioburden: '0', hold: '8', integrity: 'Pass' },
      { date: ago(12), batch: 'B2613', point: 'Before final filter', bioburden: '6', hold: '21', integrity: 'Pass' },
      { date: ago(5), batch: 'B2614', point: 'Before final filter', bioburden: '2', hold: '7', integrity: 'Pass' },
    ],
  },
  {
    id: 'material',
    title: 'Material Monitoring',
    group: 'Monitoring of Controls',
    gradient: 'from-purple-500 to-purple-600',
    purpose: 'Bioburden and endotoxin of incoming raw materials, components and containers, with release status.',
    references: [a1('§2.5 (v)–(vii), §8.1, §8.46, §8.48'), { code: 'EU GMP Part I Ch. 5', title: 'Production: starting materials and supplier qualification' }],
    requirements: [
      { ref: 'Annex 1 §2.5 (v)', text: 'Raw material controls, including in-process controls, are defined in the CCS.' },
      { ref: 'Annex 1 §2.5 (vi)', text: 'Product containers and closures have defined microbial and endotoxin controls.' },
      { ref: 'Annex 1 §8.1', text: 'Components and materials are prepared in at least grade D.' },
      { ref: 'Annex 1 §8.46', text: 'Sterilised items not used immediately have a validated maximum hold time.' },
      { ref: 'Annex 1 §8.48', text: 'Sterile packaging is validated and its barrier integrity checked before use.' },
      { ref: 'EU GMP Ch. 5', text: 'Each lot is tested or released against specification before use; rejected lots are segregated.' },
    ],
    recordLabel: 'Incoming lot results',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'material', label: 'Material', type: 'text' },
      { key: 'supplier', label: 'Supplier', type: 'text' },
      { key: 'lot', label: 'Lot', type: 'text' },
      { key: 'bioburden', label: 'Bioburden (CFU/g)', type: 'number' },
      { key: 'endotoxin', label: 'Endotoxin (EU/mg)', type: 'number' },
      { key: 'status', label: 'Status', type: 'select', options: ['Released', 'Quarantine', 'Rejected'] },
    ],
    metrics: [
      { key: 'bioburden', label: 'Bioburden', unit: 'CFU/g', direction: 'max', alert: 50, action: 100 },
      { key: 'endotoxin', label: 'Endotoxin', unit: 'EU/mg', direction: 'max', alert: 0.5, action: 1 },
    ],
    sample: [
      { date: ago(30), material: 'Sodium chloride', supplier: 'Supplier A', lot: 'NC-2291', bioburden: '12', endotoxin: '0.1', status: 'Released' },
      { date: ago(21), material: 'Rubber stoppers', supplier: 'Supplier B', lot: 'ST-0912', bioburden: '3', endotoxin: '0.05', status: 'Released' },
      { date: ago(9), material: 'Mannitol', supplier: 'Supplier C', lot: 'MN-4410', bioburden: '64', endotoxin: '0.3', status: 'Quarantine' },
    ],
  },
  {
    id: 'water',
    title: 'Water Systems (PW / WFI)',
    group: 'Monitoring of Controls · Utility Monitoring',
    gradient: 'from-purple-500 to-purple-600',
    purpose: 'Microbial, endotoxin, TOC and conductivity results at points of use, with excursion handling.',
    references: [a1('§6.1–6.15'), { code: 'Ph. Eur. 0169', title: 'Water for injections' }],
    requirements: [
      { ref: 'Annex 1 §6.7', text: 'Water systems are designed to prevent microbial, particulate and endotoxin contamination.' },
      { ref: 'Annex 1 §6.8', text: 'Systems are qualified for physical, chemical and microbial quality, including seasonal variation.' },
      { ref: 'Annex 1 §6.9', text: 'Turbulent flow is maintained in distribution; flow rate is qualified and monitored.' },
      { ref: 'Annex 1 §6.10–6.11', text: 'WFI is produced by distillation or equivalent, stored hot; tank vent filters integrity tested.' },
      { ref: 'Annex 1 §6.12', text: 'Sanitisation follows a schedule; the system is tested before return to use.' },
      { ref: 'Annex 1 §6.13', text: 'Regular chemical and microbial monitoring with alert levels and representative sampling points.' },
      { ref: 'Annex 1 §6.14', text: 'Alert and action excursions are investigated for root cause and product impact.' },
      { ref: 'Annex 1 §6.15', text: 'WFI has continuous TOC and conductivity monitoring at risk-based locations.' },
    ],
    recordLabel: 'Point-of-use results',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'system', label: 'System', type: 'select', options: ['WFI', 'Purified water'] },
      { key: 'point', label: 'Point of use', type: 'text' },
      { key: 'tamc', label: 'TAMC (CFU/100 mL)', type: 'number' },
      { key: 'endotoxin', label: 'Endotoxin (EU/mL)', type: 'number' },
      { key: 'toc', label: 'TOC (ppb)', type: 'number' },
      { key: 'conductivity', label: 'Conductivity (µS/cm)', type: 'number' },
    ],
    metrics: [
      { key: 'tamc', label: 'TAMC', unit: 'CFU/100 mL', direction: 'max', alert: 5, action: 10 },
      { key: 'endotoxin', label: 'Endotoxin', unit: 'EU/mL', direction: 'max', alert: 0.125, action: 0.25 },
      { key: 'toc', label: 'TOC', unit: 'ppb', direction: 'max', alert: 300, action: 500 },
      { key: 'conductivity', label: 'Conductivity', unit: 'µS/cm', direction: 'max', alert: 0.9, action: 1.3 },
    ],
    sample: [
      { date: ago(28), system: 'WFI', point: 'POU-101', tamc: '0', endotoxin: '0.01', toc: '85', conductivity: '0.6' },
      { date: ago(21), system: 'WFI', point: 'POU-104', tamc: '1', endotoxin: '0.02', toc: '110', conductivity: '0.7' },
      { date: ago(14), system: 'WFI', point: 'POU-107', tamc: '6', endotoxin: '0.03', toc: '140', conductivity: '0.8' },
      { date: ago(7), system: 'WFI', point: 'POU-101', tamc: '0', endotoxin: '0.01', toc: '92', conductivity: '0.6' },
      { date: ago(3), system: 'Purified water', point: 'PW-02', tamc: '2', endotoxin: '', toc: '210', conductivity: '1.0' },
    ],
  },
  {
    id: 'steam-gases',
    title: 'Pure Steam & Process Gases',
    group: 'Monitoring of Controls · Utility Monitoring',
    gradient: 'from-purple-500 to-purple-600',
    purpose: 'Pure steam quality and product-contact gases (compressed air, nitrogen) at point of use.',
    references: [a1('§6.4, §6.16–6.20, §8.88–8.90'), { code: 'EN 285', title: 'Steam sterilizers: steam quality tests' }],
    requirements: [
      { ref: 'Annex 1 §6.16', text: 'Pure steam generators are qualified; condensate meets chemical and endotoxin limits.' },
      { ref: 'Annex 1 §6.17', text: 'Steam for direct sterilisation has no harmful additives and condensate meets WFI standards.' },
      { ref: 'Annex 1 §6.18', text: 'Product-contact gases meet defined chemical, particulate and microbial specifications.' },
      { ref: 'Annex 1 §6.19', text: 'Gases for aseptic processes pass a 0.22 µm sterilising filter at point of use, integrity tested.' },
      { ref: 'Annex 1 §6.20', text: 'Vacuum and pressure systems prevent backflow to product when shut off.' },
      { ref: 'Annex 1 §6.4', text: 'Critical parameters of high-risk utilities are trended regularly.' },
    ],
    recordLabel: 'Steam and gas results',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'utility', label: 'Utility', type: 'select', options: ['Pure steam', 'Compressed air', 'Nitrogen'] },
      { key: 'point', label: 'Point of use', type: 'text' },
      { key: 'ncg', label: 'Non-condensable gases (%)', type: 'number' },
      { key: 'dryness', label: 'Dryness value', type: 'number' },
      { key: 'viable', label: 'Viable count (CFU/m³)', type: 'number' },
    ],
    metrics: [
      { key: 'ncg', label: 'Non-condensable gases', unit: '%', direction: 'max', alert: 3, action: 3.5 },
      { key: 'dryness', label: 'Dryness value', unit: '', direction: 'min', alert: 0.96, action: 0.95 },
      { key: 'viable', label: 'Viable count', unit: 'CFU/m³', direction: 'max', action: 1 },
    ],
    sample: [
      { date: ago(25), utility: 'Pure steam', point: 'Autoclave AC-01', ncg: '1.8', dryness: '0.98', viable: '' },
      { date: ago(18), utility: 'Compressed air', point: 'Filling line 1', ncg: '', dryness: '', viable: '0' },
      { date: ago(10), utility: 'Pure steam', point: 'Autoclave AC-02', ncg: '3.2', dryness: '0.97', viable: '' },
      { date: ago(4), utility: 'Nitrogen', point: 'Filling line 2', ncg: '', dryness: '', viable: '0' },
    ],
  },
  {
    id: 'pest',
    title: 'Pest Controls',
    group: 'Monitoring of Controls',
    gradient: 'from-purple-500 to-purple-600',
    purpose: 'Bait and trap station inspections by zone, with activity trending and actions.',
    references: [{ code: 'EU GMP Part I Ch. 3 §3.4', title: 'Premises protected against entry of insects and other animals' }, a1('§2.5 (ii), §4.6')],
    requirements: [
      { ref: 'EU GMP Ch. 3 §3.4', text: 'Premises are designed and equipped to give maximum protection against entry of insects and other animals.' },
      { ref: 'Annex 1 §2.5 (ii)', text: 'Pest control is covered in the premises element of the CCS.' },
      { ref: 'Good practice', text: 'A station map and inspection frequency per zone are approved by QA; no bait inside grade A/B.' },
      { ref: 'Good practice', text: 'Contractor reports are reviewed, trended and findings raised as deviations where needed.' },
    ],
    recordLabel: 'Station inspections',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'station', label: 'Station', type: 'text' },
      { key: 'zone', label: 'Zone', type: 'select', options: ['External', 'Warehouse', 'Grade D', 'Grade C'] },
      { key: 'pest', label: 'Pest type', type: 'text' },
      { key: 'count', label: 'Activity count', type: 'number' },
      { key: 'action', label: 'Action taken', type: 'text' },
    ],
    metrics: [{ key: 'count', label: 'Activity', unit: 'count', direction: 'max', alert: 1, action: 3 }],
    sample: [
      { date: ago(29), station: 'EXT-03', zone: 'External', pest: 'Rodent', count: '0', action: '—' },
      { date: ago(15), station: 'WH-07', zone: 'Warehouse', pest: 'Crawling insect', count: '2', action: 'Gap at dock door sealed' },
      { date: ago(1), station: 'GD-02', zone: 'Grade D', pest: 'None', count: '0', action: '—' },
    ],
  },
  {
    id: 'personnel-qual',
    title: 'Personnel Qualification & Requalification',
    group: 'Validation of Controls',
    gradient: 'from-green-500 to-green-600',
    purpose: 'Gowning qualification, annual requalification and APS participation per operator.',
    references: [a1('§7.2–7.6, §7.15–7.16, Table 6')],
    requirements: [
      { ref: 'Annex 1 §7.2', text: 'Maximum number of operators per cleanroom is set and verified in qualification and APS.' },
      { ref: 'Annex 1 §7.4', text: 'Grade A/B operators pass gowning training, an annual assessment and an APS before aseptic work.' },
      { ref: 'Annex 1 §7.5', text: 'Unqualified persons do not enter grade B or operating grade A except under written procedure and supervision.' },
      { ref: 'Annex 1 §7.6', text: 'Disqualified operators are retrained and requalified (possibly including APS) before returning.' },
      { ref: 'Annex 1 §7.15', text: 'Sterile, correctly sized garments are worn at each grade A/B entry.' },
      { ref: 'Annex 1 Table 6', text: 'Glove prints in grade A show no growth; grade B limit is 5 CFU/glove.' },
    ],
    recordLabel: 'Qualification events',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'operator', label: 'Operator', type: 'text' },
      { key: 'event', label: 'Event', type: 'select', options: ['Initial gowning qualification', 'Annual requalification', 'APS participation', 'Disqualification'] },
      { key: 'gloves', label: 'Glove print (CFU)', type: 'number' },
      { key: 'result', label: 'Result', type: 'select', options: ['Pass', 'Fail'] },
    ],
    metrics: [{ key: 'gloves', label: 'Glove print', unit: 'CFU', direction: 'max', action: 1 }],
    due: { key: 'operator', days: 365, label: 'Requalification due' },
    sample: [
      { date: ago(400), operator: 'OP-014', event: 'Annual requalification', gloves: '0', result: 'Pass' },
      { date: ago(200), operator: 'OP-021', event: 'Initial gowning qualification', gloves: '0', result: 'Pass' },
      { date: ago(60), operator: 'OP-022', event: 'Annual requalification', gloves: '1', result: 'Fail' },
      { date: ago(20), operator: 'OP-022', event: 'Annual requalification', gloves: '0', result: 'Pass' },
    ],
  },
  {
    id: 'process-qual',
    title: 'Process Qualification & Lifecycle',
    group: 'Validation of Controls',
    gradient: 'from-green-500 to-green-600',
    purpose: 'Aseptic process simulations (media fills) per line and shift, with revalidation due dates.',
    references: [a1('§9.32–9.49 (APS), §7.2'), { code: 'EU GMP Annex 15', title: 'Qualification and validation' }],
    requirements: [
      { ref: 'Annex 1 §9.32–9.49', text: 'Initial validation: at least three consecutive successful APS runs per process and line.' },
      { ref: 'Annex 1 §9.32–9.49', text: 'Periodic revalidation about every six months for each aseptic process, line and shift pattern.' },
      { ref: 'Annex 1 §9.32–9.49', text: 'APS includes worst-case interventions, maximum duration and maximum number of operators.' },
      { ref: 'Annex 1 §9.32–9.49', text: 'Target is zero growth; any contaminated unit fails the APS and triggers investigation.' },
      { ref: 'Annex 15', text: 'Process validation lifecycle: design, qualification and ongoing process verification are documented.' },
    ],
    recordLabel: 'APS runs',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'line', label: 'Line', type: 'text' },
      { key: 'shift', label: 'Shift', type: 'select', options: ['Day', 'Night', 'Weekend'] },
      { key: 'units', label: 'Units filled', type: 'number' },
      { key: 'contaminated', label: 'Contaminated units', type: 'number' },
      { key: 'interventions', label: 'Interventions simulated', type: 'text' },
    ],
    metrics: [{ key: 'contaminated', label: 'Contaminated units', unit: 'units', direction: 'max', action: 1 }],
    due: { key: 'line', days: 183, label: 'Next APS due' },
    sample: [
      { date: ago(210), line: 'Line 1', shift: 'Day', units: '5200', contaminated: '0', interventions: 'Stopper jam, needle change' },
      { date: ago(150), line: 'Line 2', shift: 'Night', units: '4800', contaminated: '0', interventions: 'Fill weight adjustment' },
      { date: ago(40), line: 'Line 2', shift: 'Day', units: '5000', contaminated: '1', interventions: 'Filter change, stopper jam' },
    ],
  },
  {
    id: 'analytical-qual',
    title: 'Analytical Method Qualification & Lifecycle',
    group: 'Validation of Controls',
    gradient: 'from-green-500 to-green-600',
    purpose: 'Validation, verification and periodic review of microbiological methods, and media growth promotion.',
    references: [
      { code: 'ICH Q2(R2)', title: 'Validation of analytical procedures' },
      { code: 'ICH Q14', title: 'Analytical procedure development' },
      { code: 'EU GMP Part I Ch. 6', title: 'Quality control: validated test methods' },
      a1('§10 (Quality control)'),
    ],
    requirements: [
      { ref: 'EU GMP Ch. 6', text: 'Test methods are validated, or verified for compendial methods, before routine use.' },
      { ref: 'ICH Q2(R2)', text: 'Validation covers specificity, accuracy, precision, range and detection limit as relevant.' },
      { ref: 'ICH Q14', text: 'Method lifecycle: changes are managed and performance is reviewed periodically.' },
      { ref: 'Annex 1 §10', text: 'Media used for EM and APS pass growth promotion; incubation conditions are justified.' },
    ],
    recordLabel: 'Method lifecycle events',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'method', label: 'Method', type: 'text' },
      { key: 'kind', label: 'Test type', type: 'select', options: ['Sterility', 'Endotoxin', 'Bioburden', 'EM media'] },
      { key: 'activity', label: 'Activity', type: 'select', options: ['Validation', 'Verification', 'Periodic review', 'Growth promotion'] },
      { key: 'recovery', label: 'Recovery (%)', type: 'number' },
      { key: 'result', label: 'Result', type: 'select', options: ['Pass', 'Fail'] },
    ],
    metrics: [{ key: 'recovery', label: 'Recovery', unit: '%', direction: 'min', alert: 70, action: 50 }],
    due: { key: 'method', days: 365, label: 'Periodic review due' },
    sample: [
      { date: ago(420), method: 'Sterility test (membrane)', kind: 'Sterility', activity: 'Periodic review', recovery: '92', result: 'Pass' },
      { date: ago(100), method: 'LAL kinetic chromogenic', kind: 'Endotoxin', activity: 'Verification', recovery: '88', result: 'Pass' },
      { date: ago(12), method: 'TSA plates lot 4471', kind: 'EM media', activity: 'Growth promotion', recovery: '64', result: 'Pass' },
    ],
  },
  {
    id: 'cc-personnel',
    title: 'Personnel Training, Hygiene & Gowning',
    group: 'Contamination Controls',
    gradient: 'from-red-500 to-red-600',
    purpose: 'Cleanroom training, hygiene rules, gowning procedure and garment laundering controls.',
    references: [a1('§7.3, §7.7–7.18')],
    requirements: [
      { ref: 'Annex 1 §7.3', text: 'All cleanroom staff are trained regularly in microbiology, cleanroom practice and contamination control.' },
      { ref: 'Annex 1 §7.7', text: 'Staff report conditions that may shed contaminants and may be excluded.' },
      { ref: 'Annex 1 §7.9', text: 'No watches, make-up, jewellery or personal phones in clean areas.' },
      { ref: 'Annex 1 §7.10', text: 'Gowning and hand washing follow a written procedure.' },
      { ref: 'Annex 1 §7.11–7.13', text: 'Garments suit the grade, are checked before and after gowning and replaced if damaged.' },
      { ref: 'Annex 1 §7.16', text: 'Gloves are disinfected regularly; damaged garments or gloves are changed immediately.' },
      { ref: 'Annex 1 §7.17', text: 'Laundering is qualified and segregated, with a limit on reprocessing cycles.' },
      { ref: 'Annex 1 §7.18', text: 'Movement in clean areas is slow and controlled to protect airflow.' },
    ],
    recordLabel: 'Training sessions',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'course', label: 'Course', type: 'text' },
      { key: 'attendees', label: 'Attendees', type: 'number' },
      { key: 'pass', label: 'Assessment pass rate (%)', type: 'number' },
      { key: 'trainer', label: 'Trainer', type: 'text' },
    ],
    metrics: [{ key: 'pass', label: 'Pass rate', unit: '%', direction: 'min', alert: 90, action: 80 }],
    sample: [
      { date: ago(70), course: 'Cleanroom microbiology basics', attendees: '14', pass: '100', trainer: 'QA Micro' },
      { date: ago(35), course: 'Aseptic gowning refresher', attendees: '22', pass: '86', trainer: 'Production Trainer' },
      { date: ago(8), course: 'Hygiene and reporting of illness', attendees: '30', pass: '97', trainer: 'HR / QA' },
    ],
  },
  {
    id: 'cc-process',
    title: 'Process Design',
    group: 'Contamination Controls',
    gradient: 'from-red-500 to-red-600',
    purpose: 'Contamination risk assessment of each process step (FMEA), with mitigations and residual risk.',
    references: [a1('§2.5 (i), (ix), (x), §4.3, §8.79–8.80'), { code: 'ICH Q9(R1)', title: 'Quality risk management' }],
    requirements: [
      { ref: 'Annex 1 §2.5 (i)', text: 'Plant and process design, with its documentation, is part of the CCS.' },
      { ref: 'Annex 1 §2.5 (ix)', text: 'Process risk assessment is documented and kept current.' },
      { ref: 'Annex 1 §4.3', text: 'RABS or isolators are used to reduce human intervention; alternatives are justified.' },
      { ref: 'Annex 1 §8.79–8.80', text: 'Non-terminally sterilised liquids pass a 0.22 µm filter; a filter close to the fill point is considered.' },
      { ref: 'ICH Q9(R1)', text: 'Risk assessments are proportionate, reduce subjectivity and are reviewed after changes.' },
    ],
    recordLabel: 'Process risk register (FMEA)',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'step', label: 'Process step', type: 'text' },
      { key: 'hazard', label: 'Contamination hazard', type: 'text' },
      { key: 's', label: 'Severity (1–10)', type: 'number' },
      { key: 'o', label: 'Occurrence (1–10)', type: 'number' },
      { key: 'd', label: 'Detectability (1–10)', type: 'number' },
      { key: 'rpn', label: 'RPN', type: 'number' },
      { key: 'mitigation', label: 'Mitigation', type: 'text' },
    ],
    metrics: [{ key: 'rpn', label: 'RPN', unit: '', direction: 'max', alert: 100, action: 200 }],
    compute: r => {
      const [s, o, d] = [r.s, r.o, r.d].map(Number);
      return s && o && d ? { rpn: String(s * o * d) } : {};
    },
    sample: [
      { date: ago(90), step: 'Compounding', hazard: 'Bioburden from raw materials', s: '6', o: '3', d: '4', rpn: '72', mitigation: 'Supplier CoA + incoming bioburden' },
      { date: ago(60), step: 'Sterile filtration', hazard: 'Filter integrity failure', s: '10', o: '2', d: '3', rpn: '60', mitigation: 'PUPSIT and post-use test' },
      { date: ago(30), step: 'Stopper loading', hazard: 'Operator intervention in grade A', s: '9', o: '4', d: '6', rpn: '216', mitigation: 'Automate hopper refill (CC-2025-014)' },
    ],
  },
  {
    id: 'cc-vendor',
    title: 'Vendor, Material, Consumable, Containers',
    group: 'Contamination Controls',
    gradient: 'from-red-500 to-red-600',
    purpose: 'Qualification and audit status of key suppliers, sterilisation contractors and single-use systems.',
    references: [a1('§2.5 (vi)–(viii), §8.22–8.24, §8.48'), { code: 'EU GMP Part I Ch. 5 & Ch. 7', title: 'Supplier qualification; outsourced activities' }],
    requirements: [
      { ref: 'Annex 1 §2.5 (vii)', text: 'Key component suppliers, component sterilisation, single-use systems and critical service providers are approved.' },
      { ref: 'Annex 1 §2.5 (viii)', text: 'Outsourced activities are managed and critical information is transferred (e.g. contract sterilisation).' },
      { ref: 'Annex 1 §2.5 (vi)', text: 'Containers and closures have specifications covering sterility, endotoxin and integrity.' },
      { ref: 'Annex 1 §8.48', text: 'Sterile packaging from suppliers is validated and checked before use.' },
      { ref: 'EU GMP Ch. 7', text: 'Written agreements define responsibilities with each contract giver and acceptor.' },
    ],
    recordLabel: 'Supplier audits',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'supplier', label: 'Supplier', type: 'text' },
      { key: 'category', label: 'Category', type: 'select', options: ['Raw material', 'Container/closure', 'Single-use system', 'Contract sterilisation', 'Consumable'] },
      { key: 'score', label: 'Audit score (%)', type: 'number' },
      { key: 'status', label: 'Status', type: 'select', options: ['Approved', 'Conditional', 'Disqualified'] },
    ],
    metrics: [{ key: 'score', label: 'Audit score', unit: '%', direction: 'min', alert: 80, action: 70 }],
    due: { key: 'supplier', days: 730, label: 'Re-audit due' },
    sample: [
      { date: ago(800), supplier: 'Supplier B', category: 'Container/closure', score: '88', status: 'Approved' },
      { date: ago(300), supplier: 'Sterilisation Co.', category: 'Contract sterilisation', score: '91', status: 'Approved' },
      { date: ago(45), supplier: 'Supplier C', category: 'Raw material', score: '76', status: 'Conditional' },
    ],
  },
  {
    id: 'cc-equipment',
    title: 'Equipment Design, Cleaning, Sanitization',
    group: 'Contamination Controls',
    gradient: 'from-red-500 to-red-600',
    purpose: 'Equipment design records, cleaning verification, glove integrity and post-sanitisation monitoring.',
    references: [a1('§4.21–4.22, §5.1–5.8, Table 6')],
    requirements: [
      { ref: 'Annex 1 §5.1', text: 'Written equipment design descriptions, with diagrams, are kept current.' },
      { ref: 'Annex 1 §5.3', text: 'Maintenance is done outside the cleanroom where possible; otherwise extra controls apply.' },
      { ref: 'Annex 1 §5.4', text: 'Cleaning is validated to remove residues before disinfection.' },
      { ref: 'Annex 1 §5.5', text: 'Direct and indirect product-contact parts are sterilised for aseptic processes.' },
      { ref: 'Annex 1 §5.7', text: 'Unplanned maintenance on sterility-critical equipment has a documented impact assessment.' },
      { ref: 'Annex 1 §4.21', text: 'Isolator and RABS gloves are integrity tested.' },
      { ref: 'Annex 1 §4.22', text: 'Isolator bio-decontamination is validated and automated with a sporicidal agent.' },
    ],
    recordLabel: 'Cleaning and sanitisation checks',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'equipment', label: 'Equipment', type: 'text' },
      { key: 'check', label: 'Check', type: 'select', options: ['Post-clean contact plate', 'Glove integrity test', 'VHP cycle', 'Visual clean'] },
      { key: 'cfu', label: 'Contact plate (CFU/plate)', type: 'number' },
      { key: 'result', label: 'Result', type: 'select', options: ['Pass', 'Fail'] },
    ],
    metrics: [{ key: 'cfu', label: 'Contact plate', unit: 'CFU/plate', direction: 'max', alert: 3, action: 5 }],
    sample: [
      { date: ago(20), equipment: 'Filling machine FM-1', check: 'Post-clean contact plate', cfu: '0', result: 'Pass' },
      { date: ago(13), equipment: 'Isolator ISO-2', check: 'Glove integrity test', cfu: '', result: 'Pass' },
      { date: ago(6), equipment: 'Capping machine CM-1', check: 'Post-clean contact plate', cfu: '4', result: 'Pass' },
    ],
  },
  {
    id: 'cc-facility',
    title: 'Facility & Utility Design, Cleaning, Sanitization',
    group: 'Contamination Controls',
    gradient: 'from-red-500 to-red-600',
    purpose: 'Room design controls, pressure cascades, disinfectant rotation and requalification of cleanrooms.',
    references: [a1('§4.5–4.16, §4.32–4.36')],
    requirements: [
      { ref: 'Annex 1 §4.5–4.8', text: 'Surfaces are smooth, impervious and cleanable; ceilings are sealed; recesses minimised.' },
      { ref: 'Annex 1 §4.9', text: 'No sinks or drains in grade A/B; lower-grade drains have air breaks and traps.' },
      { ref: 'Annex 1 §4.13', text: 'Airlock doors are interlocked in grade A/B and alarmed elsewhere.' },
      { ref: 'Annex 1 §4.14', text: 'Adjacent rooms of different grades keep about 10 Pa pressure difference.' },
      { ref: 'Annex 1 §4.16', text: 'Critical pressure differences are monitored continuously with alarms.' },
      { ref: 'Annex 1 §4.32', text: 'Grade A/B requalified every 6 months, grade C/D every 12 months.' },
      { ref: 'Annex 1 §4.33', text: 'Disinfection follows cleaning, uses more than one agent and includes a periodic sporicide.' },
      { ref: 'Annex 1 §4.34–4.35', text: 'Disinfectants are validated for surfaces and contact times; grade A/B agents are sterile.' },
    ],
    recordLabel: 'Room disinfection and pressure log',
    fields: [
      { key: 'date', label: 'Date', type: 'date' },
      { key: 'room', label: 'Room', type: 'text' },
      { key: 'grade', label: 'Grade', type: 'select', options: ['A', 'B', 'C', 'D'] },
      { key: 'agent', label: 'Agent', type: 'select', options: ['Alcohol 70%', 'Quaternary ammonium', 'Sporicide (H2O2/PAA)', 'Chlorine'] },
      { key: 'dp', label: 'Pressure difference (Pa)', type: 'number' },
      { key: 'cfu', label: 'Post-clean contact plate (CFU)', type: 'number' },
    ],
    metrics: [
      { key: 'dp', label: 'Pressure difference', unit: 'Pa', direction: 'min', alert: 12, action: 10 },
      { key: 'cfu', label: 'Contact plate', unit: 'CFU', direction: 'max', alert: 3, action: 5 },
    ],
    sample: [
      { date: ago(21), room: 'B-101 Aseptic core', grade: 'B', agent: 'Sporicide (H2O2/PAA)', dp: '15', cfu: '0' },
      { date: ago(14), room: 'B-101 Aseptic core', grade: 'B', agent: 'Alcohol 70%', dp: '14', cfu: '1' },
      { date: ago(7), room: 'C-110 Prep', grade: 'C', agent: 'Quaternary ammonium', dp: '11', cfu: '2' },
      { date: ago(2), room: 'B-101 Aseptic core', grade: 'B', agent: 'Alcohol 70%', dp: '15', cfu: '0' },
    ],
  },
];

export const MODULES_BY_TITLE: Record<string, ModuleConfig> = Object.fromEntries(MODULES.map(m => [m.title, m]));
