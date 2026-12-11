import { type ReactNode, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useBlocker } from 'react-router';
import { Icon } from '@/components/Icon';
import { LabelCard } from '@/components/LabelCard';
import { forgetPreview } from '@/components/ResultPreview';
import { Button, Select, type SelectOption } from '@/components/ui';
import { ClipboardUnavailable, pastedFiles, readClipboardFiles } from '@/lib/clipboard';
import { type DetectMode, LAYOUTS, type LayoutId, layoutById } from '@/lib/label-geometry';
import { cropsFor, DEFAULT_SETTINGS, EMPTY_ITEMS, type ItemsAction, itemRotation, itemsReducer, type OutputFormat, type Settings } from '@/lib/label-items';
import { buildPdf, pdfToPngs, pngBundle, saveFile } from '@/lib/label-output';
import type { LabelPage } from '@/lib/label-page';
import { isSupported, LIMITS, readSource, releasePage, SourceError } from '@/lib/label-sources';
import { openPrintTab, printPdf, printsInPage, releasePrintFrame } from '@/lib/print';

const ACCEPT = '.pdf,application/pdf,image/png,image/jpeg,image/webp,image/gif,image/bmp';

const DETECT_OPTIONS: SelectOption<DetectMode>[] = [
  { value: 'label', label: 'Find Labels' },
  { value: 'trim', label: 'Trim White Space' },
  { value: 'page', label: 'Keep Whole Page' },
];

const MARGIN_OPTIONS: SelectOption<number>[] = [0, 1, 2, 4, 6].map(m => ({ value: m, label: m === 0 ? 'None' : `${m} mm` }));

