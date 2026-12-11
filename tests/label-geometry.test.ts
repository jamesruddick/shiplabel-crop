import { describe, expect, it } from 'vitest';
import { autoRotation, clampRect, detectCrops, type InkGrid, inkGrid, LAYOUTS, layoutById, placeInSlot, type Rect, viewRectToPdf } from '@/lib/label-geometry';

const LETTER = { w: 612, h: 792 };
const FOUR_BY_SIX = { w: 288, h: 432 };
const CELL = 4;

function grid(page: { w: number; h: number }, paint: (fill: (r: Rect) => void, outline: (r: Rect) => void) => void): InkGrid {
  const cols = Math.ceil(page.w / CELL);
  const rows = Math.ceil(page.h / CELL);
  const ink = new Uint8Array(cols * rows);
  const fill = (r: Rect) => {
    for (let y = Math.floor(r.y / CELL); y < Math.ceil((r.y + r.h) / CELL); y++) {
      for (let x = Math.floor(r.x / CELL); x < Math.ceil((r.x + r.w) / CELL); x++) ink[y * cols + x] = 1;
    }
  };
  const outline = (r: Rect) => {
    fill({ x: r.x, y: r.y, w: r.w, h: 2 });
    fill({ x: r.x, y: r.y + r.h - 2, w: r.w, h: 2 });
    fill({ x: r.x, y: r.y, w: 2, h: r.h });
    fill({ x: r.x + r.w - 2, y: r.y, w: 2, h: r.h });
  };
  paint(fill, outline);
  return { cols, rows, cell: CELL, width: page.w, height: page.h, ink };
}

const detect = (g: InkGrid, mode: 'label' | 'trim' | 'page' = 'label', margin = 0) =>
  detectCrops({ grid: g, page: LETTER, target: FOUR_BY_SIX, mode, margin, physical: true });

const near = (a: Rect, b: Rect, tolerance = CELL * 1.5) => {
  for (const key of ['x', 'y', 'w', 'h'] as const) expect(Math.abs(a[key] - b[key]), key).toBeLessThanOrEqual(tolerance);
};

describe('label detection', () => {
  it('finds a 4x6 label on the top half of a letter page and skips the instructions below', () => {
    const label = { x: 40, y: 24, w: 288, h: 432 };
    const g = grid(LETTER, (fill, outline) => {
      outline(label);
      fill({ x: 60, y: 60, w: 200, h: 20 });
      for (let y = 520; y < 760; y += 20) fill({ x: 36, y, w: 540, h: 8 });
    });
    const crops = detect(g);
    expect(crops).toHaveLength(1);
    near(crops[0] as Rect, label);
  });

  it('keeps a borderless label whole even when its blocks are separated by white space', () => {
    const g = grid(LETTER, fill => {
      fill({ x: 40, y: 24, w: 288, h: 100 });
      fill({ x: 40, y: 164, w: 288, h: 120 });
      fill({ x: 40, y: 330, w: 288, h: 126 });
      for (let y = 560; y < 760; y += 24) fill({ x: 36, y, w: 540, h: 8 });
    });
    const crops = detect(g);
    expect(crops).toHaveLength(1);
    near(crops[0] as Rect, { x: 40, y: 24, w: 288, h: 432 });
  });

  it('splits a page with two stacked labels into two crops, top first', () => {
    const top = { x: 90, y: 40, w: 432, h: 288 };
    const bottom = { x: 90, y: 430, w: 432, h: 288 };
    const g = grid(LETTER, (fill, outline) => {
      outline(top);
      outline(bottom);
      fill({ x: 120, y: 80, w: 100, h: 30 });
      fill({ x: 120, y: 470, w: 100, h: 30 });
    });
    const crops = detect(g);
    expect(crops).toHaveLength(2);
    near(crops[0] as Rect, top);
    near(crops[1] as Rect, bottom);
  });

  it('trims to all content in trim mode and returns the page in page mode', () => {
    const g = grid(LETTER, fill => {
      fill({ x: 100, y: 100, w: 40, h: 40 });
      fill({ x: 400, y: 600, w: 40, h: 40 });
    });
    near(detect(g, 'trim')[0] as Rect, { x: 100, y: 100, w: 340, h: 540 });
    expect(detect(g, 'page')).toEqual([{ x: 0, y: 0, ...LETTER }]);
  });

  it('adds the safety margin without leaving the page', () => {
    const g = grid(LETTER, (_, outline) => outline({ x: 0, y: 0, w: 288, h: 432 }));
    const [crop] = detect(g, 'label', 10);
    expect(crop?.x).toBe(0);
    expect(crop?.y).toBe(0);
    near(crop as Rect, { x: 0, y: 0, w: 298, h: 442 });
  });

  it('maps cells back to page units when the grid does not divide the preview evenly', () => {
    const preview = { width: 1200 * (612 / 792), height: 1200 };
    const cell = 5;
    const cols = Math.ceil(preview.width / cell);
    const rows = Math.ceil(preview.height / cell);
    const ink = new Uint8Array(cols * rows);
    const scale = preview.height / LETTER.h;
    const label = { x: 300, y: 330, w: 288, h: 432 };
    for (let r = Math.floor((label.y * scale) / cell); r < Math.ceil(((label.y + label.h) * scale) / cell); r++) {
      for (let c = Math.floor((label.x * scale) / cell); c < Math.ceil(((label.x + label.w) * scale) / cell); c++) ink[r * cols + c] = 1;
    }
    const [crop] = detect({ cols, rows, cell, width: preview.width, height: preview.height, ink });
    near(crop as Rect, label, (2 * cell) / scale);
  });

  it('falls back to the whole page when the page is blank', () => {
    expect(detect(grid(LETTER, () => {}))).toEqual([{ x: 0, y: 0, ...LETTER }]);
  });
});

