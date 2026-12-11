import { CARRIERS } from '@shared/carriers';
import { carrierPath } from '@shared/seo';
import { Link } from 'react-router';
import { Icon } from '@/components/Icon';

const GUIDES = [
  ...CARRIERS.map(c => ({ key: c.slug, to: carrierPath(c.slug), name: c.name, summary: c.summary })),
  { key: '', to: '/', name: 'Any Other Carrier', summary: 'Any PDF or image label, from any service' },
];

export function CarrierGuides({ current = '' }: { current?: string }) {
  return (
    <ul className="grid grid-cols-2 gap-2 min-[30rem]:gap-3 lg:grid-cols-5">
      {GUIDES.map(guide => {
        const here = guide.key === current;
        return (
          <li key={guide.to} className="grid">
            <Link
              to={guide.to}
              aria-current={here ? 'page' : undefined}
              className="group flex min-h-12 flex-col justify-center rounded-xl bg-white px-3 py-2.5 min-[30rem]:min-h-24 min-[30rem]:justify-start min-[30rem]:p-4 ring-1 ring-slate-900/10 transition-[box-shadow,background-color] hover:ring-slate-900/25 aria-[current=page]:bg-indigo-50 aria-[current=page]:ring-2 aria-[current=page]:ring-indigo-600 dark:bg-white/[0.03] dark:ring-white/10 dark:hover:ring-white/25 dark:aria-[current=page]:bg-indigo-500/10 dark:aria-[current=page]:ring-indigo-400">
              <span className="flex items-center justify-between gap-2 text-sm font-semibold text-slate-900 min-[30rem]:text-base dark:text-white">
                {guide.name}
                {here ? (
                  <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[0.6875rem] font-medium whitespace-nowrap text-white max-[30rem]:sr-only">
                    You’re Here
                  </span>
                ) : (
                  <Icon
                    name="arrowRight"
                    className="size-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-900 dark:text-slate-400 dark:group-hover:text-white"
                  />
                )}
              </span>
              <span className="mt-1 text-sm text-pretty text-slate-600 max-[30rem]:sr-only dark:text-slate-400">{guide.summary}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
