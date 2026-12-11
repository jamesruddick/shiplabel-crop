import { canvasBlob, context2d, createCanvas, releaseCanvas } from '@/lib/canvas';
import { type InkGrid, inkGrid, type Quarter, type Size } from '@/lib/label-geometry';
import { isPasswordError, openPdf } from '@/lib/pdfjs';

export const LIMITS = { files: 50, pages: 200, fileBytes: 50 * 1024 * 1024 } as const;

const PREVIEW_LONG_SIDE = 1200;
const GRID_CELLS_LONG_SIDE = 240;

export type LabelPage = {
  id: string;
  file: File;
  fileName: string;
  pageNumber: number;
  kind: 'pdf' | 'image';
  size: Size;
  view: [number, number, number, number];
  pageRotation: Quarter;
  preview: { url: string; width: number; height: number };
  grid: InkGrid;
};

export class SourceError extends Error {}

let nextId = 0;

const IMAGE_TYPES = /^image\/(png|jpeg|webp|gif|bmp)$/;
const IMAGE_EXTENSIONS = /\.(png|jpe?g|webp|gif|bmp)$/i;

function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

export function isSupported(file: File): boolean {
  return isPdf(file) || IMAGE_TYPES.test(file.type) || (file.type === '' && IMAGE_EXTENSIONS.test(file.name));
}

async function snapshot(canvas: HTMLCanvasElement): Promise<Pick<LabelPage, 'preview' | 'grid'>> {
  const ctx = context2d(canvas);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const grid = inkGrid(pixels, Math.max(canvas.width, canvas.height) / GRID_CELLS_LONG_SIDE);
  const blob = await canvasBlob(canvas, 'image/jpeg', 0.88);
  return { grid, preview: { url: URL.createObjectURL(blob), width: canvas.width, height: canvas.height } };
}

function previewScale(size: Size): number {
  return Math.min(PREVIEW_LONG_SIDE / Math.max(size.w, size.h), 4);
}

type ReadResult = { read: number; total: number };

async function readPdf(file: File, budget: number, onPage: (page: LabelPage) => void): Promise<ReadResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let pdf: Awaited<ReturnType<typeof openPdf>>;
  try {
    pdf = await openPdf(bytes);
  } catch (err) {
    throw new SourceError(isPasswordError(err) ? `${file.name} is password protected.` : `${file.name} could not be read as a PDF.`);
  }
  try {
    const count = Math.min(pdf.numPages, budget);
    for (let n = 1; n <= count; n++) {
      const page = await pdf.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: previewScale({ w: base.width, h: base.height }) });
      const canvas = createCanvas(viewport.width, viewport.height);
      await page.render({ canvas, viewport }).promise;
      const shot = await snapshot(canvas);
      releaseCanvas(canvas);
      const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] = page.view;
      onPage({
        id: `p${nextId++}`,
        file,
        fileName: file.name,
        pageNumber: n,
        kind: 'pdf',
        size: { w: base.width, h: base.height },
        view: [x0, y0, x1, y1],
        pageRotation: (((page.rotate % 360) + 360) % 360) as Quarter,
        ...shot,
      });
      page.cleanup();
    }
    return { read: count, total: pdf.numPages };
  } finally {
    await pdf.loadingTask.destroy();
  }
}

async function readImage(file: File, onPage: (page: LabelPage) => void): Promise<ReadResult> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new SourceError(`${file.name} could not be read as an image.`);
  }
  const size = { w: bitmap.width, h: bitmap.height };
  const scale = Math.min(1, PREVIEW_LONG_SIDE / Math.max(size.w, size.h));
  const canvas = createCanvas(size.w * scale, size.h * scale);
  const ctx = context2d(canvas);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const shot = await snapshot(canvas);
  releaseCanvas(canvas);
  onPage({
    id: `p${nextId++}`,
    file,
    fileName: file.name,
    pageNumber: 1,
    kind: 'image',
    size,
    view: [0, 0, size.w, size.h],
    pageRotation: 0,
    ...shot,
  });
  return { read: 1, total: 1 };
}

export async function readSource(file: File, budget: number, onPage: (page: LabelPage) => void): Promise<ReadResult> {
  if (file.size > LIMITS.fileBytes) throw new SourceError(`${file.name} is larger than ${LIMITS.fileBytes / 1024 / 1024} MB.`);
  return isPdf(file) ? readPdf(file, budget, onPage) : readImage(file, onPage);
}

export function releasePage(page: LabelPage): void {
  URL.revokeObjectURL(page.preview.url);
}
