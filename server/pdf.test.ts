import { expect, it } from 'vitest';
import { pdfSafe, renderPdf } from './pdf';
import { crc32, zip } from './zip';

it('writes a PDF whose cross-reference offsets point at its objects', () => {
  const pdf = renderPdf(Array.from({ length: 120 }, (_, i) => ({ text: `Line ${i} (with brackets) and § µ – ≥ text` })), { title: 'T', footer: 'F' }).toString('latin1');
  expect(pdf).toMatch(/\/Count 3 /);
  const xref = Number(pdf.match(/startxref\n(\d+)/)![1]);
  expect(pdf.slice(xref, xref + 4)).toBe('xref');
  const offsets = [...pdf.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map(m => Number(m[1]));
  offsets.forEach((o, i) => expect(pdf.slice(o, o + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`));
  expect(pdf).toContain('\\(with brackets\\)');
  expect(pdfSafe('≥ 10 – Pa ✓')).toBe('>= 10 - Pa ?');
});

it('zips with the standard CRC-32', () => {
  expect(crc32(Buffer.from('123456789'))).toBe(0xcbf43926);
  const z = zip([{ path: 'a/b.txt', data: Buffer.from('hi') }]);
  expect(z.readUInt32LE(0)).toBe(0x04034b50);
  expect(z.readUInt32LE(z.length - 22)).toBe(0x06054b50);
});
