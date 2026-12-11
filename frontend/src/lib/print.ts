import type { LayoutId } from '@/lib/label-geometry';

let sheets: { element: HTMLElement; urls: string[] } | null = null;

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
