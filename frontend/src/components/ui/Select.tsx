import type { ComponentProps } from 'react';

const base =
  'min-h-11 w-full cursor-pointer appearance-none rounded-lg bg-white bg-[url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20viewBox%3D%270%200%2020%2020%27%20fill%3D%27%2364748b%27%3E%3Cpath%20d%3D%27M5.3%207.3a1%201%200%200%201%201.4%200L10%2010.6l3.3-3.3a1%201%200%201%201%201.4%201.4l-4%204a1%201%200%200%201-1.4%200l-4-4a1%201%200%200%201%200-1.4Z%27%2F%3E%3C%2Fsvg%3E")] bg-[length:1.25rem] bg-[right_0.5rem_center] bg-no-repeat pr-9 pl-3 text-base text-slate-900 shadow-sm ring-1 ring-slate-900/50 sm:pointer-fine:min-h-10 sm:pointer-fine:text-sm dark:bg-slate-950 dark:text-slate-100 dark:ring-white/40';

export function Select({ className = '', ...props }: ComponentProps<'select'>) {
  return <select className={`${base} ${className}`} {...props} />;
}
