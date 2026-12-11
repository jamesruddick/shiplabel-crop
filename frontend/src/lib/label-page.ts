import type { InkGrid, Quarter, Size } from '@/lib/label-geometry';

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
