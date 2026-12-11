import { type ReactNode, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useBlocker } from 'react-router';
import { Icon } from '@/components/Icon';
import { LabelCard } from '@/components/LabelCard';
import { forgetPreview } from '@/components/ResultPreview';
import { Button, Select, type SelectOption } from '@/components/ui';
import { type DetectMode, LAYOUTS, type LayoutId, layoutById } from '@/lib/label-geometry';
import { cropsFor, DEFAULT_SETTINGS, EMPTY_ITEMS, type ItemsAction, itemRotation, itemsReducer, type OutputFormat, type Settings } from '@/lib/label-items';
import { buildPdf, pdfToPngs, pngBundle, saveFile } from '@/lib/label-output';
import type { LabelPage } from '@/lib/label-page';
import { isSupported, LIMITS, readSource, releasePage, SourceError } from '@/lib/label-sources';
import { isIOS, printSheets, releasePrintSheets, sharePdf } from '@/lib/print';

const ACCEPT = '.pdf,application/pdf,image/png,image/jpeg,image/webp,image/gif,image/bmp';

const DETECT_OPTIONS: SelectOption<DetectMode>[] = [
  { value: 'label', label: 'Find Labels' },
  { value: 'trim', label: 'Trim White Space' },
  { value: 'page', label: 'Keep Whole Page' },
];

const MARGIN_OPTIONS: SelectOption<number>[] = [0, 1, 2, 4, 6].map(m => ({ value: m, label: m === 0 ? 'None' : `${m} mm` }));

const FORMAT_OPTIONS: SelectOption<OutputFormat>[] = [
  { value: 'pdf', label: 'PDF' },
  { value: 'png', label: 'PNG (300 DPI)' },
];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function baseName(pages: LabelPage[], layout: LayoutId): string {
  const names = new Set(pages.map(p => p.fileName));
  const stem = names.size === 1 ? ([...names][0] ?? '').replace(/\.[^.]+$/, '') : 'shipping-labels';
  const safe = stem.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'shipping-labels';
  return `${safe}-${layout}`;
}

function hasFiles(e: DragEvent): boolean {
  return e.dataTransfer?.types.includes('Files') ?? false;
}

function Field({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <span id={id} className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
        {label}
      </span>
      <div className="flex flex-1 *:flex-1">{children}</div>
    </div>
  );
}

const LAYOUT_OPTIONS: SelectOption<LayoutId>[] = LAYOUTS.map(l => ({ value: l.id, label: l.label }));

function SettingsBar({ settings, onChange }: { settings: Settings; onChange: (change: Partial<Settings>) => void }) {
  const id = useId();
  return (
    <div className="mt-5 grid gap-x-3 gap-y-4 @min-[21rem]:grid-cols-2 @min-[42.5rem]:grid-cols-4">
      <Field label="Label Size" id={`${id}-size`}>
        <Select labelId={`${id}-size`} value={settings.layout} options={LAYOUT_OPTIONS} onChange={layout => onChange({ layout })} />
      </Field>
      <Field label="Detection" id={`${id}-detect`}>
        <Select labelId={`${id}-detect`} value={settings.detect} options={DETECT_OPTIONS} onChange={detect => onChange({ detect })} />
      </Field>
      <Field label="Safety Margin" id={`${id}-margin`}>
        <Select labelId={`${id}-margin`} value={settings.margin} options={MARGIN_OPTIONS} onChange={margin => onChange({ margin })} />
      </Field>
      <Field label="Download As" id={`${id}-format`}>
        <Select labelId={`${id}-format`} value={settings.format} options={FORMAT_OPTIONS} onChange={format => onChange({ format })} />
      </Field>
    </div>
  );
}

