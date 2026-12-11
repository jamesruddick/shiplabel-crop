import { autoRotation, type DetectMode, detectCrops, type LayoutId, layoutById, mmToPt, type Quarter, type Rect, turn } from '@/lib/label-geometry';
import type { LabelPage } from '@/lib/label-page';

export type OutputFormat = 'pdf' | 'png';

export type Settings = { layout: LayoutId; detect: DetectMode; margin: number; format: OutputFormat };

export const DEFAULT_SETTINGS: Settings = { layout: '4x6', detect: 'label', margin: 2, format: 'pdf' };

export type CropItem = { id: string; pageId: string; crop: Rect; detected: Rect; turns: number; edited: boolean };

type ItemsState = { pages: LabelPage[]; items: CropItem[] };

export const EMPTY_ITEMS: ItemsState = { pages: [], items: [] };

const IMAGE_ASSUMED_LONG_SIDE_PT = 432;

type DetectablePage = Pick<LabelPage, 'grid' | 'size' | 'kind'>;

export function cropsFor(page: DetectablePage, settings: Settings): Rect[] {
  const slot = layoutById(settings.layout).slots[0] ?? { w: 288, h: 432 };
  const physical = page.kind === 'pdf';
  const unitsPerPt = physical ? 1 : Math.max(page.size.w, page.size.h) / IMAGE_ASSUMED_LONG_SIDE_PT;
  return detectCrops({
    grid: page.grid,
    page: page.size,
    target: { w: slot.w, h: slot.h },
    mode: settings.detect,
    margin: mmToPt(settings.margin) * unitsPerPt,
    physical,
  });
}

export function itemRotation(item: CropItem, settings: Settings): Quarter {
  const slot = layoutById(settings.layout).slots[0] ?? { w: 288, h: 432 };
  return turn(autoRotation(item.crop, slot), item.turns * 90);
}

export const MAX_ITEMS = 800;

let nextId = 0;
const newItem = (pageId: string, crop: Rect, edited = false): CropItem => ({ id: `c${nextId++}`, pageId, crop, detected: crop, turns: 0, edited });

export type ItemsAction =
  | { type: 'add'; page: LabelPage; crops: Rect[] }
  | { type: 'crop'; id: string; crop: Rect }
  | { type: 'rotate'; id: string; by: 1 | -1 }
  | { type: 'reset'; id: string }
  | { type: 'duplicate'; id: string }
  | { type: 'remove'; id: string }
  | { type: 'redetect'; detect: (page: LabelPage) => Rect[] }
  | { type: 'clear' };

function update(state: ItemsState, id: string, change: (item: CropItem) => CropItem): ItemsState {
  return { ...state, items: state.items.map(item => (item.id === id ? change(item) : item)) };
}

export function itemsReducer(state: ItemsState, action: ItemsAction): ItemsState {
  switch (action.type) {
    case 'add':
      return { pages: [...state.pages, action.page], items: [...state.items, ...action.crops.map(crop => newItem(action.page.id, crop))] };
    case 'crop':
      return update(state, action.id, item => ({ ...item, crop: action.crop, edited: true }));
    case 'rotate':
      return update(state, action.id, item => ({ ...item, turns: (item.turns + action.by + 4) % 4, edited: true }));
    case 'reset':
      return update(state, action.id, item => ({ ...item, crop: item.detected, turns: 0, edited: false }));
    case 'duplicate': {
      const at = state.items.findIndex(item => item.id === action.id);
      const source = state.items[at];
      if (!source || state.items.length >= MAX_ITEMS) return state;
      const copy = { ...newItem(source.pageId, source.crop, true), detected: source.detected, turns: source.turns };
      return { ...state, items: [...state.items.slice(0, at + 1), copy, ...state.items.slice(at + 1)] };
    }
    case 'remove': {
      const removed = state.items.find(item => item.id === action.id);
      const items = state.items.filter(item => item.id !== action.id).map(item => (item.pageId === removed?.pageId ? { ...item, edited: true } : item));
      const used = new Set(items.map(item => item.pageId));
      return { pages: state.pages.filter(page => used.has(page.id)), items };
    }
    case 'redetect': {
      const locked = new Set(state.items.filter(item => item.edited).map(item => item.pageId));
      const items: CropItem[] = [];
      for (const page of state.pages) {
        const current = state.items.filter(item => item.pageId === page.id);
        if (locked.has(page.id)) items.push(...current);
        else items.push(...action.detect(page).map(crop => newItem(page.id, crop)));
      }
      return { ...state, items };
    }
    case 'clear':
      return EMPTY_ITEMS;
  }
}
