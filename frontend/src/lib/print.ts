import type { LayoutId } from '@/lib/label-geometry';

let sheets: { element: HTMLElement; urls: string[] } | null = null;

function ignoresPageSize(): boolean {
  const ua = navigator.userAgent;
  const iOS = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  return iOS || !CSS.supports('page', 'a');
}

export function releasePrintSheets(): void {
  if (!sheets) return;
  sheets.element.remove();
  for (const url of sheets.urls) URL.revokeObjectURL(url);
  sheets = null;
}

export async function printSheets(pngs: Uint8Array[], layout: LayoutId): Promise<void> {
  releasePrintSheets();
  const element = document.createElement('div');
  element.className = 'print-sheets';
  element.dataset.sheet = layout;
  if (ignoresPageSize()) element.dataset.fit = '';
  element.setAttribute('aria-hidden', 'true');
  const urls = pngs.map(png => URL.createObjectURL(new Blob([png as BlobPart], { type: 'image/png' })));
  sheets = { element, urls };
  const images = urls.map(url => {
    const img = document.createElement('img');
    img.alt = '';
    img.src = url;
    element.appendChild(img);
    return img;
  });
  document.body.appendChild(element);
  await Promise.all(images.map(img => img.decode()));
  window.print();
}
