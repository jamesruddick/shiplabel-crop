import type { PDFDocument as PdfLibDocument } from 'pdf-lib';
import { canvasBlob, context2d, createCanvas, releaseCanvas } from '@/lib/canvas';
import { type Layout, placeInSlot, type Quarter, type Rect, rotatedSize, turn, viewRectToPdf } from '@/lib/label-geometry';
import type { LabelPage } from '@/lib/label-sources';
import { loadPdfLib, openPdf } from '@/lib/pdfjs';
import { zipStore } from '@/lib/zip';

type OutputItem = { page: LabelPage; crop: Rect; rotation: Quarter };

const RASTER_LONG_SIDE = 2400;
const PNG_DPI = 300;

export function drawCrop(canvas: HTMLCanvasElement, source: CanvasImageSource, crop: Rect, rotation: Quarter): void {
  const ctx = context2d(canvas);
  const sideways = rotation === 90 || rotation === 270;
  const dw = sideways ? canvas.height : canvas.width;
  const dh = sideways ? canvas.width : canvas.height;
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (rotation === 90) ctx.translate(canvas.width, 0);
  if (rotation === 180) ctx.translate(canvas.width, canvas.height);
  if (rotation === 270) ctx.translate(0, canvas.height);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(source, crop.x, crop.y, crop.w, crop.h, 0, 0, dw, dh);
  ctx.restore();
}

function rasterSize(crop: Rect, rotation: Quarter, limit: number) {
  const scale = Math.min(1, limit / Math.max(crop.w, crop.h));
  return rotatedSize({ w: crop.w * scale, h: crop.h * scale }, rotation);
}

async function rasterFromImage(item: OutputItem): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(item.page.file);
  const size = rasterSize(item.crop, item.rotation, RASTER_LONG_SIDE);
  const canvas = createCanvas(size.w, size.h);
  drawCrop(canvas, bitmap, item.crop, item.rotation);
  bitmap.close();
  return canvas;
}

async function rasterFromPdf(item: OutputItem): Promise<HTMLCanvasElement> {
  const pdf = await openPdf(new Uint8Array(await item.page.file.arrayBuffer()));
  try {
    const page = await pdf.getPage(item.page.pageNumber);
    const scale = Math.min(RASTER_LONG_SIDE / Math.max(item.crop.w, item.crop.h), 6);
    const viewport = page.getViewport({ scale, offsetX: -item.crop.x * scale, offsetY: -item.crop.y * scale });
    const region = createCanvas(item.crop.w * scale, item.crop.h * scale);
    await page.render({ canvas: region, viewport }).promise;
    const size = rotatedSize({ w: region.width, h: region.height }, item.rotation);
    const canvas = createCanvas(size.w, size.h);
    drawCrop(canvas, region, { x: 0, y: 0, w: region.width, h: region.height }, item.rotation);
    releaseCanvas(region);
    return canvas;
  } finally {
    await pdf.loadingTask.destroy();
  }
}

export async function buildPdf(items: OutputItem[], layout: Layout): Promise<Uint8Array> {
  const { PDFDocument, degrees } = await loadPdfLib();
  const out = await PDFDocument.create();
  out.setProducer('ShipLabel Crop');
  out.setCreator('ShipLabel Crop');
  const sources = new Map<File, Promise<PdfLibDocument | null>>();
  const sourceFor = (file: File) => {
    let doc = sources.get(file);
    if (!doc) {
      doc = file.arrayBuffer().then(
        bytes => PDFDocument.load(bytes, { updateMetadata: false }).catch(() => null),
        () => null,
      );
      sources.set(file, doc);
    }
    return doc;
  };

  const perSheet = layout.slots.length;
  for (let start = 0; start < items.length; start += perSheet) {
    const sheet = out.addPage([layout.sheet.w, layout.sheet.h]);
    for (const [i, item] of items.slice(start, start + perSheet).entries()) {
      const slot = layout.slots[i];
      if (!slot) continue;
      const source = item.page.kind === 'pdf' ? await sourceFor(item.page.file) : null;
      if (source) {
        const box = viewRectToPdf(item.crop, item.page.view, item.page.pageRotation);
        const embedded = await out.embedPage(source.getPage(item.page.pageNumber - 1), box).catch(() => null);
        if (embedded) {
          const clockwise = turn(item.page.pageRotation, item.rotation);
          const place = placeInSlot({ w: box.right - box.left, h: box.top - box.bottom }, clockwise, slot, layout.sheet.h);
          sheet.drawPage(embedded, { x: place.x, y: place.y, width: place.width, height: place.height, rotate: degrees(place.rotateCcw) });
          continue;
        }
      }
      const canvas = item.page.kind === 'pdf' ? await rasterFromPdf(item) : await rasterFromImage(item);
      const png = await out.embedPng(new Uint8Array(await (await canvasBlob(canvas, 'image/png')).arrayBuffer()));
      const place = placeInSlot({ w: canvas.width, h: canvas.height }, 0, slot, layout.sheet.h);
      sheet.drawImage(png, { x: place.x, y: place.y, width: place.width, height: place.height });
      releaseCanvas(canvas);
    }
  }
  return out.save({ useObjectStreams: false });
}

export async function pdfToPngs(bytes: Uint8Array): Promise<Uint8Array[]> {
  const pdf = await openPdf(bytes.slice());
  try {
    const pngs: Uint8Array[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const viewport = page.getViewport({ scale: PNG_DPI / 72 });
      const canvas = createCanvas(viewport.width, viewport.height);
      await page.render({ canvas, viewport }).promise;
      pngs.push(new Uint8Array(await (await canvasBlob(canvas, 'image/png')).arrayBuffer()));
      releaseCanvas(canvas);
      page.cleanup();
    }
    return pngs;
  } finally {
    await pdf.loadingTask.destroy();
  }
}

export function pngBundle(pngs: Uint8Array[], baseName: string): { data: Uint8Array; name: string; type: string } {
  if (pngs.length === 1 && pngs[0]) return { data: pngs[0], name: `${baseName}.png`, type: 'image/png' };
  const width = String(pngs.length).length;
  const entries = pngs.map((data, i) => ({ name: `${baseName}-${String(i + 1).padStart(width, '0')}.png`, data }));
  return { data: zipStore(entries), name: `${baseName}.zip`, type: 'application/zip' };
}

export function saveFile(data: Uint8Array, name: string, type: string): void {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
