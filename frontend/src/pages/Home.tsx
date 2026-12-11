import { FAQ } from '@shared/faq';
import { Icon } from '@/components/Icon';
import { LabelCropper } from '@/components/LabelCropper';
import { Card } from '@/components/ui';
import { useRouteMeta } from '@/lib/use-route-head';

const STEPS = [
  { title: 'Add Your Labels', body: 'Drop label PDFs or images. Multi-page PDFs and many files at once are fine.' },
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
    <h2 id={id} className="text-2xl font-semibold tracking-[-0.02em] text-balance text-slate-900 sm:text-3xl dark:text-white">
      {children}
    </h2>
  );
}

export function Home() {
  const { h1 } = useRouteMeta();

  return (
    <>
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">{h1}</h1>
        <p className="mt-4 max-w-2xl text-base text-pretty text-slate-600 sm:mt-5 sm:text-lg sm:leading-relaxed dark:text-slate-400">
          Turn letter‑size label PDFs from USPS, UPS, FedEx, Amazon, eBay, Etsy and more into print‑ready 4 × 6 thermal labels. Everything happens in your
          browser, so your labels stay private.
        </p>
        <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2.5 text-sm font-medium text-slate-700 dark:text-slate-300">
          {['Free, No Sign-Up', 'No Upload', 'No Watermark', 'No Daily Limit'].map(point => (
            <li key={point} className="flex items-center gap-1.5">
              <Icon name="check" className="size-4 text-emerald-600 dark:text-emerald-400" />
              {point}
            </li>
          ))}
        </ul>
      </div>

      <Card className="mt-8 sm:mt-10">
        <LabelCropper />
      </Card>

      <section aria-labelledby="how" className="mt-16 sm:mt-20">
        <SectionTitle id="how">How It Works</SectionTitle>
        <ol className="mt-6 grid gap-8 sm:mt-8 sm:grid-cols-3 sm:gap-6 lg:gap-10">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-semibold text-white">{i + 1}</span>
              <div className="min-w-0">
                <h3 className="font-semibold leading-8 text-slate-900 dark:text-white">{step.title}</h3>
                <p className="mt-1 text-sm/6 text-pretty text-slate-600 dark:text-slate-400">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="why" className="mt-16 sm:mt-20">
        <SectionTitle id="why">Why Use ShipLabel Crop</SectionTitle>
        <ul className="mt-6 grid gap-x-10 gap-y-8 sm:mt-8 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(f => (
            <li key={f.title}>
              <h3 className="font-semibold text-slate-900 dark:text-white">{f.title}</h3>
              <p className="mt-1.5 text-sm/6 text-pretty text-slate-600 dark:text-slate-400">{f.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="faq" className="mt-20 sm:mt-28">
        <SectionTitle id="faq">Frequently Asked Questions</SectionTitle>
        <div className="mt-4 divide-y divide-slate-900/10 border-t border-slate-900/10 dark:divide-white/10 dark:border-white/10">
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
