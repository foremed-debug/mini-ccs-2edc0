// Small text-only PDF 1.4 writer (A4, Helvetica), enough for the CCS document and its eCTD leaf.

export interface Block { text: string; size?: number; bold?: boolean; gap?: number }

const W = 595, H = 842, M = 56;

/** Helvetica can only show Latin-1 here; common typographic characters get plain equivalents. */
export function pdfSafe(t: string) {
  return t
    .replace(/[–—]/g, '-').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/…/g, '...').replace(/•/g, '-').replace(/×/g, 'x').replace(/³/g, '3')
    .replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff]/g, '?');
}

const esc = (t: string) => t.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

/** Splits text into lines that fit the page width (Helvetica averages about half the font size per character). */
function wrap(text: string, size: number, bold: boolean) {
  const max = Math.floor((W - 2 * M) / (size * (bold ? 0.56 : 0.5)));
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      if (!word) continue;
      let w = word;
      while (w.length > max) { if (line) { out.push(line); line = ''; } out.push(w.slice(0, max)); w = w.slice(max); }
      if ((line + ' ' + w).trim().length > max) { out.push(line); line = w; } else line = line ? `${line} ${w}` : w;
    }
    out.push(line);
  }
  return out;
}

/** Renders blocks to a PDF. `footer` is printed on every page with the page number. */
export function renderPdf(blocks: Block[], opts: { title: string; footer: string }): Buffer {
  const pages: string[][] = [[]];
  let y = H - M;
  for (const b of blocks) {
    const size = b.size ?? 10, lead = size * 1.35;
    y -= b.gap ?? 0;
    for (const line of wrap(pdfSafe(b.text), size, !!b.bold)) {
      if (y - lead < M + 20) { pages.push([]); y = H - M; }
      y -= lead;
      if (line) pages[pages.length - 1].push(`BT /${b.bold ? 'F2' : 'F1'} ${size} Tf ${M} ${y.toFixed(1)} Td (${esc(line)}) Tj ET`);
    }
  }

  const objs: string[] = [];
  const add = (body: string) => (objs.push(body), objs.length);
  const catalog = add('');
  const pagesObj = add('');
  const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const info = add(`<< /Title (${esc(pdfSafe(opts.title))}) /Producer (CCS-eCTD Framework) >>`);
  const kids = pages.map((ops, i) => {
    const foot = `BT /F1 8 Tf ${M} 30 Td (${esc(pdfSafe(`${opts.footer}   Page ${i + 1} of ${pages.length}`))}) Tj ET`;
    const stream = [...ops, foot].join('\n');
    const content = add(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`);
    return add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${content} 0 R >>`);
  });
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map(k => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;

  let pdf = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const offsets = objs.map((body, i) => {
    const at = Buffer.byteLength(pdf, 'latin1');
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}