describe('ink grid', () => {
  it('marks only cells with dark, opaque pixels', () => {
    const width = 8;
    const height = 4;
    const data = new Uint8ClampedArray(width * height * 4).fill(255);
    const paint = (x: number, y: number, value: number, alpha = 255) => data.set([value, value, value, alpha], (y * width + x) * 4);
    paint(1, 1, 0);
    paint(6, 2, 0, 0);
    paint(5, 3, 230);
    const g = inkGrid({ width, height, data }, 4);
    expect([g.cols, g.rows]).toEqual([2, 1]);
    expect([...g.ink]).toEqual([1, 0]);
  });
});

describe('page coordinates', () => {
  const view: [number, number, number, number] = [0, 0, 612, 792];

  it('maps a view rectangle to PDF space on an unrotated page', () => {
    expect(viewRectToPdf({ x: 0, y: 0, w: 288, h: 432 }, view, 0)).toEqual({ left: 0, bottom: 360, right: 288, top: 792 });
  });

  it('maps through each page rotation', () => {
    const r = { x: 10, y: 20, w: 100, h: 50 };
    expect(viewRectToPdf(r, view, 90)).toEqual({ left: 20, bottom: 10, right: 70, top: 110 });
    expect(viewRectToPdf(r, view, 180)).toEqual({ left: 502, bottom: 20, right: 602, top: 70 });
    expect(viewRectToPdf(r, view, 270)).toEqual({ left: 542, bottom: 682, right: 592, top: 782 });
  });

  it('honours a media box that does not start at the origin', () => {
    expect(viewRectToPdf({ x: 0, y: 0, w: 10, h: 10 }, [50, 100, 662, 892], 0)).toEqual({ left: 50, bottom: 882, right: 60, top: 892 });
  });
});

describe('placement', () => {
  const slot = { x: 0, y: 0, ...FOUR_BY_SIX };

  it('fills a matching slot exactly', () => {
    expect(placeInSlot(FOUR_BY_SIX, 0, slot, 432)).toEqual({ x: 0, y: 0, width: 288, height: 432, rotateCcw: 0 });
  });

  it('turns a landscape label clockwise into a portrait slot', () => {
    expect(placeInSlot({ w: 432, h: 288 }, 90, slot, 432)).toEqual({ x: 0, y: 432, width: 432, height: 288, rotateCcw: -90 });
    expect(placeInSlot({ w: 432, h: 288 }, 270, slot, 432)).toEqual({ x: 288, y: 0, width: 432, height: 288, rotateCcw: 90 });
    expect(placeInSlot(FOUR_BY_SIX, 180, slot, 432)).toEqual({ x: 288, y: 432, width: 288, height: 432, rotateCcw: 180 });
  });

  it('centres and scales without distorting', () => {
    const p = placeInSlot({ w: 100, h: 100 }, 0, slot, 432);
    expect(p.width).toBeCloseTo(288);
    expect(p.height).toBeCloseTo(288);
    expect(p.y).toBeCloseTo(72);
  });

  it('measures slots from the top of the sheet', () => {
    const letter = layoutById('letter-2up');
    const [first, second] = letter.slots;
    const a = placeInSlot({ w: 432, h: 288 }, 0, first as Rect, letter.sheet.h);
    const b = placeInSlot({ w: 432, h: 288 }, 0, second as Rect, letter.sheet.h);
    expect(a.y).toBeGreaterThan(b.y);
  });

  it('rotates only when the label and slot orientations disagree', () => {
    expect(autoRotation({ w: 432, h: 288 }, FOUR_BY_SIX)).toBe(90);
    expect(autoRotation(FOUR_BY_SIX, FOUR_BY_SIX)).toBe(0);
    expect(autoRotation(FOUR_BY_SIX, { w: 540, h: 324 })).toBe(90);
    expect(autoRotation({ w: 432, h: 288 }, { w: 288, h: 288 })).toBe(0);
  });

  it('keeps every layout slot inside its sheet', () => {
    for (const layout of LAYOUTS) {
      for (const s of layout.slots) {
        expect(s.x + s.w).toBeLessThanOrEqual(layout.sheet.w + 1e-9);
        expect(s.y + s.h).toBeLessThanOrEqual(layout.sheet.h + 1e-9);
      }
    }
  });

  it('clamps a crop to the page', () => {
    expect(clampRect({ x: -10, y: -10, w: 50, h: 50 }, LETTER)).toEqual({ x: 0, y: 0, w: 40, h: 40 });
    expect(clampRect({ x: 600, y: 780, w: 50, h: 50 }, LETTER)).toEqual({ x: 600, y: 780, w: 12, h: 12 });
  });
});
