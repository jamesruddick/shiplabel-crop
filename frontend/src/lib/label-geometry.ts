export type Rect = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };
export type Quarter = 0 | 90 | 180 | 270;
export type DetectMode = 'label' | 'trim' | 'page';

const PT_PER_IN = 72;
const PT_PER_MM = 72 / 25.4;

export type LayoutId = '4x6' | '4x4' | '100x150' | '100x100' | 'letter-2up' | 'a4-2up';

export type Layout = { id: LayoutId; label: string; sheet: Size; slots: Rect[] };

const inches = (w: number, h: number): Size => ({ w: w * PT_PER_IN, h: h * PT_PER_IN });
const mm = (w: number, h: number): Size => ({ w: w * PT_PER_MM, h: h * PT_PER_MM });

function single(id: LayoutId, label: string, sheet: Size): Layout {
  return { id, label, sheet, slots: [{ x: 0, y: 0, ...sheet }] };
}

function twoUp(id: LayoutId, label: string, sheet: Size): Layout {
  const inset = 0.25 * PT_PER_IN;
  const half = sheet.h / 2;
  const slot = (y: number): Rect => ({ x: inset, y: y + inset, w: sheet.w - inset * 2, h: half - inset * 2 });
  return { id, label, sheet, slots: [slot(0), slot(half)] };
}

export const LAYOUTS: Layout[] = [
  single('4x6', '4 × 6 in', inches(4, 6)),
  single('4x4', '4 × 4 in', inches(4, 4)),
  single('100x150', '100 × 150 mm', mm(100, 150)),
  single('100x100', '100 × 100 mm', mm(100, 100)),
  twoUp('letter-2up', '2 per Letter Page', inches(8.5, 11)),
  twoUp('a4-2up', '2 per A4 Page', mm(210, 297)),
];

export function layoutById(id: string): Layout {
  return LAYOUTS.find(l => l.id === id) ?? (LAYOUTS[0] as Layout);
}

export const mmToPt = (value: number): number => value * PT_PER_MM;

export type InkGrid = { cols: number; rows: number; cell: number; width: number; height: number; ink: Uint8Array };

type Pixels = { width: number; height: number; data: ArrayLike<number> };

const INK_LUMA = 200;

export function inkGrid(pixels: Pixels, cellPx: number): InkGrid {
  const size = Math.max(1, Math.round(cellPx));
  const cols = Math.ceil(pixels.width / size);
  const rows = Math.ceil(pixels.height / size);
  const ink = new Uint8Array(cols * rows);
  const { data, width, height } = pixels;
  for (let y = 0; y < height; y++) {
    const rowBase = Math.floor(y / size) * cols;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const alpha = data[i + 3] ?? 255;
      if (alpha < 128) continue;
      const luma = 0.299 * (data[i] ?? 255) + 0.587 * (data[i + 1] ?? 255) + 0.114 * (data[i + 2] ?? 255);
      if (luma < INK_LUMA) ink[rowBase + Math.floor(x / size)] = 1;
    }
  }
  return { cols, rows, cell: size, width, height, ink };
}

type Box = { r0: number; c0: number; r1: number; c1: number };

class InkIndex {
  private readonly sums: Int32Array;
  private readonly stride: number;

  constructor(readonly grid: InkGrid) {
    const { cols, rows, ink } = grid;
    this.stride = cols + 1;
    this.sums = new Int32Array((rows + 1) * this.stride);
    for (let r = 0; r < rows; r++) {
      let line = 0;
      for (let c = 0; c < cols; c++) {
        line += ink[r * cols + c] ?? 0;
        this.sums[(r + 1) * this.stride + c + 1] = (this.sums[r * this.stride + c + 1] ?? 0) + line;
      }
    }
  }

  count(b: Box): number {
    const s = this.sums;
    const w = this.stride;
    return (s[b.r1 * w + b.c1] ?? 0) - (s[b.r0 * w + b.c1] ?? 0) - (s[b.r1 * w + b.c0] ?? 0) + (s[b.r0 * w + b.c0] ?? 0);
  }