function DropZone({ compact, dragging, onFiles }: { compact: boolean; dragging: boolean; onFiles: (files: File[]) => void }) {
  const titleId = useId();
  const input = useRef<HTMLInputElement>(null);
  const choose = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (compact && document.activeElement === document.body) choose.current?.focus({ preventScroll: true });
  }, [compact]);
  const actions = (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <Button ref={choose} variant="secondary" size="sm">
        <Icon name="upload" />
        Choose Files
      </Button>
    </div>
  );
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: pointer shortcut; keyboard users reach the picker through Choose Files
    // biome-ignore lint/a11y/useKeyWithClickEvents: pointer shortcut; keyboard users reach the picker through Choose Files
    <div
      onClick={e => {
        if (e.target !== input.current) input.current?.click();
      }}
      className={`cursor-pointer rounded-xl border-2 border-dashed transition-colors select-none ${
        dragging
          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10'
          : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400 dark:border-slate-700 dark:bg-white/[0.02] dark:hover:border-indigo-400'
      } ${compact ? 'flex flex-wrap items-center justify-between gap-3 px-4 py-3' : 'flex min-h-64 flex-col items-center justify-center gap-5 px-6 py-8 text-center max-xs:px-3 sm:min-h-72'}`}>
      <input
        ref={input}
        aria-labelledby={titleId}
        type="file"
        multiple
        accept={ACCEPT}
        tabIndex={-1}
        className="sr-only"
        onChange={e => {
          onFiles([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
      <div className={`flex ${compact ? 'min-h-10 min-w-40 flex-1 flex-col justify-center' : 'flex-col items-center gap-3'}`}>
        {!compact && (
          <span className="flex size-12 items-center justify-center rounded-full bg-indigo-600 text-white shadow-sm">
            <Icon name="upload" className="size-6" />
          </span>
        )}
        <span id={titleId} className={`font-semibold text-balance text-slate-900 dark:text-slate-100 ${compact ? 'text-sm' : 'text-lg'}`}>
          {compact ? 'Add More Labels' : 'Drop Label PDFs or Images Here'}
        </span>
        <span className="text-sm text-pretty text-slate-600 dark:text-slate-400">
          {compact ? 'Drop or choose more files.' : 'Choose files or drop them anywhere on the page.'}
        </span>
      </div>
      {actions}
      {!compact && (
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
          <Icon name="lock" className="size-3.5" />
          Files never leave your device.
        </span>
      )}
    </div>
  );
}

type Progress = { file: string; index: number; total: number };
type Task = 'download' | 'print';

const isLive = (lifetime: AbortController | null) => lifetime?.signal.aborted === false;

function discard(page: LabelPage): void {
  forgetPreview(page.preview.url);
  releasePage(page);
}

export function LabelCropper() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [state, setState] = useState(EMPTY_ITEMS);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [task, setTask] = useState<Task | null>(null);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState('');
  const [problems, setProblems] = useState<string[]>([]);

  const settingsRef = useRef(settings);
  const stateRef = useRef(state);
  const queue = useRef(Promise.resolve());
  const lifetime = useRef<AbortController | null>(null);

  const dispatch = useCallback((action: ItemsAction) => {
    const before = stateRef.current;
    const after = itemsReducer(before, action);
    for (const page of before.pages) if (!after.pages.includes(page)) discard(page);
    stateRef.current = after;
    setState(after);
  }, []);

  const layout = layoutById(settings.layout);
  const slot = useMemo(() => ({ w: layout.slots[0]?.w ?? 288, h: layout.slots[0]?.h ?? 432 }), [layout]);
  const pagesById = useMemo(() => new Map(state.pages.map(p => [p.id, p])), [state.pages]);

  const leavingLosesWork = useCallback(
    ({ currentLocation, nextLocation }: { currentLocation: { pathname: string }; nextLocation: { pathname: string } }) =>
      stateRef.current.items.length > 0 && currentLocation.pathname !== nextLocation.pathname,
    [],
  );
  const blocker = useBlocker(leavingLosesWork);

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm('Leave this page? Your labels will be cleared.')) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

  const hasWork = state.items.length > 0;
  useEffect(() => {
    if (!hasWork) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasWork]);

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => {
      controller.abort();
      for (const page of stateRef.current.pages) discard(page);
      releasePrintSheets();
    };
  }, []);

  const changeSettings = useCallback(
    (change: Partial<Settings>) => {
      const next = { ...settingsRef.current, ...change };
      settingsRef.current = next;
      setSettings(next);
      if ('layout' in change || 'detect' in change || 'margin' in change) dispatch({ type: 'redetect', detect: page => cropsFor(page, next) });
    },
    [dispatch],
  );

  const addFiles = useCallback(
    (incoming: File[]) => {
      if (incoming.length === 0) return;
      queue.current = queue.current.then(async () => {
        const issues: string[] = [];
        let found = 0;
        try {
          const supported = incoming.filter(file => {
            if (isSupported(file)) return true;
            issues.push(`${file.name} is not a PDF or a supported image.`);
            return false;
          });
          const files = supported.slice(0, LIMITS.files);
          if (supported.length > files.length) issues.push(`Only the first ${LIMITS.files} files were added.`);

          for (const [index, file] of files.entries()) {
            if (!isLive(lifetime.current)) return;
            const budget = LIMITS.pages - stateRef.current.pages.length;
            if (budget <= 0) {
              issues.push(`The limit is ${LIMITS.pages} pages at a time. Download or clear these labels to add more.`);
              break;
            }
            setProgress({ file: file.name, index, total: files.length });
            try {
              const { read, total } = await readSource(
                file,
                budget,
                page => {
                  if (!isLive(lifetime.current)) return releasePage(page);
                  const crops = cropsFor(page, settingsRef.current);
                  found += crops.length;
                  dispatch({ type: 'add', page, crops });
                },
                lifetime.current?.signal,
              );
              if (read < total)
                issues.push(`Only the first ${read} of ${total} pages of ${file.name} were added. The limit is ${LIMITS.pages} pages at a time.`);
            } catch (err) {
              issues.push(err instanceof SourceError ? err.message : `${file.name} could not be read.`);
            }
          }
        } catch (err) {
          console.error('Reading labels failed:', err);
          issues.push('Something went wrong while reading your files. Please try again.');
        }
        if (!isLive(lifetime.current)) return;
        setProgress(null);
        setProblems(issues);
        setStatus(found > 0 ? `Found ${plural(found, 'label')}. Check each crop, then download.` : 'No labels were added.');
      });
    },
    [dispatch],
  );

  useEffect(() => {
    let depth = 0;
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth++;
      setDragging(true);
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      addFiles([...(e.dataTransfer?.files ?? [])]);
    };
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('dragover', onOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [addFiles]);

  const removeItem = useCallback(
    (id: string) => {
      dispatch({ type: 'remove', id });
      setStatus('Label removed.');
    },
    [dispatch],
  );

  function clearAll() {
    if (task || progress) return;
    dispatch({ type: 'clear' });
    setProblems([]);
    setStatus('All labels cleared.');
  }

  function buildCurrentPdf(): Promise<Uint8Array> {
    const output = state.items.flatMap(item => {
      const page = pagesById.get(item.pageId);
      return page ? [{ page, crop: item.crop, rotation: itemRotation(item, settings) }] : [];
    });
    return buildPdf(output, layout);
  }

  async function run(kind: Task, work: () => Promise<void>) {
    if (task || progress || state.items.length === 0) return;
    setTask(kind);
    setProblems([]);
    setStatus(`Preparing ${plural(state.items.length, 'label')}…`);
    try {
      await work();
    } catch (err) {
      console.error(`Label ${kind} failed:`, err);
      setStatus('');
      setProblems(['Something went wrong while building your labels. Please try again.']);
    } finally {
      setTask(null);
    }
  }

  const download = () =>
    run('download', async () => {
      const name = baseName(state.pages, settings.layout);
      const pdf = await buildCurrentPdf();
      if (settings.format === 'pdf') {
        saveFile(pdf, `${name}.pdf`, 'application/pdf');
        setStatus(`Downloaded ${name}.pdf with ${plural(state.items.length, 'label')}.`);
      } else {
        const bundle = pngBundle(await pdfToPngs(pdf), name);
        saveFile(bundle.data, bundle.name, bundle.type);
        setStatus(`Downloaded ${bundle.name}.`);
      }
    });

  const print = () =>
    run('print', async () => {
      const name = baseName(state.pages, settings.layout);
      const pdf = await buildCurrentPdf();
      const tip = `Print at 100% scale on ${layout.label} paper.`;
      try {
        if (isIOS()) {
          setStatus(`Choose Print in the share sheet. ${tip}`);
          const shared = await sharePdf(pdf, `${name}.pdf`);
          if (shared === 'cancelled') setStatus('');
          if (shared !== 'unsupported') return;
        }
        await printSheets(await pdfToPngs(pdf), settings.layout);
        setStatus(`Print dialog opened. ${tip}`);
      } catch {
        saveFile(pdf, `${name}.pdf`, 'application/pdf');
        setStatus(`Printing is not available here, so ${name}.pdf was downloaded instead. ${tip}`);
      }
    });

  const count = state.items.length;
  const sheets = Math.ceil(count / layout.slots.length);
  const busy = task !== null || progress !== null;
  const message = progress ? `Reading ${progress.file}${progress.total > 1 ? ` (${progress.index + 1} of ${progress.total})` : ''}…` : status;

  return (
    <div className="@container">
      {count === 0 && <DropZone compact={false} dragging={dragging} onFiles={addFiles} />}

      <p aria-live="polite" className="sr-only">
        {message}
      </p>
      <div aria-live="assertive">
        {problems.length > 0 && (
          <ul
            className={`space-y-1 rounded-lg bg-red-500/5 px-3 py-2 text-sm text-red-800 ring-1 ring-red-500/25 dark:text-red-300 ${count === 0 ? 'mt-4' : ''}`}>
            {problems.map(p => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
      </div>

      {count > 0 && (
        <>
          <h2 className="sr-only">Your Labels</h2>
          <ul className={`grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3 ${problems.length > 0 ? 'mt-4' : ''}`}>
            {state.items.map((item, index) => {
              const page = pagesById.get(item.pageId);
              if (!page) return null;
              return (
                <LabelCard
                  key={item.id}
                  item={item}
                  page={page}
                  index={index}
                  rotation={itemRotation(item, settings)}
                  slot={slot}
                  dispatch={dispatch}
                  onRemove={removeItem}
                />
              );
            })}
          </ul>
          <div className="mt-4">
            <DropZone compact dragging={dragging} onFiles={addFiles} />
          </div>
        </>
      )}

      <SettingsBar settings={settings} onChange={changeSettings} />

      <div className="mt-5 sm:sticky sm:bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:z-10">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-white/95 p-2.5 pl-4 shadow-[0_1px_2px_rgb(15_23_42/0.05)] sm:shadow-[0_1px_2px_rgb(15_23_42/0.05),0_12px_28px_-12px_rgb(15_23_42/0.3)] ring-1 ring-slate-900/10 backdrop-blur max-sm:pl-2.5 dark:bg-slate-900/95 dark:ring-white/15">
          <div className="flex min-w-0 items-center gap-3 max-sm:w-full sm:flex-1">
            <p className="min-w-0 flex-1 text-sm text-slate-700 max-sm:px-1.5 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-white">{count > 0 ? plural(count, 'Label') : 'No Labels Yet'}</span>
              <span className="text-slate-500 @max-[38.75rem]:hidden dark:text-slate-400">
                {' · '}
                {layout.slots.length > 1 ? `${plural(sheets, 'Page')}, ${layout.label}` : layout.label}
              </span>
            </p>
            {count > 0 && (
              <Button variant="ghost" onClick={clearAll} aria-disabled={busy || undefined}>
                <Icon name="remove" />
                Clear All
              </Button>
            )}
          </div>
          <Button variant="secondary" onClick={print} disabled={count === 0} aria-disabled={busy || undefined} className="max-sm:flex-1">
            <Icon name="print" />
            {task === 'print' ? 'Preparing…' : 'Print'}
          </Button>
          <Button onClick={download} disabled={count === 0} aria-disabled={busy || undefined} className="max-sm:flex-1">
            <Icon name="download" />
            {task === 'download' ? (
              'Preparing…'
            ) : (
              <span>
                Download<span className="sr-only"> {settings.format === 'pdf' ? 'PDF' : 'PNG'}</span>
              </span>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