const FORMAT_OPTIONS: SelectOption<OutputFormat>[] = [
  { value: 'pdf', label: 'PDF' },
  { value: 'png', label: 'PNG Images (300 DPI)' },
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
    <div className="grid grid-cols-2 gap-x-3 gap-y-4 max-xs:gap-x-2 @3xl:grid-cols-4">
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

function DropZone({ compact, dragging, onFiles, onPaste }: { compact: boolean; dragging: boolean; onFiles: (files: File[]) => void; onPaste: () => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const actions = (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <Button variant="secondary" size="sm" onClick={() => input.current?.click()}>
        <Icon name="upload" />
        Choose Files
      </Button>
      <Button variant="secondary" size="sm" onClick={onPaste}>
        <Icon name="paste" />
        Paste
      </Button>
    </div>
  );
  return (
    <div
      className={`rounded-xl border-2 border-dashed transition-colors ${
        dragging
          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10'
          : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400 dark:border-slate-700 dark:bg-white/[0.02] dark:hover:border-indigo-400'
      } ${compact ? 'flex flex-wrap items-center justify-between gap-3 px-4 py-3' : 'flex min-h-64 flex-col items-center justify-center gap-5 px-6 py-8 text-center max-xs:px-3 sm:min-h-72'}`}>
      <input
        ref={input}
        id={id}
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
      <label htmlFor={id} className={`flex cursor-pointer ${compact ? 'min-h-10 min-w-0 flex-1 flex-col justify-center' : 'flex-col items-center gap-3'}`}>
        {!compact && (
          <span className="flex size-12 items-center justify-center rounded-full bg-indigo-600 text-white shadow-sm">
            <Icon name="upload" className="size-6" />
          </span>
        )}
        <span className={`font-semibold text-slate-900 dark:text-slate-100 ${compact ? 'text-sm' : 'text-lg'}`}>
          {compact ? 'Add More Labels' : 'Drop Label PDFs or Images Here'}
        </span>
        <span className="text-sm text-pretty text-slate-600 dark:text-slate-400">
          {compact ? 'Drop, paste or choose more files.' : 'Choose files, drop them anywhere on the page, or paste a copied PDF or screenshot.'}
        </span>
      </label>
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
  const alive = useRef(true);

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
    alive.current = true;
    return () => {
      alive.current = false;
      for (const page of stateRef.current.pages) discard(page);
      releasePrintFrame();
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
            if (!alive.current) return;
            const budget = LIMITS.pages - stateRef.current.pages.length;
            if (budget <= 0) {
              issues.push(`The limit is ${LIMITS.pages} pages at a time. Download or clear these labels to add more.`);
              break;
            }
            setProgress({ file: file.name, index, total: files.length });
            try {
              const { read, total } = await readSource(file, budget, page => {
                if (!alive.current) return releasePage(page);
                const crops = cropsFor(page, settingsRef.current);
                found += crops.length;
                dispatch({ type: 'add', page, crops });
              });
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
        if (!alive.current) return;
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
    const onPaste = (e: ClipboardEvent) => {
      const files = pastedFiles(e.clipboardData);
      if (files.length === 0) return;
      e.preventDefault();
      addFiles(files);
    };
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('dragover', onOver);
    window.addEventListener('drop', onDrop);
    document.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('drop', onDrop);
      document.removeEventListener('paste', onPaste);
    };
  }, [addFiles]);

  const removeItem = useCallback(
    (id: string) => {
      dispatch({ type: 'remove', id });
      setStatus('Label removed.');
    },
    [dispatch],
  );

  async function pasteFromClipboard() {
    try {
      const files = await readClipboardFiles();
      if (files.length > 0) return addFiles(files);
      setProblems(['There is no PDF or image on your clipboard. Copy a label, then try Paste again.']);
    } catch (err) {
      setProblems([
        err instanceof ClipboardUnavailable
          ? 'This browser cannot paste from a button. Press Ctrl+V or ⌘V instead.'
          : 'Pasting was blocked. Allow clipboard access, or press Ctrl+V or ⌘V instead.',
      ]);
    }
  }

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

  const print = () => {
    if (task || progress || state.items.length === 0) return;
    const inPage = printsInPage();
    const tab = inPage ? null : openPrintTab();
    return run('print', async () => {
      const name = baseName(state.pages, settings.layout);
      const pdf = await buildCurrentPdf().catch(err => {
        tab?.close();
        throw err;
      });
      const tip = `Print at 100% scale on ${layout.label} paper.`;
      if (!inPage && !tab) {
        saveFile(pdf, `${name}.pdf`, 'application/pdf');
        setStatus(`Your browser blocked the print tab, so ${name}.pdf was downloaded instead. ${tip}`);
        return;
      }
      try {
        await printPdf(pdf, tab);
        setStatus(tab ? `Your labels opened in a new tab. ${tip}` : `Print dialog opened. ${tip}`);
      } catch {
        saveFile(pdf, `${name}.pdf`, 'application/pdf');
        setStatus(`Printing is not available here, so ${name}.pdf was downloaded instead. ${tip}`);
      }
    });
  };

  const count = state.items.length;
  const sheets = Math.ceil(count / layout.slots.length);
  const busy = task !== null || progress !== null;
  const message = progress ? `Reading ${progress.file}${progress.total > 1 ? ` (${progress.index + 1} of ${progress.total})` : ''}…` : status;

  return (
    <div className="@container">
      <DropZone compact={count > 0} dragging={dragging} onFiles={addFiles} onPaste={pasteFromClipboard} />

      <div className="mt-4">
        <SettingsBar settings={settings} onChange={changeSettings} />
      </div>

      <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 ${message || count > 0 ? 'mt-4 min-h-8' : ''}`}>
        <p aria-live="polite" className="min-w-0 flex-1 text-sm text-pretty text-slate-700 dark:text-slate-300">
          {message}
        </p>
        {count > 0 && (
          <Button variant="ghost" size="sm" onClick={clearAll} aria-disabled={busy || undefined}>
            <Icon name="remove" />
            Clear All
          </Button>
        )}
      </div>
      <div aria-live="assertive">
        {problems.length > 0 && (
          <ul className="mt-2 space-y-1 rounded-lg bg-red-500/5 px-3 py-2 text-sm text-red-800 ring-1 ring-red-500/25 dark:text-red-300">
            {problems.map(p => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
      </div>

      {count > 0 && (
        <>
          <h2 className="sr-only">Your Labels</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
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
        </>
      )}

      <div className="sticky bottom-0 z-10 mt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-white/95 p-2.5 pl-4 shadow-[0_-1px_2px_rgb(15_23_42/0.04),0_8px_24px_-6px_rgb(15_23_42/0.2)] ring-1 ring-slate-900/10 backdrop-blur max-sm:pl-2.5 dark:bg-slate-900/95 dark:ring-white/15">
          <p className="min-w-0 text-sm text-slate-700 max-sm:w-full max-sm:px-1.5 sm:flex-1 dark:text-slate-300">
            <span className="font-semibold text-slate-900 dark:text-white">{count > 0 ? plural(count, 'label') : 'No labels yet'}</span>
            <span className="text-slate-500 dark:text-slate-400">
              {' · '}
              {layout.slots.length > 1 ? `${plural(sheets, 'page')}, ${layout.label}` : layout.label}
            </span>
          </p>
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
                Download<span className="max-[25rem]:sr-only"> {settings.format === 'pdf' ? 'PDF' : 'PNG'}</span>
              </span>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
