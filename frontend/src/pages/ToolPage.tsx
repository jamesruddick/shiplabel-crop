import { CARRIERS, type Carrier, FAQ } from '@shared/carriers';
import { carrierPath } from '@shared/seo';
import { Link } from 'react-router';
import { Icon } from '@/components/Icon';
import { LabelCropper } from '@/components/LabelCropper';
import { Card } from '@/components/ui';
import { useRouteMeta } from '@/lib/use-route-head';

const STEPS = [
  { title: 'Add Your Labels', body: 'Drop label PDFs or images, or paste a screenshot. Multi-page PDFs and many files at once are fine.' },
  { title: 'Check the Crop', body: 'Each label is found automatically. Drag the box to adjust it, rotate it, or split a page into more labels.' },
  { title: 'Download and Print', body: 'Get one print-ready PDF or PNG images. Print at 100% scale on 4 × 6 thermal labels or regular paper.' },
];

const FEATURES = [
  { title: 'Private by Design', body: 'Labels are cropped on your device. Addresses and tracking numbers never touch a server.' },
  { title: 'Sharp Barcodes', body: 'PDF labels stay vector, so barcodes scan cleanly at any printer resolution.' },
  { title: 'Batch Friendly', body: 'Crop up to 200 pages in one go, with two-label pages split automatically.' },
  { title: 'Any Label Size', body: '4 × 6 in, 4 × 4 in, 100 × 150 mm, 100 × 100 mm, or two labels per letter or A4 page.' },
  { title: 'Free for Good', body: 'No account, no watermark, no daily limit and no paid tier.' },
  { title: 'Works Everywhere', body: 'Runs in any modern browser on Windows, Mac, Chromebook, iPhone and Android.' },
];

function SectionTitle({ children, id }: { children: string; id: string }) {
  return (
    <h2 id={id} className="text-xl font-semibold tracking-tight text-balance text-slate-900 sm:text-2xl dark:text-white">
      {children}
    </h2>
  );
}

export function ToolPage({ carrier }: { carrier?: Carrier }) {
  const { h1 } = useRouteMeta();
  const intro =
    carrier?.intro ??
    'Turn letter-size label PDFs from USPS, UPS, FedEx, Amazon, eBay, Etsy and more into print-ready 4 × 6 thermal labels. Everything happens in your browser, so your labels stay private.';

  return (
    <>
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">{h1}</h1>
        <p className="mt-3 text-base text-pretty text-slate-600 sm:text-lg dark:text-slate-400">{intro}</p>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
          {['Free, No Sign-Up', 'No Upload', 'No Watermark'].map(point => (
            <li key={point} className="flex items-center gap-1.5">
              <Icon name="check" className="size-4 text-emerald-600 dark:text-emerald-400" />
              {point}
            </li>
          ))}
        </ul>
      </div>

      <Card className="mt-6 sm:mt-8">
        <LabelCropper />
      </Card>

      {carrier && (
        <section aria-labelledby="tips" className="mt-14 sm:mt-16">
          <SectionTitle id="tips">{`Tips for ${carrier.name} Labels`}</SectionTitle>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {carrier.tips.map(tip => (
              <li key={tip} className="flex gap-2.5 text-sm text-pretty text-slate-700 dark:text-slate-300">
                <Icon name="check" className="mt-0.5 size-4 text-indigo-600 dark:text-indigo-400" />
                {tip}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="how" className="mt-14 sm:mt-16">
        <SectionTitle id="how">How It Works</SectionTitle>
        <ol className="mt-5 grid gap-6 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <span className="flex size-8 items-center justify-center rounded-full bg-indigo-600 text-sm font-semibold text-white">{i + 1}</span>
              <h3 className="mt-3 font-semibold text-slate-900 dark:text-white">{step.title}</h3>
              <p className="mt-1 text-sm text-pretty text-slate-600 dark:text-slate-400">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="why" className="mt-14 sm:mt-16">
        <SectionTitle id="why">Why Use ShipLabel Crop</SectionTitle>
        <ul className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(f => (
            <li key={f.title}>
              <h3 className="font-semibold text-slate-900 dark:text-white">{f.title}</h3>
              <p className="mt-1 text-sm text-pretty text-slate-600 dark:text-slate-400">{f.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="carriers" className="mt-14 sm:mt-16">
        <SectionTitle id="carriers">Works With Every Carrier</SectionTitle>
        <ul className="mt-5 flex flex-wrap gap-2">
          {CARRIERS.map(c => (
            <li key={c.slug}>
              <Link
                to={carrierPath(c.slug)}
                aria-current={c.slug === carrier?.slug ? 'page' : undefined}
                className="inline-flex min-h-9 items-center rounded-full bg-white px-3.5 text-sm font-medium text-slate-700 ring-1 ring-slate-900/10 transition-colors hover:bg-slate-50 hover:text-slate-900 aria-[current=page]:bg-indigo-600 aria-[current=page]:text-white aria-[current=page]:ring-indigo-600 dark:bg-white/5 dark:text-slate-200 dark:ring-white/15 dark:hover:bg-white/10">
                {c.name} Labels
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="faq" className="mt-14 sm:mt-16">
        <SectionTitle id="faq">Frequently Asked Questions</SectionTitle>
        <div className="mt-4 divide-y divide-slate-900/10 border-y border-slate-900/10 dark:divide-white/10 dark:border-white/10">
          {FAQ.map(item => (
            <details key={item.q} className="group py-1">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-2 font-medium text-slate-900 dark:text-white [&::-webkit-details-marker]:hidden">
                {item.q}
                <span aria-hidden="true" className="text-xl leading-none text-slate-500 transition-transform group-open:rotate-45 dark:text-slate-400">
                  +
                </span>
              </summary>
              <p className="pb-4 text-sm text-pretty text-slate-600 dark:text-slate-400">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