  trim(b: Box): Box | null {
    if (this.count(b) === 0) return null;
    let { r0, c0, r1, c1 } = b;
    while (this.count({ r0, c0, r1: r0 + 1, c1 }) === 0) r0++;
    while (this.count({ r0: r1 - 1, c0, r1, c1 }) === 0) r1--;
    while (this.count({ r0, c0, r1, c1: c0 + 1 }) === 0) c0++;
    while (this.count({ r0, c0: c1 - 1, r1, c1 }) === 0) c1--;
    return { r0, c0, r1, c1 };
  }

  bands(b: Box, axis: 'rows' | 'cols', gap: number): [number, number][] {
    const start = axis === 'rows' ? b.r0 : b.c0;
    const end = axis === 'rows' ? b.r1 : b.c1;
    const bands: [number, number][] = [];
    let open = -1;
    let lastInk = -1;
    for (let i = start; i < end; i++) {
      const line = axis === 'rows' ? { ...b, r0: i, r1: i + 1 } : { ...b, c0: i, c1: i + 1 };
      if (this.count(line) === 0) continue;
      if (open === -1) open = i;
      else if (i - lastInk - 1 >= gap) {
        bands.push([open, lastInk + 1]);
        open = i;
      }
      lastInk = i;
    }
    if (open !== -1) bands.push([open, lastInk + 1]);
    return bands;
  }
}

const MAX_BANDS = 12;

function boundedBands(index: InkIndex, b: Box, axis: 'rows' | 'cols', gap: number): [number, number][] {
  let g = gap;
  let bands = index.bands(b, axis, g);
  while (bands.length > MAX_BANDS) {
    g *= 2;
    bands = index.bands(b, axis, g);
  }
  return bands;
}

function candidates(index: InkIndex, gap: number): Box[] {
  const { rows, cols } = index.grid;
  const full = index.trim({ r0: 0, c0: 0, r1: rows, c1: cols });
  if (!full) return [];
  const out: Box[] = [full];
  const rowBands = boundedBands(index, full, 'rows', gap);
  for (let i = 0; i < rowBands.length; i++) {
    for (let j = i; j < rowBands.length; j++) {
      const strip = index.trim({ ...full, r0: rowBands[i]?.[0] ?? 0, r1: rowBands[j]?.[1] ?? 0 });
      if (!strip) continue;
      out.push(strip);
      const colBands = boundedBands(index, strip, 'cols', gap);
      for (let k = 0; k < colBands.length; k++) {
        for (let l = k; l < colBands.length; l++) {
          if (k === 0 && l === colBands.length - 1) continue;
          const piece = index.trim({ ...strip, c0: colBands[k]?.[0] ?? 0, c1: colBands[l]?.[1] ?? 0 });
          if (piece) out.push(piece);
        }
      }
    }
  }
  return out;
}

const aspectOf = (s: Size): number => Math.max(s.w, s.h) / Math.max(1e-6, Math.min(s.w, s.h));

function score(region: Size, page: Size, target: Size, physical: boolean): number {
  const aspectError = Math.abs(Math.log(aspectOf(region) / aspectOf(target)));
  const sizeError = physical ? Math.abs(Math.log(Math.max(region.w, region.h) / Math.max(target.w, target.h))) : 0;
  const coverage = (region.w * region.h) / (page.w * page.h);
  return aspectError * 2 + sizeError - coverage * 0.3;
}

type DetectInput = {
  grid: InkGrid;
  page: Size;
  target: Size;
  mode: DetectMode;
  margin: number;
  physical: boolean;
};

const MAX_LABELS_PER_PAGE = 4;

function overlaps(a: Box, b: Box): boolean {
  return a.r0 < b.r1 && b.r0 < a.r1 && a.c0 < b.c1 && b.c0 < a.c1;
}

