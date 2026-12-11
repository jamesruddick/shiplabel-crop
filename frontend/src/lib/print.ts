import type { LayoutId } from '@/lib/label-geometry';

let sheets: { element: HTMLElement; urls: string[] } | null = null;

export function isIOS(): boolean {
  const ua = navigator.userAgent;
  return /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export async function sharePdf(pdf: Uint8Array, name: string): Promise<'shared' | 'cancelled' | 'unsupported'> {
  const file = new File([pdf as BlobPart], name, { type: 'application/pdf' });
  if (!navigator.canShare?.({ files: [file] })) return 'unsupported';
  try {
    await navigator.share({ files: [file] });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
    throw err;
  }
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
  if (isIOS() || !CSS.supports('page', 'a')) element.dataset.fit = '';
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
