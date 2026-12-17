import { inflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import { openDb, type Db } from './db';
import { addUser } from './users';
import { totp } from './totp';
import { crc32 } from './zip';

const PW = 'correct horse battery';
let db: Db;
let app: ReturnType<typeof createApp>;
const secrets: Record<string, string> = {};
const code = (email: string) => {
  vi.setSystemTime(Date.now() + 30_000);
  return totp(secrets[email], Math.floor(Date.now() / 30000));
};

async function login(email: string) {
  const post = (c?: string) => app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: PW, code: c }) });
  const res = await post(secrets[email] ? code(email) : undefined);
  const cookie = res.headers.get('set-cookie')?.split(';')[0] ?? '';
  const raw = (method: string, path: string, body?: unknown) =>
    app.request(`/api${path}`, { method, headers: { cookie, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const call = async (method: string, path: string, body?: unknown) => {
    const r = await raw(method, path, body);
    return { status: r.status, json: await r.json() as any };
  };
  if (!secrets[email]) {
    secrets[email] = (await call('POST', '/auth/mfa/setup')).json.secret;
    await call('POST', '/auth/mfa/enable', { code: code(email) });
  }
  return { call, raw };
}

/** Reads the stored (uncompressed) entries of a zip built by server/zip.ts. */
function unzip(buf: Buffer) {
  const files: Record<string, Buffer> = {};
  let p = 0;
  while (buf.readUInt32LE(p) === 0x04034b50) {
    const method = buf.readUInt16LE(p + 8), crc = buf.readUInt32LE(p + 14), size = buf.readUInt32LE(p + 18), n = buf.readUInt16LE(p + 26), extra = buf.readUInt16LE(p + 28);
    const name = buf.subarray(p + 30, p + 30 + n).toString();
    const data = buf.subarray(p + 30 + n + extra, p + 30 + n + extra + size);
    files[name] = method === 8 ? inflateRawSync(data) : data;
    expect(crc32(files[name])).toBe(crc);
    p += 30 + n + extra + size;
  }
  return files;
}

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  db = await openDb('');
  app = createApp(db);
  await addUser(db, { tenant: 'Acme', email: 'ed@acme.test', name: 'Ed Editor', role: 'editor', password: PW });
  await addUser(db, { tenant: 'Acme', email: 'qa@acme.test', name: 'Quinn QA', role: 'approver', password: PW });
  await addUser(db, { tenant: 'Other', email: 'x@other.test', name: 'Xavi Other', role: 'admin', password: PW });
});

describe('completion from saved checklists', () => {
  it('starts at 0% and follows saved requirement statuses, per tenant', async () => {
    const ed = await login('ed@acme.test');
    let s = (await ed.call('GET', '/summary')).json;
    expect(s.tiles.governance.percentage).toBe(0);
    expect(s.units.environmental).toMatchObject({ pct: 0, assessed: 0, total: 7 });

    // The REV16 pages now have checklists too: Environmental Monitoring has 7 requirements.
    await ed.call('PUT', '/modules/environmental/requirements/0', { data: { status: 'Compliant', evidence: 'SOP-EM-01', owner: 'QA Micro' } });
    await ed.call('PUT', '/modules/environmental/requirements/1', { data: { status: 'Partial' } });
    await ed.call('PUT', '/modules/environmental/requirements/2', { data: { status: 'N/A' } });
    expect((await ed.call('PUT', '/modules/environmental/requirements/7', { data: { status: 'Compliant' } })).status).toBe(404);
    s = (await ed.call('GET', '/summary')).json;
    // (1 + 0.5) of 6 scored requirements
    expect(s.units.environmental).toMatchObject({ pct: 25, assessed: 3, compliant: 1, partial: 1, na: 1 });
    expect(s.tiles.monitoring.environmental).toBe(25);
    expect(s.tiles.monitoring.overall).toBe(4); // 25 averaged with five tiles at 0

    // A changed status needs a reason and is in the checklist's audit trail.
    expect((await ed.call('PUT', '/modules/environmental/requirements/1', { data: { status: 'Compliant' }, version: 1 })).status).toBe(400);
    await ed.call('PUT', '/modules/environmental/requirements/1', { data: { status: 'Compliant' }, version: 1, reason: 'Trend SOP approved' });
    expect((await ed.call('GET', '/modules/environmental/audit')).json[0]).toMatchObject({ action: 'UPDATE', reason: 'Trend SOP approved' });
    expect((await ed.call('GET', '/summary')).json.units.environmental.pct).toBe(33);

    // Assessments take no records.
    expect((await ed.call('POST', '/modules/environmental/records', { data: { date: '2026-12-01' } })).status).toBe(404);

    const other = await login('x@other.test');
    expect((await other.call('GET', '/summary')).json.units.environmental.pct).toBe(0);
  });
});

