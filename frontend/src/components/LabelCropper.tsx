import { type ChangeEvent, type ReactNode, useCallback, useEffect, useId, useMemo, useReducer, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { LabelCard } from '@/components/LabelCard';
import { forgetPreview } from '@/components/ResultPreview';
import { Button, Select } from '@/components/ui';
import { type DetectMode, LAYOUTS, type LayoutId, layoutById } from '@/lib/label-geometry';
import { cropsFor, DEFAULT_SETTINGS, EMPTY_ITEMS, itemRotation, itemsReducer, type OutputFormat, type Settings } from '@/lib/label-items';
import { buildPdf, pdfToPngs, pngBundle, saveFile } from '@/lib/label-output';
import { isSupported, type LabelPage, LIMITS, readSource, releasePage, SourceError } from '@/lib/label-sources';

const ACCEPT = '.pdf,application/pdf,image/png,image/jpeg,image/webp,image/gif,image/bmp';

const DETECT_OPTIONS: { value: DetectMode; label: string }[] = [
  { value: 'label', label: 'Find Labels' },
  { value: 'trim', label: 'Trim White Space' },
  { value: 'page', label: 'Keep Whole Page' },
];

const MARGIN_OPTIONS = [0, 1, 2, 4, 6];

const FORMAT_OPTIONS: { value: OutputFormat; label: string }[] = [
  { value: 'pdf', label: 'PDF (Best for Printing)' },
  { value: 'png', label: 'PNG Images, 300 DPI' },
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

function Field({ label, children, id }: { label: string; children: ReactNode; id: string }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      {children}
    </div>
  );
}

function SettingsBar({ settings, onChange }: { settings: Settings; onChange: (change: Partial<Settings>) => void }) {
  const id = useId();
  const pick = (e: ChangeEvent<HTMLSelectElement>) => e.target.value;
  return (
    <div className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @3xl:grid-cols-4">
      <Field label="Label Size" id={`${id}-size`}>
        <Select id={`${id}-size`} value={settings.layout} onChange={e => onChange({ layout: pick(e) as LayoutId })}>
          {LAYOUTS.map(l => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Detection" id={`${id}-detect`}>
        <Select id={`${id}-detect`} value={settings.detect} onChange={e => onChange({ detect: pick(e) as DetectMode })}>
          {DETECT_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Safety Margin" id={`${id}-margin`}>
        <Select id={`${id}-margin`} value={settings.margin} onChange={e => onChange({ margin: Number(pick(e)) })}>
          {MARGIN_OPTIONS.map(m => (
            <option key={m} value={m}>
              {m === 0 ? 'None' : `${m} mm`}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Download As" id={`${id}-format`}>
        <Select id={`${id}-format`} value={settings.format} onChange={e => onChange({ format: pick(e) as OutputFormat })}>
          {FORMAT_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}

function DropZone({ compact, dragging, onFiles }: { compact: boolean; dragging: boolean; onFiles: (files: File[]) => void }) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed text-center transition-colors has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-indigo-500 ${
        dragging
          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10'
          : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-indigo-50/50 dark:border-slate-700 dark:bg-white/[0.02] dark:hover:border-indigo-400 dark:hover:bg-indigo-500/5'
      } ${compact ? 'min-h-20 gap-1 px-4 py-4' : 'min-h-64 gap-3 px-6 py-10 sm:min-h-72'}`}>
      <input
        id={id}
        type="file"
        multiple
        accept={ACCEPT}
        className="sr-only"
        onChange={e => {
          onFiles([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
      {!compact && (
        <span className="flex size-12 items-center justify-center rounded-full bg-indigo-600 text-white shadow-sm">
          <Icon name="upload" className="size-6" />
        </span>
      )}
      <span className={`font-semibold text-slate-900 dark:text-slate-100 ${compact ? 'text-sm' : 'text-lg'}`}>
        {compact ? 'Add More Labels' : 'Drop Label PDFs or Images Here'}
      </span>
      <span className="text-sm text-pretty text-slate-600 dark:text-slate-400">
        {compact ? 'Drop, paste or click to choose files' : 'Or click to choose files. You can also paste a screenshot.'}
      </span>
      {!compact && (
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
          <Icon name="lock" className="size-3.5" />
          PDF, PNG, JPG and WebP. Files never leave your device.
        </span>
      )}
    </label>
  );
}

type Progress = { file: string; index: number; total: number };

export function LabelCropper() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [state, dispatch] = useReducer(itemsReducer, EMPTY_ITEMS);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [building, setBuilding] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState('');
  const [problems, setProblems] = useState<string[]>([]);

  const settingsRef = useRef(settings);
  const stateRef = useRef(state);
  const queue = useRef(Promise.resolve());
  const alive = useRef(true);
  stateRef.current = state;

  const layout = layoutById(settings.layout);
  const slot = useMemo(() => ({ w: layout.slots[0]?.w ?? 288, h: layout.slots[0]?.h ?? 432 }), [layout]);
  const pagesById = useMemo(() => new Map(state.pages.map(p => [p.id, p])), [state.pages]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      for (const page of stateRef.current.pages) releasePage(page);
    };
  }, []);

  const changeSettings = useCallback((change: Partial<Settings>) => {
    const next = { ...settingsRef.current, ...change };
    settingsRef.current = next;
    setSettings(next);
    if ('layout' in change || 'detect' in change || 'margin' in change) dispatch({ type: 'redetect', detect: page => cropsFor(page, next) });
  }, []);

  const addFiles = useCallback((incoming: File[]) => {
    if (incoming.length === 0) return;
    queue.current = queue.current.then(async () => {
      const issues: string[] = [];
      const supported = incoming.filter(file => {
        if (isSupported(file)) return true;
        issues.push(`${file.name} is not a PDF or a supported image.`);
        return false;
      });
      const files = supported.slice(0, LIMITS.files);
      if (supported.length > files.length) issues.push(`Only the first ${LIMITS.files} files were added.`);

      let found = 0;
      for (const [index, file] of files.entries()) {
        if (!alive.current) return;
        const budget = LIMITS.pages - stateRef.current.pages.length;
        if (budget <= 0) {
          issues.push(`The limit is ${LIMITS.pages} pages at a time. Download or clear these labels to add more.`);
          break;
        }
        setProgress({ file: file.name, index, total: files.length });
        try {
          await readSource(file, budget, page => {
            if (!alive.current) return releasePage(page);
            const crops = cropsFor(page, settingsRef.current);
            found += crops.length;
            stateRef.current = itemsReducer(stateRef.current, { type: 'add', page, crops });
            dispatch({ type: 'add', page, crops });
          });
        } catch (err) {
          issues.push(err instanceof SourceError ? err.message : `${file.name} could not be read.`);
        }
      }
      if (!alive.current) return;
      setProgress(null);
      setProblems(issues);
      setStatus(found > 0 ? `Found ${plural(found, 'label')}. Check each crop, then download.` : files.length > 0 ? 'No labels were added.' : '');
    });
  }, []);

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
      const files = [...(e.clipboardData?.files ?? [])];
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

  const removeItem = useCallback((id: string) => {
    const before = stateRef.current;
    const after = itemsReducer(before, { type: 'remove', id });
    for (const page of before.pages) {
      if (!after.pages.includes(page)) {
        forgetPreview(page.preview.url);
        releasePage(page);
      }
    }
    stateRef.current = after;
    dispatch({ type: 'remove', id });
    setStatus('Label removed.');
  }, []);

  function clearAll() {
    if (building || progress) return;
    for (const page of state.pages) {
      forgetPreview(page.preview.url);
      releasePage(page);
    }
    stateRef.current = EMPTY_ITEMS;
    dispatch({ type: 'clear' });
    setProblems([]);
    setStatus('All labels cleared.');
  }

  async function download() {
    if (building || progress || state.items.length === 0) return;
    setBuilding(true);
    setProblems([]);
    setStatus(`Preparing ${plural(state.items.length, 'label')}…`);
    try {
      const output = state.items.flatMap(item => {
        const page = pagesById.get(item.pageId);
        return page ? [{ page, crop: item.crop, rotation: itemRotation(item, settings) }] : [];
      });
      const name = baseName(state.pages, settings.layout);
      const pdf = await buildPdf(output, layout);
      if (settings.format === 'pdf') {
        saveFile(pdf, `${name}.pdf`, 'application/pdf');
        setStatus(`Downloaded ${name}.pdf with ${plural(output.length, 'label')}.`);
      } else {
        const bundle = pngBundle(await pdfToPngs(pdf), name);
        saveFile(bundle.data, bundle.name, bundle.type);
        setStatus(`Downloaded ${bundle.name}.`);
      }
    } catch (err) {
      console.error('Label export failed:', err);
      setStatus('');
      setProblems(['Something went wrong while building your labels. Please try again.']);
    } finally {
      setBuilding(false);
    }
  }

  const count = state.items.length;
  const sheets = Math.ceil(count / layout.slots.length);
  const busy = building || progress !== null;

  return (
    <div className="@container">
      <SettingsBar settings={settings} onChange={changeSettings} />

      <div className="mt-4">
        <DropZone compact={count > 0} dragging={dragging} onFiles={addFiles} />
      </div>

      <div aria-live="polite" className="mt-3 min-h-5 text-sm text-slate-700 dark:text-slate-300">
        {progress ? (
          <p>
            Reading {progress.file}
            {progress.total > 1 ? ` (${progress.index + 1} of ${progress.total})` : ''}…
          </p>
        ) : (
          status && <p>{status}</p>
        )}
        {problems.length > 0 && (
          <ul className="mt-2 space-y-1 rounded-lg bg-red-500/5 px-3 py-2 text-red-800 ring-1 ring-red-500/25 dark:text-red-300">
            {problems.map(p => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
      </div>

      {count > 0 && (
        <>
          <h2 className="sr-only">Your Labels</h2>
          <ul className="mt-4 grid gap-3 sm:gap-4 xl:grid-cols-2">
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

          <div className="sticky bottom-0 z-10 mt-4 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-white/95 p-3 shadow-[0_-1px_2px_rgb(15_23_42/0.04),0_8px_24px_-6px_rgb(15_23_42/0.18)] ring-1 ring-slate-900/10 backdrop-blur dark:bg-slate-900/95 dark:ring-white/15">
              <p className="w-full min-w-0 text-sm text-slate-700 sm:w-auto sm:flex-1 dark:text-slate-300">
                <span className="font-semibold text-slate-900 dark:text-white">{plural(count, 'label')}</span>
                {layout.slots.length > 1 ? ` on ${plural(sheets, 'page')}` : ''} · {layout.label}
              </p>
              <Button variant="ghost" onClick={clearAll} aria-disabled={busy || undefined}>
                Clear All
              </Button>
              <Button onClick={download} aria-disabled={busy || undefined} className="max-sm:flex-1">
                <Icon name="download" />
                {building ? 'Preparing…' : settings.format === 'pdf' ? 'Download PDF' : 'Download PNG'}
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
