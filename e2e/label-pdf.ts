function pdf(pages: string[]): Buffer {
  const objects: string[] = ['<< /Type /Catalog /Pages 2 0 R >>', ''];
  const kids: string[] = [];
  for (const content of pages) {
    const pageId = objects.length + 1;
    kids.push(`${pageId} 0 R`);
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> /Contents ${pageId + 1} 0 R >>`);
    objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;

  let body = '%PDF-1.4\n';
  const offsets = objects.map((object, i) => {
    const at = body.length;
    body += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return at;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, 'latin1');
}

const label = (x: number, y: number, w: number, h: number) =>
  `4 w ${x} ${y} ${w} ${h} re S ${x + 20} ${y + h - 60} ${w * 0.6} 24 re f ${x + 20} ${y + 30} ${w - 40} 80 re f`;

const instructions = Array.from({ length: 10 }, (_, i) => `36 ${60 + i * 22} 540 8 re f`).join(' ');

export const LETTER_LABELS_PDF = pdf([`0 g ${label(40, 336, 288, 432)} ${instructions}`, `0 g ${label(90, 424, 432, 288)} ${label(90, 74, 432, 288)}`]);