describe('CCS audit, findings and CAPAs', () => {
  it('scores an audit on the server and locks it once approved', async () => {
    const ed = await login('ed@acme.test');
    const responses = { i: { score: 3 }, ii: { score: 1, evidence: 'Airlock SOP' }, iii: { score: '' }, iv: { score: 2, score_fake: 9 } };
    const res = await ed.call('POST', '/collections/ccs-audits', { data: { date: '2026-12-10', type: 'Internal audit', scope: 'Line 1', leadAuditor: 'Ed', responses, scorePct: 100 } });
    expect(res.status).toBe(201);
    const audit = res.json[0];
    expect(audit.data).toMatchObject({ scored: 3, scorePct: 67, weakElements: ['ii'] }); // (3 + 1 + 2) / 9
    expect(Object.keys(audit.data.responses)).toHaveLength(16);
    expect((await ed.call('POST', '/collections/ccs-audits', { data: { date: '2026-12-10', type: 'Internal audit', responses: { i: { score: 4 } } } })).status).toBe(400);
    expect((await ed.call('POST', '/collections/ccs-audits', { data: { date: 'soon', type: 'Internal audit' } })).status).toBe(400);

    const qa = await login('qa@acme.test');
    expect((await qa.call('POST', `/records/${audit.id}/sign`, { meaning: 'Approved', password: PW })).status).toBe(201);
    const listed = (await ed.call('GET', '/collections/ccs-audits')).json[0];
    expect(listed).toMatchObject({ status: 'approved', signatures: [{ signer_name: 'Quinn QA', meaning: 'Approved', valid: true }] });
    expect((await ed.call('PUT', `/collections/ccs-audits/${audit.id}`, { data: audit.data, version: 1, reason: 'x' })).status).toBe(409);
    expect((await ed.call('GET', '/summary')).json.audits.latest).toMatchObject({ date: '2026-12-10', scorePct: 67 });
  });

  it('records findings with their CAPA and counts what is open or past due', async () => {
    const ed = await login('ed@acme.test');
    await ed.call('POST', '/collections/capas', { data: { id: 'CAPA-2026-001', status: 'Open', dueDate: '2020-01-01' } });
    const f = await ed.call('POST', '/collections/ccs-findings', { data: { date: '2026-12-10', element: 'ii', severity: 'Critical', description: 'Airlock interlock bypassed', owner: 'Eng', dueDate: '2020-02-01', capaId: 'CAPA-2026-001' } });
    expect(f.json[0].data).toMatchObject({ status: 'Open', element: 'ii' });
    expect((await ed.call('POST', '/collections/ccs-findings', { data: { date: '2026-12-10', element: 'xx', severity: 'Major', description: 'x' } })).status).toBe(400);
    expect((await ed.call('POST', '/collections/ccs-findings', { data: { date: '2026-12-10', element: 'i', severity: 'Major', description: '' } })).status).toBe(400);
    const s = (await ed.call('GET', '/summary')).json;
    expect(s.findings).toMatchObject({ open: 1, overdue: 1, critical: 1 });
    expect(s.findings.byElement.ii).toBe(1);
    expect(s.capas).toMatchObject({ open: 1, overdue: 1 });
  });
});

