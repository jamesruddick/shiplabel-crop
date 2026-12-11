import { CARRIERS } from '@shared/carriers';
import { carrierPath, SITE_NAME } from '@shared/seo';
import { Link, Outlet, ScrollRestoration } from 'react-router';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { useRouteHead } from '@/lib/use-route-head';

const REPO = 'https://github.com/jamesruddick/shiplabel-crop';
const [BRAND, ...rest] = SITE_NAME.split(' ');
const PRODUCT = rest.join(' ');

function PrivacyBadge() {
  return (
    <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-medium whitespace-nowrap text-slate-700 shadow-[0_1px_2px_rgb(15_23_42/0.04)] ring-1 ring-slate-900/[0.07] dark:bg-white/5 dark:text-slate-200 dark:shadow-none dark:ring-white/10">
      <Icon name="lock" className="size-3.5 text-emerald-600 dark:text-emerald-400" />
      <span className="max-[25rem]:sr-only">Files Stay on Your Device</span>
      <span className="min-[25rem]:hidden" aria-hidden="true">
        Private
      </span>
    </span>
  );
}

function VersionLink() {
  const { commit, dirty } = __BUILD_VERSION__;
  if (!commit) return null;
  return (
    <a
      href={`${REPO}/commit/${commit}`}
      target="_blank"
      rel="noopener"
      title="Running Commit"
      className="inline-flex min-h-6 items-center font-mono text-xs text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100">
      {commit}
      {dirty ? '+' : ''}
    </a>
  );
}

export function Layout() {
  useRouteHead();

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-50 to-white text-slate-900 dark:from-slate-950 dark:to-slate-900 dark:text-slate-100">
      <a href="#main" className="skip-link">
        Skip to Content
      </a>
      <ScrollRestoration />
      <div className="mx-auto flex min-h-dvh max-w-7xl flex-col px-5 max-xs:px-3 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-8 sm:pb-[max(2.5rem,env(safe-area-inset-bottom))] lg:px-8">
        <header className="flex items-center justify-between gap-4">
          <Link to="/" className="-m-1 flex items-center gap-3 rounded-lg p-1">
            <Logo className="size-8" />
            <span className="text-sm whitespace-nowrap tracking-[-0.015em] sm:text-[0.9375rem]">
              <span className="font-semibold text-slate-900 dark:text-white">{BRAND}</span>{' '}
              <span className="font-normal text-slate-500 dark:text-slate-400">{PRODUCT}</span>
            </span>
          </Link>
          <PrivacyBadge />
        </header>

        <main id="main" tabIndex={-1} className="flex-1 pt-8 sm:pt-12">
          <Outlet />
        </main>

        <footer className="mt-16 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 max-xs:gap-x-3 border-t border-slate-900/[0.07] pt-6 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
          <nav aria-label="Carrier Label Croppers">
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 max-xs:gap-x-3">
              {CARRIERS.map(c => (
                <li key={c.slug}>
                  <Link
                    to={carrierPath(c.slug)}
                    className="inline-flex min-h-6 items-center whitespace-nowrap transition-colors hover:text-slate-900 dark:hover:text-slate-100">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <VersionLink />
        </footer>
      </div>
    </div>
  );
}
