/** The sixteen elements a CCS must consider, EU GMP Annex 1 (2022) §2.5 (i)–(xvi), with the app units that hold their evidence. */
export interface CcsElement { code: string; title: string; units: string[] }

export const ELEMENTS: CcsElement[] = [
  { code: 'i', title: 'Design of the plant and processes, with their documentation', units: ['cc-process', 'cc-facility'] },
  { code: 'ii', title: 'Premises and equipment', units: ['cc-facility', 'cc-equipment', 'facility-qual'] },
  { code: 'iii', title: 'Personnel', units: ['cc-personnel', 'personnel-qual', 'personnel-monitoring'] },
  { code: 'iv', title: 'Utilities', units: ['hvac', 'water', 'steam-gases'] },
  { code: 'v', title: 'Raw material controls, including in-process controls', units: ['material', 'in-process'] },
  { code: 'vi', title: 'Product containers and closures', units: ['cc-vendor', 'in-process'] },
  { code: 'vii', title: 'Vendor approval (key component suppliers, sterilisation of components and SUS, critical service providers)', units: ['cc-vendor'] },
  { code: 'viii', title: 'Management of outsourced activities and transfer of critical information', units: ['cc-vendor', 'governance'] },
  { code: 'ix', title: 'Process risk assessment', units: ['cc-process', 'qrm'] },
  { code: 'x', title: 'Process validation', units: ['process-qual', 'analytical-qual'] },
  { code: 'xi', title: 'Validation of sterilisation processes', units: ['process-qual', 'cc-equipment'] },
  { code: 'xii', title: 'Preventative maintenance of equipment, utilities and premises', units: ['facility-qual'] },
  { code: 'xiii', title: 'Cleaning and disinfection', units: ['cc-equipment', 'cc-facility'] },
  { code: 'xiv', title: 'Monitoring systems, including alternative rapid methods', units: ['environmental', 'personnel-monitoring', 'in-process', 'water', 'pest'] },
  { code: 'xv', title: 'Prevention mechanisms: trend analysis, investigation, root cause, CAPA', units: ['governance', 'qrm'] },
  { code: 'xvi', title: 'Continuous improvement based on the above', units: ['governance', 'quality-culture', 'scientific-knowledge'] },
];

export const ELEMENT_CODES = ELEMENTS.map(e => e.code);

/** Audit scoring per element: 0 not in place … 3 fully in place. */
export const SCORES = [
  { value: 0, label: 'Not in place' },
  { value: 1, label: 'Partly in place' },
  { value: 2, label: 'Largely in place' },
  { value: 3, label: 'Fully in place' },
] as const;

export const SEVERITIES = ['Critical', 'Major', 'Minor', 'Observation'] as const;