export function detectCrops({ grid, page, target, mode, margin, physical }: DetectInput): Rect[] {
  const whole = { x: 0, y: 0, w: page.w, h: page.h };
  if (mode === 'page') return [whole];
  const index = new InkIndex(grid);
  const unitX = (page.w * grid.cell) / grid.width;
  const unitY = (page.h * grid.cell) / grid.height;
  const gap = Math.max(2, Math.round((Math.max(page.w, page.h) * 0.028) / Math.max(unitX, unitY)));
  const found = candidates(index, gap);
  const toRect = (b: Box): Rect => ({ x: b.c0 * unitX, y: b.r0 * unitY, w: (b.c1 - b.c0) * unitX, h: (b.r1 - b.r0) * unitY });
  const finish = (b: Box) => clampRect(expandRect(toRect(b), margin), page);
  if (found.length === 0) return [whole];
  if (mode === 'trim') return [finish(found[0] as Box)];

  const ranked = found.map(box => ({ box, score: score(toRect(box), page, target, physical) })).sort((a, b) => a.score - b.score);
  const best = ranked[0] as { box: Box; score: number };
  const area = (b: Box) => (b.r1 - b.r0) * (b.c1 - b.c0);
  const picked = [best.box];
  for (const { box, score: s } of ranked) {
    if (picked.length >= MAX_LABELS_PER_PAGE || s > best.score + 0.15) break;
    if (area(box) < area(best.box) * 0.6 || picked.some(p => overlaps(p, box))) continue;
    picked.push(box);
  }
  return picked.sort((a, b) => a.r0 - b.r0 || a.c0 - b.c0).map(finish);
}

function expandRect(r: Rect, by: number): Rect {
  return { x: r.x - by, y: r.y - by, w: r.w + by * 2, h: r.h + by * 2 };
}

const MIN_SIDE = 4;

export function clampRect(r: Rect, page: Size): Rect {
  const x = Math.min(Math.max(0, r.x), page.w - MIN_SIDE);
  const y = Math.min(Math.max(0, r.y), page.h - MIN_SIDE);
  const w = Math.max(MIN_SIDE, Math.min(r.w + Math.min(0, r.x), page.w - x));
  const h = Math.max(MIN_SIDE, Math.min(r.h + Math.min(0, r.y), page.h - y));
  return { x, y, w, h };
}

export function turn(base: Quarter, by: number): Quarter {
  return ((((base + by) % 360) + 360) % 360) as Quarter;
}

export function autoRotation(region: Size, slot: Size): Quarter {
  const portraitSlot = slot.h > slot.w * 1.02;
  const landscapeSlot = slot.w > slot.h * 1.02;
  if (portraitSlot && region.w > region.h * 1.05) return 90;
  if (landscapeSlot && region.h > region.w * 1.05) return 90;
  return 0;
}

export function rotatedSize(s: Size, rotation: Quarter): Size {
  return rotation === 90 || rotation === 270 ? { w: s.h, h: s.w } : s;
}

type PdfBox = { left: number; bottom: number; right: number; top: number };

export function viewRectToPdf(r: Rect, view: [number, number, number, number], pageRotation: Quarter): PdfBox {
  const [x0, y0, x1, y1] = view;
  const point = (u: number, v: number): [number, number] => {
    if (pageRotation === 90) return [x0 + v, y0 + u];
    if (pageRotation === 180) return [x1 - u, y0 + v];
    if (pageRotation === 270) return [x1 - v, y1 - u];
    return [x0 + u, y1 - v];
  };
  const [ax, ay] = point(r.x, r.y);
  const [bx, by] = point(r.x + r.w, r.y + r.h);
  return { left: Math.min(ax, bx), bottom: Math.min(ay, by), right: Math.max(ax, bx), top: Math.max(ay, by) };
}

type Placement = { x: number; y: number; width: number; height: number; rotateCcw: number };

export function placeInSlot(content: Size, clockwise: Quarter, slot: Rect, sheetHeight: number): Placement {
  const shown = rotatedSize(content, clockwise);
  const scale = Math.min(slot.w / shown.w, slot.h / shown.h);
  const w = content.w * scale;
  const h = content.h * scale;
  const left = slot.x + (slot.w - shown.w * scale) / 2;
  const bottom = sheetHeight - slot.y - slot.h + (slot.h - shown.h * scale) / 2;
  if (clockwise === 90) return { x: left, y: bottom + w, width: w, height: h, rotateCcw: -90 };
  if (clockwise === 180) return { x: left + w, y: bottom + h, width: w, height: h, rotateCcw: 180 };
  if (clockwise === 270) return { x: left + h, y: bottom, width: w, height: h, rotateCcw: 90 };
  return { x: left, y: bottom, width: w, height: h, rotateCcw: 0 };
}
