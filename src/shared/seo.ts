import { CARRIERS, carrierBySlug, FAQ } from './carriers.ts';

export const SITE_NAME = 'ShipLabel Crop';
export const SITE_ORIGIN = 'https://shiplabel-crop.jamesruddick.workers.dev';

const DEFAULT_DESCRIPTION =
  'Crop shipping labels to 4×6 for free. Turn USPS, UPS, FedEx, Amazon, eBay and Etsy label PDFs into print-ready thermal labels in your browser, with no upload or sign-up.';

type RobotsPolicy = 'index' | 'noindex-follow' | 'noindex';

export type RouteMeta = {
  title: string;
  description: string;
  canonical?: string;
  robots: RobotsPolicy;
  h1: string;
  jsonLd: unknown[];
  status: 200 | 404;
};

const PREVIEW_DIRECTIVES = 'max-image-preview:large, max-snippet:-1, max-video-preview:-1';

export function robotsContent(policy: RobotsPolicy): string {
  if (policy === 'noindex') return 'noindex, nofollow';
  if (policy === 'noindex-follow') return 'noindex, follow';
  return `index, follow, ${PREVIEW_DIRECTIVES}`;
}

export const NOT_FOUND_TITLE = 'Page Not Found';

export function documentTitle(meta: Pick<RouteMeta, 'title'>): string {
  return meta.title === SITE_NAME ? SITE_NAME : `${meta.title} - ${SITE_NAME}`;
}

export const carrierPath = (slug: string): string => `/crop/${slug}`;

function toolJsonLd(name: string, description: string, path: string): unknown[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name,
      description,
      url: `${SITE_ORIGIN}${path}`,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ.map(item => ({ '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a } })),
    },
  ];
}

type StaticMeta = Omit<RouteMeta, 'status' | 'canonical'>;

const HOME_H1 = 'Crop Shipping Labels to 4×6, Free and Private';

const ROUTES: Record<string, StaticMeta> = {
  '/': {
    title: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    robots: 'index',
    h1: HOME_H1,
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: `${SITE_ORIGIN}/` },
      ...toolJsonLd(SITE_NAME, DEFAULT_DESCRIPTION, '/'),
    ],
  },
};

function carrierMeta(slug: string): StaticMeta | undefined {
  const carrier = carrierBySlug(slug);
  if (!carrier) return undefined;
  const title = `Crop ${carrier.name} Shipping Labels to 4×6`;
  const description = `Free ${carrier.name} label cropper. Turn ${carrier.name} label PDFs into print-ready 4×6 thermal labels in your browser, with no upload, watermark or sign-up.`;
  return { title, description, robots: 'index', h1: `${carrier.name} Label Cropper`, jsonLd: toolJsonLd(title, description, carrierPath(slug)) };
}

function normalize(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname || '/';
}

export function resolveRouteMeta(pathname: string): RouteMeta {
  const path = normalize(pathname);
  const carrierSlug = /^\/crop\/([a-z0-9-]+)$/.exec(path)?.[1];
  const route = ROUTES[path] ?? (carrierSlug ? carrierMeta(carrierSlug) : undefined);
  if (route) {
    return { ...route, canonical: route.robots === 'index' ? path : undefined, status: 200 };
  }
  return {
    title: NOT_FOUND_TITLE,
    description: 'Nothing lives at this address.',
    robots: 'noindex',
    h1: NOT_FOUND_TITLE,
    jsonLd: [],
    status: 404,
  };
}

export const ENTRY_POINTS: { href: string; label: string }[] = [
  { href: '/', label: 'Shipping Label Cropper' },
  ...CARRIERS.map(c => ({ href: carrierPath(c.slug), label: `${c.name} Label Cropper` })),
];

export function crawlLinksFor(_pathname: string): { href: string; label: string }[] {
  return [...ENTRY_POINTS];
}
