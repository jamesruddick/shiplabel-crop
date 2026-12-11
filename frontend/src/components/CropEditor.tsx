import { type KeyboardEvent, type PointerEvent, useEffect, useId, useRef } from 'react';
import { clampRect, type Rect } from '@/lib/label-geometry';
import type { LabelPage } from '@/lib/label-sources';

type Handle = 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'draw';
type Drag = { handle: Handle; start: { x: number; y: number }; from: Rect };

const CORNERS = ['nw', 'ne', 'sw', 'se'] as const;

function dragTo(drag: Drag, x: number, y: number): Rect {
  const { from, start } = drag;
  const dx = x - start.x;
  const dy = y - start.y;
  if (drag.handle === 'move') return { ...from, x: from.x + dx, y: from.y + dy };
  if (drag.handle === 'draw') return { x: Math.min(start.x, x), y: Math.min(start.y, y), w: Math.abs(dx), h: Math.abs(dy) };
  const left = drag.handle.endsWith('w') ? from.x + dx : from.x;
  const right = drag.handle.endsWith('e') ? from.x + from.w + dx : from.x + from.w;
  const top = drag.handle.startsWith('n') ? from.y + dy : from.y;
  const bottom = drag.handle.startsWith('s') ? from.y + from.h + dy : from.y + from.h;
  return { x: Math.min(left, right), y: Math.min(top, bottom), w: Math.abs(right - left), h: Math.abs(bottom - top) };
}

function keepInside(r: Rect, page: { w: number; h: number }): Rect {
  const w = Math.min(r.w, page.w);
  const h = Math.min(r.h, page.h);
  return { x: Math.min(Math.max(0, r.x), page.w - w), y: Math.min(Math.max(0, r.y), page.h - h), w, h };
}

const KEY_STEPS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function CropEditor({ page, crop, label, onChange }: { page: LabelPage; crop: Rect; label: string; onChange: (crop: Rect) => void }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const hintId = useId();
  const { w, h } = page.size;
  const handleSize = Math.max(w, h) * 0.022;
  const minSide = Math.max(w, h) * 0.02;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const holdScroll = (e: TouchEvent) => {
      if (drag.current) e.preventDefault();
    };
    svg.addEventListener('touchmove', holdScroll, { passive: false });
    return () => svg.removeEventListener('touchmove', holdScroll);
  }, []);

  function toView(e: PointerEvent): { x: number; y: number } {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box || box.width === 0) return { x: 0, y: 0 };
    return { x: ((e.clientX - box.left) / box.width) * w, y: ((e.clientY - box.top) / box.height) * h };
  }

  function begin(handle: Handle) {
    return (e: PointerEvent) => {
      if (e.button !== 0 || (handle === 'draw' && e.pointerType === 'touch')) return;
      e.stopPropagation();
      e.preventDefault();
      svgRef.current?.setPointerCapture(e.pointerId);
      drag.current = { handle, start: toView(e), from: crop };
    };
  }

  function onPointerMove(e: PointerEvent) {
    if (!drag.current) return;
    const { x, y } = toView(e);
    const next = dragTo(drag.current, Math.min(Math.max(0, x), w), Math.min(Math.max(0, y), h));
    if (drag.current.handle === 'move') onChange(keepInside(next, page.size));
    else if (next.w >= minSide && next.h >= minSide) onChange(clampRect(next, page.size));
  }

  function end(e: PointerEvent) {
    if (svgRef.current?.hasPointerCapture(e.pointerId)) svgRef.current.releasePointerCapture(e.pointerId);
    drag.current = null;
  }

  function onKeyDown(e: KeyboardEvent) {
    const step = KEY_STEPS[e.key];
    if (!step) return;
    e.preventDefault();
    const amount = Math.max(w, h) * (e.altKey ? 0.002 : 0.01);
    const [dx, dy] = step;
    if (e.shiftKey) {
      const next = { ...crop, w: Math.max(minSide, crop.w + dx * amount), h: Math.max(minSide, crop.h + dy * amount) };
      onChange(clampRect(next, page.size));
    } else {
      onChange(keepInside({ ...crop, x: crop.x + dx * amount, y: crop.y + dy * amount }, page.size));
    }
  }

  const corner = (c: (typeof CORNERS)[number]) => ({ cx: c.endsWith('w') ? crop.x : crop.x + crop.w, cy: c.startsWith('n') ? crop.y : crop.y + crop.h });

  return (
    <div className="relative overflow-hidden rounded-lg bg-white ring-1 ring-slate-900/10 dark:ring-white/10">
      <img
        src={page.preview.url}
        width={page.preview.width}
        height={page.preview.height}
        alt=""
        className="block h-auto w-full select-none"
        draggable={false}
      />
      {/* biome-ignore lint/a11y/noSvgWithoutTitle: a pointer surface; its focusable crop group carries the name */}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full touch-pan-y"
        onPointerDown={begin('draw')}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}>
        <path
          d={`M0 0H${w}V${h}H0Z M${crop.x} ${crop.y}v${crop.h}h${crop.w}v${-crop.h}Z`}
          fillRule="evenodd"
          className="pointer-events-none fill-slate-950/45"
        />
        {/* biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole lint/a11y/useSemanticElements: SVG has no native control for a movable box; the group is named, described and keyboard operable */}
        <g
          role="group"
          tabIndex={0}
          aria-label={label}
          aria-describedby={hintId}
          onKeyDown={onKeyDown}
          className="group cursor-move touch-none"
          onPointerDown={begin('move')}>
          <rect x={crop.x} y={crop.y} width={crop.w} height={crop.h} className="fill-transparent" />
          <rect
            x={crop.x}
            y={crop.y}
            width={crop.w}
            height={crop.h}
            vectorEffect="non-scaling-stroke"
            className="pointer-events-none fill-none stroke-indigo-500 stroke-2 group-focus-visible:stroke-[4] group-focus-visible:stroke-amber-400"
          />
        </g>
        {CORNERS.map(c => (
          <g key={c} className={`touch-none ${c === 'nw' || c === 'se' ? 'cursor-nwse-resize' : 'cursor-nesw-resize'}`} onPointerDown={begin(c)}>
            <circle {...corner(c)} r={handleSize * 1.6} className="fill-transparent" />
            <circle {...corner(c)} r={handleSize / 2} vectorEffect="non-scaling-stroke" className="fill-white stroke-indigo-600 stroke-2" />
          </g>
        ))}
      </svg>
      <p id={hintId} className="sr-only">
        Drag the box or its corners to adjust the crop. With the box focused, arrow keys move it and Shift plus arrow keys resize it.
      </p>
    </div>
  );
}
