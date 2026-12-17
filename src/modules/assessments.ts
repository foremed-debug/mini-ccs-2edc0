import { MODULES, type Requirement } from './registry.js';

/**
 * Requirement checklists for the pages carried over from REV16, which have their own data screens
 * but no checklist. Stored and audited like a module's requirements, so every main page tile
 * can show the share of requirements met.
 */
export interface AssessmentConfig {
  id: string;
  title: string;
  references: string;
  requirements: Requirement[];
}

export const ASSESSMENTS: AssessmentConfig[] = [
  {
    id: 'environmental',
    title: 'Environmental Monitoring',
    references: 'EU GMP Annex 1 (2022) §9.1–9.31, Tables 5 and 6; ISO 14644-1/-2',
    requirements: [
      { ref: 'Annex 1 §9.4', text: 'The EM programme (sites, frequency, methods, incubation) is based on a documented risk assessment and covers at-rest and operational states.' },
      { ref: 'Annex 1 Table 5', text: 'Total particle monitoring uses the Table 5 limits per grade; grade A is monitored continuously for ≥0.5 µm and ≥5 µm during critical processing.' },
      { ref: 'Annex 1 Table 6', text: 'Viable air (active and settle plates) and surface monitoring use the Table 6 limits per grade.' },
      { ref: 'Annex 1 §9.1–9.12', text: 'Alert levels are set from historical data and reviewed; action limits and responses to excursions are written down.' },
      { ref: 'Annex 1 §9.22–9.31', text: 'Microorganisms found in grade A and B are identified to species, and objectionable organisms are flagged.' },
      { ref: 'Annex 1 §9.1–9.12', text: 'EM results are trended and reviewed; adverse trends and excursions are investigated with impact on product.' },
      { ref: 'ISO 14644-1/-2', text: 'Cleanroom classification and periodic requalification are current for every graded room.' },
    ],
  },
  {
    id: 'personnel-monitoring',
    title: 'Personnel Monitoring',
    references: 'EU GMP Annex 1 (2022) §7.6, §9.22–9.31, Table 6',
    requirements: [
      { ref: 'Annex 1 §9.22–9.31', text: 'Glove prints are taken in grade A after critical interventions and at exit; gown sampling follows a written plan.' },
      { ref: 'Annex 1 Table 6', text: 'Glove (grade A no growth, grade B ≤5 CFU) and gown limits are applied to every result.' },
      { ref: 'Annex 1 §9.22–9.31', text: 'Personnel results are trended per operator and per area.' },
      { ref: 'Annex 1 §7.6', text: 'Operators with adverse results are retrained and requalified before returning to aseptic work.' },
      { ref: 'Annex 1 §9.32–9.49', text: 'Media fill participation and outcome are recorded against each operator.' },
    ],
  },
  {
    id: 'hvac',
    title: 'HVAC Telemetry',
    references: 'EU GMP Annex 1 (2022) §4.12–4.16; ISO 14644-2',
    requirements: [
      { ref: 'Annex 1 §4.12', text: 'Air changes and filtered air supply reach the cleanliness grade of each room; HEPA filters are integrity tested.' },
      { ref: 'Annex 1 §4.14', text: 'A pressure cascade of at least 10 Pa between adjacent grades is maintained and justified.' },
      { ref: 'Annex 1 §4.15', text: 'Airflow patterns are visualised (smoke studies) for grade A and its grade B background.' },
      { ref: 'Annex 1 §4.16', text: 'Pressure differences are monitored continuously, with alarms, and excursions are recorded and investigated.' },
      { ref: 'Annex 1 §4.16', text: 'Temperature and humidity limits are defined and monitored.' },
      { ref: 'ISO 14644-2', text: 'HVAC data are trended and reviewed periodically as part of the CCS review.' },
    ],
  },
  {
    id: 'facility-qual',
    title: 'Facility / Utility / Equipment Qualification',
    references: 'EU GMP Annex 1 (2022) §4.23–4.32, §5.6; EU GMP Annex 15',
    requirements: [
      { ref: 'Annex 15 §3', text: 'Each facility, utility and equipment item has URS, DQ, IQ, OQ and PQ as needed, approved before use.' },
      { ref: 'Annex 1 §4.23–4.32', text: 'Cleanrooms and barrier systems (RABS, isolators) are qualified, including leak tests and decontamination cycles.' },
      { ref: 'Annex 1 §5.6', text: 'Equipment qualification covers cleaning, sterilisation and the contamination risks of its design.' },
      { ref: 'Annex 15 §4', text: 'Periodic requalification is scheduled and done on time; overdue items are escalated.' },
      { ref: 'Annex 1 §2.5 (xii)', text: 'Planned and unplanned maintenance of equipment, utilities and premises is controlled so it adds no contamination risk.' },
      { ref: 'EU GMP Ch. 3 §3.41', text: 'Measuring and recording instruments are calibrated at defined intervals.' },
    ],
  },
  {
    id: 'quality-culture',
    title: 'Personnel Awareness / Quality Culture',
    references: 'ICH Q10 §2; EU GMP Annex 1 (2022) §7.3; EU GMP Part I Ch. 2',
    requirements: [
      { ref: 'ICH Q10 §2', text: 'Senior management shows commitment to quality and to the CCS through resources and review.' },
      { ref: 'Annex 1 §7.3', text: 'All staff in grade A–D areas are trained in hygiene, microbiology and aseptic behaviour, and training effectiveness is measured.' },
      { ref: 'EU GMP Ch. 2', text: 'Roles and responsibilities for contamination control are written and understood.' },
      { ref: 'ICH Q10 §2', text: 'Staff can raise quality concerns without blame (speaking up), and this is measured.' },
      { ref: 'ICH Q10 §3', text: 'Culture and behaviour KPIs (gowning compliance, right-first-time) have targets and are reviewed.' },
    ],
  },
  {
    id: 'qrm',
    title: 'Quality Risk Management',
    references: 'ICH Q9(R1); EU GMP Annex 1 (2022) §2.2, §2.5 (ix)',
    requirements: [
      { ref: 'ICH Q9(R1) §4–5', text: 'A QRM procedure defines tools, scoring and acceptance criteria, and manages subjectivity.' },
      { ref: 'Annex 1 §2.2', text: 'Contamination risks are assessed for all processes and documented in the CCS.' },
      { ref: 'Annex 1 §2.5 (ix)', text: 'A process risk assessment exists for each aseptic or terminally sterilised process.' },
      { ref: 'ICH Q9(R1) §4.4', text: 'High residual risks have mitigations with owners and dates, and are rescored after action.' },
      { ref: 'ICH Q9(R1) §4.6', text: 'The risk register is reviewed periodically and after significant changes.' },
    ],
  },
  {
    id: 'scientific-knowledge',
    title: 'Scientific Knowledge',
    references: 'ICH Q10 §1.6; EU GMP Annex 1 (2022) §2.1, §7.3',
    requirements: [
      { ref: 'ICH Q10 §1.6.1', text: 'Product and process knowledge is captured and kept current (knowledge management).' },
      { ref: 'Annex 1 §2.1', text: 'Staff designing and reviewing the CCS have proven knowledge of cleanroom technology and microbiology.' },
      { ref: 'Annex 1 §7.3', text: 'Training covers microbiology, cleanroom and HVAC science and data integrity, with assessed competence.' },
      { ref: 'Annex 1 §2.5 (xiv)', text: 'New, scientifically sound monitoring methods are assessed for feasibility.' },
    ],
  },
];

/** Every requirement checklist in the app, keyed by unit id: the 14 modules and the REV16 pages above. */
export const CHECKLISTS: Record<string, { title: string; requirements: Requirement[] }> = Object.fromEntries([
  ...MODULES.map(m => [m.id, { title: m.title, requirements: m.requirements }] as const),
  ...ASSESSMENTS.map(a => [a.id, { title: a.title, requirements: a.requirements }] as const),
]);
