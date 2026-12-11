import { memo, useEffect, useRef } from 'react';
import { context2d, createCanvas, releaseCanvas } from '@/lib/canvas';
import { placeInSlot, type Quarter, type Rect, rotatedSize, type Size } from '@/lib/label-geometry';
import { drawCrop } from '@/lib/label-output';
import type { LabelPage } from '@/lib/label-sources';

const PREVIEW_LONG_SIDE = 480;

const images = new Map<string, Promise<HTMLImageElement>>();

function loadPreview(url: string): Promise<HTMLImageElement> {
  let image = images.get(url);
  if (!image) {
    const img = new Image();
    img.src = url;
    image = img.decode().then(() => img);
    images.set(url, image);
    image.catch(() => images.delete(url));
  }
  return image;
}

export function forgetPreview(url: string): void {
  images.delete(url);
}

type Props = { page: LabelPage; crop: Rect; rotation: Quarter; slot: Size; label: string };

export const ResultPreview = memo(function ResultPreview({ page, crop, rotation, slot, label }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scale = PREVIEW_LONG_SIDE / Math.max(slot.w, slot.h);
  const width = Math.round(slot.w * scale);
  const height = Math.round(slot.h * scale);

  useEffect(() => {
    let live = true;
    loadPreview(page.preview.url).then(
      img => {
        const canvas = ref.current;
        if (!live || !canvas) return;
        const s = page.preview.width / page.size.w;
        const source = { x: crop.x * s, y: crop.y * s, w: crop.w * s, h: crop.h * s };
        const place = placeInSlot(rotatedSize(crop, rotation), 0, { x: 0, y: 0, w: width, h: height }, height);
        const piece = createCanvas(place.width, place.height);
        drawCrop(piece, img, source, rotation);
        const ctx = context2d(canvas);
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(piece, place.x, height - place.y - place.height);
        releaseCanvas(piece);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [page, crop, rotation, width, height]);

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      role="img"
      aria-label={label}
      className="block h-auto w-full rounded-md bg-white shadow-[0_1px_3px_rgb(15_23_42/0.15)] ring-1 ring-slate-900/15 dark:ring-white/20"
    />
  );
});
