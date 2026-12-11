import type { ComponentProps } from 'react';

const base =
  '@container rounded-2xl bg-white p-4 max-xs:p-3 shadow-[0_1px_2px_rgb(15_23_42/0.04),0_4px_16px_-4px_rgb(15_23_42/0.06)] ring-1 ring-slate-900/[0.07] sm:p-6 dark:bg-slate-900/70 dark:shadow-none dark:ring-white/10';

export function Card({ className = '', ...props }: ComponentProps<'div'>) {
  return <div className={`${base} ${className}`} {...props} />;
}
