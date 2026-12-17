import { createHash } from 'node:crypto';
import { ELEMENTS } from '../src/ccs/elements.js';
import { unitStatus, tilePercentages, type UnitStatus } from '../src/ccs/summary.js';
import { CHECKLISTS } from '../src/modules/assessments.js';
import type { Query, Row } from './db.js';
import { renderPdf, type Block } from './pdf.js';
import { zip } from './zip.js';

const today = () => new Date().toISOString().slice(0, 10);
const utc = (t: string | Date) => new Date(t).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

/** Everything the main page, the status view and the CCS document need, read from saved data only. */
export async function buildSummary(q: Query) {
  const reqs = await q(`SELECT module_id, key, data->>'status' AS status FROM records WHERE kind = 'requirement'`);
  const items = await q(
    `SELECT id, module_id, data, status FROM records WHERE kind = 'record' AND status <> 'retired' AND module_id = ANY($1)`,
    [['capas', 'ccs-findings', 'ccs-audits', 'ccs-documents']]
  );
  const units = unitStatus(reqs as any);
  const of = (m: string) => items.filter(r => r.module_id === m);
  const now = today();

  const capas = of('capas').map(r => r.data);
  const openCapas = capas.filter(c => c.status !== 'Closed');
  const findings = of('ccs-findings').map(r => ({ id: r.id, ...r.data }));
  const openFindings = findings.filter(f => f.status !== 'Closed');
  const audits = of('ccs-audits').map(r => ({ id: r.id, status: r.status, ...r.data })).sort((a, b) => b.date.localeCompare(a.date));
  const docs = of('ccs-documents').map(r => ({ id: r.id, status: r.status, ...r.data }));
  const approved = docs.filter(d => d.status === 'approved').sort((a, b) => b.version - a.version);
  const drafts = docs.filter(d => d.status !== 'approved').sort((a, b) => b.version - a.version);

  return {
    units,
    tiles: tilePercentages(units),
    capas: { open: openCapas.length, overdue: openCapas.filter(c => c.dueDate && c.dueDate < now).length },
    findings: {
      open: openFindings.length,
      overdue: openFindings.filter(f => f.dueDate && f.dueDate < now).length,
      critical: openFindings.filter(f => f.severity === 'Critical').length,
      major: openFindings.filter(f => f.severity === 'Major').length,
      byElement: Object.fromEntries(ELEMENTS.map(e => [e.code, openFindings.filter(f => f.element === e.code).length])),
    },
    audits: { count: audits.length, latest: audits[0] ? { date: audits[0].date, scorePct: audits[0].scorePct, type: audits[0].type } : null },
    document: {
      current: approved[0] ? { id: approved[0].id, version: approved[0].version, effectiveDate: approved[0].effectiveDate } : null,
      draft: drafts[0] ? { id: drafts[0].id, version: drafts[0].version } : null,
    },
  };
}

const unitLine = (id: string, u: UnitStatus | undefined) =>
  `- ${CHECKLISTS[id]?.title ?? id}: ${u?.pct ?? 0}% of requirements met (${u?.assessed ?? 0} of ${u?.total ?? 0} assessed, ${u?.gaps ?? 0} gaps)`;

export interface CcsDoc { id: string; status: string; version: number; record_version: number; data: Row; signatures: Row[]; superseded: boolean }

/** Loads one CCS document with its signatures; null if missing. */
export async function loadDocument(q: Query, id: string): Promise<CcsDoc | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [r] = await q(`SELECT id, data, status, version FROM records WHERE id = $1 AND module_id = 'ccs-documents' AND status <> 'retired'`, [id]);
  if (!r) return null;
  const sigs = await q(`SELECT signer_name, meaning, signed_at FROM signatures WHERE record_id = $1 ORDER BY signed_at`, [id]);
  const [newer] = await q(
    `SELECT 1 FROM records WHERE module_id = 'ccs-documents' AND status = 'approved' AND (data->>'version')::int > $1 LIMIT 1`, [r.data.version]
  );
  return { id: r.id, status: r.status, version: r.data.version, record_version: r.version, data: r.data, signatures: sigs, superseded: r.status === 'approved' && !!newer };
}

const statusLabel = (d: CcsDoc) => (d.superseded ? 'Superseded' : d.status === 'approved' ? 'Approved' : 'Draft (not approved)');

