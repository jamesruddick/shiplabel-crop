import { describe, expect, it } from 'vitest';
import type { Rect } from '@/lib/label-geometry';
import { DEFAULT_SETTINGS, EMPTY_ITEMS, itemRotation, itemsReducer, MAX_ITEMS } from '@/lib/label-items';
import type { LabelPage } from '@/lib/label-page';

const page = (id: string): LabelPage => ({
  id,
  file: new File([], `${id}.pdf`),
  fileName: `${id}.pdf`,
  pageNumber: 1,
  kind: 'pdf',
  size: { w: 612, h: 792 },
  view: [0, 0, 612, 792],
  pageRotation: 0,
  preview: { url: '', width: 612, height: 792 },
  grid: { cols: 1, rows: 1, cell: 1, width: 1, height: 1, ink: new Uint8Array(1) },
});

const crop = (x: number): Rect => ({ x, y: 0, w: 288, h: 432 });

const withTwoPages = () => {
  let state = itemsReducer(EMPTY_ITEMS, { type: 'add', page: page('a'), crops: [crop(0)] });
  state = itemsReducer(state, { type: 'add', page: page('b'), crops: [crop(10), crop(20)] });
  return state;
};

describe('label items', () => {
  it('adds one item per detected crop, in page order', () => {
    const state = withTwoPages();
    expect(state.pages.map(p => p.id)).toEqual(['a', 'b']);
    expect(state.items.map(i => [i.pageId, i.crop.x])).toEqual([
      ['a', 0],
      ['b', 10],
      ['b', 20],
    ]);
    expect(new Set(state.items.map(i => i.id)).size).toBe(3);
  });

  it('re-detects untouched pages and keeps pages the user edited', () => {
    let state = withTwoPages();
    const first = state.items[0]?.id ?? '';
    state = itemsReducer(state, { type: 'crop', id: first, crop: crop(5) });
    state = itemsReducer(state, { type: 'redetect', detect: () => [crop(99)] });
    expect(state.items.map(i => i.crop.x)).toEqual([5, 99]);
  });

  it('reset restores the detected crop and unlocks the page for re-detection', () => {
    let state = withTwoPages();
    const first = state.items[0]?.id ?? '';
    state = itemsReducer(state, { type: 'crop', id: first, crop: crop(5) });
    state = itemsReducer(state, { type: 'rotate', id: first, by: 1 });
    state = itemsReducer(state, { type: 'reset', id: first });
    expect(state.items[0]).toMatchObject({ crop: crop(0), turns: 0, edited: false });
    state = itemsReducer(state, { type: 'redetect', detect: () => [crop(42)] });
    expect(state.items[0]?.crop.x).toBe(42);
  });

  it('rotates in quarter turns both ways', () => {
    let state = withTwoPages();
    const first = state.items[0]?.id ?? '';
    state = itemsReducer(state, { type: 'rotate', id: first, by: -1 });
    expect(state.items[0]?.turns).toBe(3);
    expect(itemRotation(state.items[0] as (typeof state.items)[number], DEFAULT_SETTINGS)).toBe(270);
  });

  it('duplicates next to the source and stops at the item cap', () => {
    let state = withTwoPages();
    const first = state.items[0]?.id ?? '';
    state = itemsReducer(state, { type: 'duplicate', id: first });
    expect(state.items.map(i => i.pageId)).toEqual(['a', 'a', 'b', 'b']);
    for (let i = 0; i < MAX_ITEMS; i++) state = itemsReducer(state, { type: 'duplicate', id: first });
    expect(state.items).toHaveLength(MAX_ITEMS);
  });

  it('drops a page with its last item and locks its remaining siblings', () => {
    let state = withTwoPages();
    state = itemsReducer(state, { type: 'remove', id: state.items[0]?.id ?? '' });
    expect(state.pages.map(p => p.id)).toEqual(['b']);
    state = itemsReducer(state, { type: 'remove', id: state.items[0]?.id ?? '' });
    expect(state.items).toHaveLength(1);
    expect(state.items[0]?.edited).toBe(true);
    state = itemsReducer(state, { type: 'redetect', detect: () => [crop(1), crop(2)] });
    expect(state.items.map(i => i.crop.x)).toEqual([20]);
  });

  it('clears everything', () => {
    expect(itemsReducer(withTwoPages(), { type: 'clear' })).toEqual(EMPTY_ITEMS);
  });
});
