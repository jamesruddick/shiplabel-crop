import { type Dispatch, memo } from 'react';
import { CropEditor } from '@/components/CropEditor';
import { Icon, type IconName } from '@/components/Icon';
import { ResultPreview } from '@/components/ResultPreview';
import { Button } from '@/components/ui';
import type { Quarter, Size } from '@/lib/label-geometry';
import type { CropItem, ItemsAction } from '@/lib/label-items';
import type { LabelPage } from '@/lib/label-page';

type Props = {
  item: CropItem;
  page: LabelPage;
  index: number;
  rotation: Quarter;
  slot: Size;
  dispatch: Dispatch<ItemsAction>;
  onRemove: (id: string) => void;
};

function Action({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" onClick={onClick} title={label}>
      <Icon name={icon} />
      <span className="@max-xl:sr-only">{label}</span>
    </Button>
  );
}

export const LabelCard = memo(function LabelCard({ item, page, index, rotation, slot, dispatch, onRemove }: Props) {
  const source = page.kind === 'pdf' ? `${page.fileName}, Page ${page.pageNumber}` : page.fileName;
  const name = `Label ${index + 1}`;

  return (
    <li className="@container rounded-2xl bg-white p-3 shadow-[0_1px_2px_rgb(15_23_42/0.04),0_4px_16px_-4px_rgb(15_23_42/0.06)] ring-1 ring-slate-900/[0.07] sm:p-4 dark:bg-slate-900/70 dark:shadow-none dark:ring-white/10">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="shrink-0 text-sm font-semibold whitespace-nowrap text-slate-900 dark:text-slate-100">{name}</h3>
        <p className="flex min-w-0 text-xs whitespace-nowrap text-slate-500 dark:text-slate-400" title={source}>
          <span className="truncate">{page.fileName}</span>
          {page.kind === 'pdf' && <span className="shrink-0">, Page {page.pageNumber}</span>}
        </p>
      </div>
      <div className="mt-3 grid grid-cols-[3fr_2fr] items-start gap-3 @lg:gap-4">
        <div>
          <p className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">Crop Area</p>
          <CropEditor page={page} crop={item.crop} label={`${name} crop area`} onChange={crop => dispatch({ type: 'crop', id: item.id, crop })} />
        </div>
        <div>
          <p className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">Result</p>
          <ResultPreview page={page} crop={item.crop} rotation={rotation} slot={slot} label={`${name} as it will print`} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-slate-900/[0.07] pt-2 dark:border-white/10">
        <Action icon="rotateLeft" label="Rotate Left" onClick={() => dispatch({ type: 'rotate', id: item.id, by: -1 })} />
        <Action icon="rotateRight" label="Rotate Right" onClick={() => dispatch({ type: 'rotate', id: item.id, by: 1 })} />
        <Action icon="reset" label="Reset" onClick={() => dispatch({ type: 'reset', id: item.id })} />
        <Action icon="duplicate" label="Duplicate" onClick={() => dispatch({ type: 'duplicate', id: item.id })} />
        <span className="flex-1" />
        <Action icon="remove" label="Remove" onClick={() => onRemove(item.id)} />
      </div>
    </li>
  );
});
