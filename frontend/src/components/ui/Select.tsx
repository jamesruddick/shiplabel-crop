import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';

export type SelectOption<T> = { value: T; label: string };

const trigger =
  'flex h-full min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg bg-white py-2 pr-2.5 pl-3 text-left text-sm leading-tight text-slate-900 shadow-sm ring-1 ring-slate-900/50 transition-[box-shadow,background-color] hover:bg-slate-50 aria-expanded:ring-2 aria-expanded:ring-indigo-500 sm:pointer-fine:min-h-10 dark:bg-slate-950 dark:text-slate-100 dark:ring-white/40 dark:hover:bg-slate-900';

const popup =
  'absolute z-30 w-max min-w-full max-w-[calc(100vw-2rem)] rounded-xl bg-white p-1 shadow-[0_12px_32px_-8px_rgb(15_23_42/0.25)] ring-1 ring-slate-900/10 dark:bg-slate-900 dark:ring-white/15';

const option =
  'flex min-h-10 cursor-pointer items-center gap-2 rounded-lg py-2 pr-3 pl-2.5 text-sm text-slate-700 aria-selected:font-medium aria-selected:text-slate-900 data-active:bg-indigo-50 data-active:text-indigo-900 sm:pointer-fine:min-h-9 dark:text-slate-300 dark:aria-selected:text-white dark:data-active:bg-indigo-500/20 dark:data-active:text-white';

type Placement = { up: boolean; right: boolean };

export function Select<T extends string | number>({
  labelId,
  value,
  options,
  onChange,
  className = '',
}: {
  labelId: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  className?: string;
}) {
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [placement, setPlacement] = useState<Placement>({ up: false, right: false });
  const selected = Math.max(
    0,
    options.findIndex(o => o.value === value),
  );
  const current = options[selected];

  useLayoutEffect(() => {
    if (!open || !root.current || !list.current) return;
    const box = root.current.getBoundingClientRect();
    const menu = list.current.getBoundingClientRect();
    const below = window.innerHeight - box.bottom;
    setPlacement({
      up: below < menu.height + 12 && box.top > below,
      right: box.left + menu.width > document.documentElement.clientWidth - 8,
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  function show(index = selected) {
    setActive(index);
    setOpen(true);
  }

  function choose(index: number) {
    const picked = options[index];
    setOpen(false);
    if (picked && picked.value !== value) onChange(picked.value);
  }

  function find(key: string) {
    const now = Date.now();
    const text = now - typed.current.at > 600 ? key : typed.current.text + key;
    typed.current = { text, at: now };
    const from = open ? active : selected;
    const order = [...options.keys()].map(i => (from + (text.length === 1 ? 1 : 0) + i) % options.length);
    return order.find(i => options[i]?.label.toLowerCase().startsWith(text.toLowerCase()));
  }

  function onKeyDown(e: KeyboardEvent) {
    const last = options.length - 1;
    if (!open) {
      const start = { ArrowDown: selected, ArrowUp: selected, Enter: selected, ' ': selected, Home: 0, End: last }[e.key];
      if (start !== undefined) {
        e.preventDefault();
        show(start);
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const hit = find(e.key);
        if (hit !== undefined) show(hit);
      }
      return;
    }
    if (e.altKey && e.key === 'ArrowUp') {
      e.preventDefault();
      return choose(active);
    }
    const move: Record<string, number> = {
      ArrowDown: Math.min(last, active + 1),
      ArrowUp: Math.max(0, active - 1),
      Home: 0,
      End: last,
      PageDown: Math.min(last, active + 10),
      PageUp: Math.max(0, active - 10),
    };
    if (e.key in move) {
      e.preventDefault();
      setActive(move[e.key] ?? active);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      choose(active);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'Tab') {
      choose(active);
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      const hit = find(e.key);
      if (hit !== undefined) setActive(hit);
    }
  }

  return (
    <div ref={root} className={`relative ${className}`}>
      <div
        role="combobox"
        tabIndex={0}
        aria-labelledby={labelId}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        className={trigger}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}>
        <span className="min-w-0 flex-1">{current?.label}</span>
        <Icon name="chevronDown" className={`size-4 text-slate-500 transition-transform dark:text-slate-400 ${open ? 'rotate-180' : ''}`} />
      </div>
      <div
        ref={list}
        id={listId}
        role="listbox"
        aria-labelledby={labelId}
        tabIndex={-1}
        hidden={!open}
        className={`${popup} ${placement.up ? 'bottom-full mb-1.5' : 'top-full mt-1.5'} ${placement.right ? 'right-0' : 'left-0'}`}
        onMouseDown={e => e.preventDefault()}>
        {options.map((o, i) => (
          // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/useFocusableInteractive: the combobox keeps focus and moves through options with aria-activedescendant
          <div
            key={String(o.value)}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === selected}
            data-active={i === active || undefined}
            className={option}
            onPointerMove={() => setActive(i)}
            onClick={() => choose(i)}>
            <Icon name="check" className={`size-4 text-indigo-600 dark:text-indigo-400 ${i === selected ? '' : 'invisible'}`} />
            <span className="whitespace-nowrap">{o.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