describe('CCS document and eCTD export', () => {
  const narratives = { i: 'Closed RABS filling line with unidirectional flow.', ii: 'Grade B background, airlocks with interlocks.' };
  const base = { title: 'Site CCS', site: 'Dubai Plant 1', product: 'Examplumab', dosageForm: 'Solution for injection', manufacturer: 'Acme Pharma', narratives };

  it('versions the document, prints a PDF, and exports only the current approved version', async () => {
    const ed = await login('ed@acme.test');
    const qa = await login('qa@acme.test');
    expect((await ed.call('POST', '/collections/ccs-documents', { data: { ...base, version: 2 } })).status).toBe(409);
    const v1 = (await ed.call('POST', '/collections/ccs-documents', { data: { ...base, version: 1 } })).json[0];
    expect(v1.data.narratives.xvi).toBe('');
    expect((await ed.call('PUT', `/collections/ccs-documents/${v1.id}`, { data: { ...v1.data, version: 5 }, version: 1, reason: 'x' })).status).toBe(400);

    const pdf = await ed.raw('GET', `/ccs-documents/${v1.id}/pdf`);
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get('content-type')).toBe('application/pdf');
    const text = Buffer.from(await pdf.arrayBuffer()).toString('latin1');
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('Draft \\(not approved\\)');
    expect(text).toContain('Closed RABS filling line');
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);

    expect((await ed.raw('GET', `/ccs-documents/${v1.id}/ectd`)).status).toBe(409);
    await qa.call('POST', `/records/${v1.id}/sign`, { meaning: 'Approved', password: PW });

    expect((await ed.raw('GET', `/ccs-documents/${v1.id}/ectd?sequence=12`)).status).toBe(400);
    const zipRes = await ed.raw('GET', `/ccs-documents/${v1.id}/ectd?sequence=0003`);
    expect(zipRes.status).toBe(200);
    const files = unzip(Buffer.from(await zipRes.arrayBuffer()));
    const names = Object.keys(files);
    expect(names).toContain('0003/index.xml');
    const index = files['0003/index.xml'].toString();
    expect(files['0003/index-md5.txt'].toString()).toBe(createHash('md5').update(files['0003/index.xml']).digest('hex'));
    expect(index).toContain('<m3-2-p-3-5-process-validation-and-or-evaluation>');
    expect(index).toContain('<m3-2-a-1-facilities-and-equipment facility="Dubai Plant 1"');
    const leaves = [...index.matchAll(/checksum="([0-9a-f]{32})" xlink:type="simple" xlink:href="([^"]+)"/g)];
    expect(leaves).toHaveLength(2);
    for (const [, sum, href] of leaves) {
      const file = files[`0003/${href}`];
      expect(file, href).toBeDefined();
      expect(createHash('md5').update(file).digest('hex')).toBe(sum);
    }
    expect(leaves[0][2]).toBe('m3/32-body-data/32p-drug-prod/examplumab-solution-for-injection-acme-pharma/32p3-manuf/contamination-control-strategy.pdf');
    expect(files[`0003/${leaves[0][2]}`].toString('latin1')).toContain('Approved by Quinn QA');

    // A newer approved version supersedes v1, which can then no longer be exported.
    const v2 = (await ed.call('POST', '/collections/ccs-documents', { data: { ...base, version: 2 } })).json[0];
    await qa.call('POST', `/records/${v2.id}/sign`, { meaning: 'Approved', password: PW });
    expect((await ed.raw('GET', `/ccs-documents/${v1.id}/ectd`)).status).toBe(409);
    expect((await ed.raw('GET', `/ccs-documents/${v2.id}/ectd`)).status).toBe(200);
    expect((await ed.call('GET', '/summary')).json.document.current).toMatchObject({ version: 2 });

    const other = await login('x@other.test');
    expect((await other.raw('GET', `/ccs-documents/${v2.id}/pdf`)).status).toBe(404);
  });
});