/** Text of the CCS document; `only` limits it to some elements (used for the 3.2.A.1 leaf). */
function documentBlocks(d: CcsDoc, summary: Awaited<ReturnType<typeof buildSummary>>, findings: Row[], only?: string[]): Block[] {
  const x = d.data;
  const out: Block[] = [
    { text: x.title, size: 18, bold: true },
    { text: [x.site && `Site: ${x.site}`, x.product && `Product: ${x.product}${x.dosageForm ? `, ${x.dosageForm}` : ''}`, x.manufacturer && `Manufacturer: ${x.manufacturer}`].filter(Boolean).join('\n'), gap: 6 },
    { text: `Version ${d.version}   Status: ${statusLabel(d)}   Effective date: ${x.effectiveDate || 'not set'}`, bold: true, gap: 6 },
    { text: 'Electronic signatures (21 CFR 11.50)', bold: true, size: 11, gap: 12 },
    ...(d.signatures.length
      ? d.signatures.map(s => ({ text: `${s.meaning} by ${s.signer_name} on ${utc(s.signed_at)}` }))
      : [{ text: 'Not signed. This copy is a draft and is not valid for GMP use.' }]),
    { text: 'Basis', bold: true, size: 11, gap: 12 },
    { text: 'This Contamination Control Strategy follows EU GMP Annex 1 (2022) §2.3-2.6. Each section below is one of the elements listed in §2.5, with the site\'s description of its controls and the current status of the related requirement checklists in the CCS-eCTD system. Percentages count Compliant as 1 and Partial as 0.5; requirements not yet assessed count as 0.' },
  ];
  for (const e of ELEMENTS.filter(e => !only || only.includes(e.code))) {
    const open = findings.filter(f => f.element === e.code && f.status !== 'Closed');
    out.push(
      { text: `(${e.code}) ${e.title}`, bold: true, size: 12, gap: 14 },
      { text: x.narratives?.[e.code] || 'No description written for this element yet.', gap: 4 },
      { text: 'Status of related controls', bold: true, gap: 6 },
      { text: e.units.map(u => unitLine(u, summary.units[u])).join('\n') },
    );
    if (open.length) out.push({ text: `Open audit findings: ${open.map(f => `${f.severity}: ${f.description}${f.capaId ? ` (CAPA ${f.capaId})` : ''}`).join('; ')}` });
  }
  out.push(
    { text: 'Prevention mechanisms at the time of printing', bold: true, size: 11, gap: 14 },
    { text: `Open CAPAs: ${summary.capas.open} (${summary.capas.overdue} past due). Open audit findings: ${summary.findings.open} (${summary.findings.critical} critical, ${summary.findings.major} major).` },
  );
  return out;
}

export async function documentPdf(q: Query, d: CcsDoc) {
  const summary = await buildSummary(q);
  const findings = (await q(`SELECT data FROM records WHERE module_id = 'ccs-findings' AND kind = 'record' AND status <> 'retired'`)).map(r => r.data);
  const footer = `${d.data.title} v${d.version} - ${statusLabel(d)} - record ${d.id} rev ${d.record_version} - printed ${utc(new Date())}`;
  return {
    full: renderPdf(documentBlocks(d, summary, findings), { title: `${d.data.title} v${d.version}`, footer }),
    facilities: renderPdf(documentBlocks(d, summary, findings, ['ii', 'iv', 'xii', 'xiii']), { title: `${d.data.title} v${d.version}: facilities and equipment`, footer }),
  };
}

const md5 = (b: Buffer | string) => createHash('md5').update(b).digest('hex');
const xmlAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * Module 3 part of an eCTD sequence (ICH eCTD v3.2.2): the CCS as a 3.2.P.3.5 leaf and its
 * facilities sections as a 3.2.A.1 leaf, with the index.xml backbone and its MD5 file.
 * Regional Module 1 and the util/ DTD and stylesheet folders come from the publishing tool.
 */
export async function ectdPackage(q: Query, d: CcsDoc, sequence: string) {
  const { full, facilities } = await documentPdf(q, d);
  const x = d.data;
  const product = slug(`${x.product}-${x.dosageForm}-${x.manufacturer}`).slice(0, 64);
  const p35 = `m3/32-body-data/32p-drug-prod/${product}/32p3-manuf/contamination-control-strategy.pdf`;
  const a1 = `m3/32-body-data/32a-app/32a1-fac-equip/${slug(x.site || x.manufacturer).slice(0, 40) || 'site'}-ccs-facilities.pdf`;
  const attrs = `product-name="${xmlAttr(x.product)}" dosageform="${xmlAttr(x.dosageForm)}" manufacturer="${xmlAttr(x.manufacturer)}"`;
  const leaf = (id: string, href: string, data: Buffer, title: string) =>
    `<leaf ID="${id}" operation="new" checksum-type="md5" checksum="${md5(data)}" xlink:type="simple" xlink:href="${href}" application-version="PDF 1.4">\n            <title>${xmlAttr(title)}</title>\n          </leaf>`;
  const index = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE ectd:ectd SYSTEM "util/dtd/ich-ectd-3-2.dtd">
<?xml-stylesheet type="text/xsl" href="util/style/ectd-2-0.xsl"?>
<ectd:ectd xmlns:ectd="http://www.ich.org/ectd" xmlns:xlink="http://www.w3c.org/1999/xlink" dtd-version="3.2">
  <m3-quality>
    <m3-2-body-of-data>
      <m3-2-p-drug-product ${attrs}>
        <m3-2-p-3-manufacture>
          <m3-2-p-3-5-process-validation-and-or-evaluation>
          ${leaf('ccs-p35', p35, full, `${x.title} (version ${d.version})`)}
          </m3-2-p-3-5-process-validation-and-or-evaluation>
        </m3-2-p-3-manufacture>
      </m3-2-p-drug-product>
      <m3-2-a-appendices>
        <m3-2-a-1-facilities-and-equipment facility="${xmlAttr(x.site || x.manufacturer)}" ${attrs}>
          ${leaf('ccs-a1', a1, facilities, `${x.title} (version ${d.version}): facilities, utilities, maintenance and cleaning`)}
        </m3-2-a-1-facilities-and-equipment>
      </m3-2-a-appendices>
    </m3-2-body-of-data>
  </m3-quality>
</ectd:ectd>
`;
  const indexBuf = Buffer.from(index, 'utf8');
  return zip([
    { path: `${sequence}/index.xml`, data: indexBuf },
    { path: `${sequence}/index-md5.txt`, data: Buffer.from(md5(indexBuf)) },
    { path: `${sequence}/${p35}`, data: full },
    { path: `${sequence}/${a1}`, data: facilities },
  ]);
}
