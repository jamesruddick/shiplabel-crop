# ShipLabel Crop

**Crop shipping labels to 4 × 6, free and private.**

Turn letter-size label PDFs from USPS, UPS, FedEx, Amazon, eBay, Etsy and more into print-ready
thermal labels. Everything happens in your browser, so your labels never leave your device.

**[Open ShipLabel Crop →](https://shiplabel-crop.jamesruddick.workers.dev)**

No account, no watermark, no daily limit.

## How It Works

1. **Add your labels.** Drop label PDFs or images onto the page, or click to choose files.
   Multi-page PDFs and many files at once are fine.
2. **Check the crop.** Each label is found automatically. Drag the box to adjust it, rotate it, or
   split a page into more labels.
3. **Print or download.** Print straight from the page, or download one PDF or a set of PNG images.
   Print at 100% scale on 4 × 6 thermal labels or regular paper.

## Features

- **Automatic detection.** Finds the label on a letter or A4 page and leaves out receipts and
  instructions. Pages with two labels are split into two.
- **Sharp barcodes.** PDF labels stay vector, so barcodes scan cleanly at any printer resolution.
  Images, and PDFs that can't be parsed, fall back to a high-resolution image.
- **Full control.** Drag the crop box or its corners, or use the arrow keys. Rotate, reset, duplicate
  or remove any label, and see exactly what will print before you print it.
- **Label sizes.** 4 × 6 in, 4 × 4 in, 100 × 150 mm, 100 × 100 mm, or two labels per letter or A4
  page.
- **Batches.** Up to 50 files and 200 pages at a time.
- **Downloads.** One combined PDF, or 300 DPI PNG images (zipped when there are several).
- **Works everywhere.** Any modern browser on Windows, Mac, Chromebook, iPhone or Android.

## Privacy

Your files are read, cropped and exported entirely in your browser. The server only delivers the web
page: it has no upload endpoint, no database and no storage, so addresses and tracking numbers are
never sent anywhere.

## Printing Tips

- Print at **100%** or **Actual Size**, and turn off **Fit to Page**, so barcodes keep their true scale.
- Set the paper size in the print dialog to match your labels, such as 4 × 6 in.
- If your printer feeds labels sideways, use **Rotate** on the label before printing.

## Development

ShipLabel Crop is a [Hono](https://hono.dev) app on Cloudflare Workers that server-renders a
[React 19](https://react.dev) front end styled with [Tailwind CSS 4](https://tailwindcss.com), all
built by one [Vite](https://vite.dev) pipeline. Labels are processed in the browser with
[pdf.js](https://mozilla.github.io/pdf.js/) and [pdf-lib](https://pdf-lib.js.org), which load only
when the first file is added.

### Getting Started

You'll need Node 26 or later and Corepack, which installs the pnpm version pinned in `package.json`.

```sh
corepack enable
pnpm install
pnpm dev
```

The app runs at <http://localhost:5173>.

To run the browser tests, install Chromium for Playwright once:

```sh
pnpm exec playwright install chromium
```

### Scripts

| Command            | What it does                                                 |
| ------------------ | ------------------------------------------------------------ |
| `pnpm dev`         | Starts the dev server (front end and Worker) on port 5173    |
| `pnpm build`       | Builds the client assets and the Worker into `dist/`         |
| `pnpm typecheck`   | Type-checks the Worker, the front end and the browser tests  |
| `pnpm lint`        | Checks formatting and lint rules with Biome                  |
| `pnpm format`      | Applies Biome formatting                                     |
| `pnpm test`        | Runs the Vitest suite inside a real `workerd` runtime        |
| `pnpm e2e`         | Runs the Playwright cropper, layout and WCAG 2.2 AA tests    |
| `pnpm e2e:report`  | Opens the last Playwright report                             |
| `pnpm types`       | Regenerates `worker-configuration.d.ts` after config changes |
| `pnpm deploy`      | Builds and deploys to Cloudflare                             |

### Project Structure

```
src/                 Worker: Hono app, health route, middleware, page rendering
  shared/            Route metadata and FAQ, shared with the front end
frontend/src/        React app
  components/        The cropper, label cards, crop editor, previews and layout
  lib/               Detection and geometry, file reading, PDF/PNG output, printing
frontend/public/     Static files: headers, icons, manifest, robots.txt
tests/               Vitest suite, run inside workerd
e2e/                 Playwright browser tests
```

### Deploying

Production deploys from GitHub through Cloudflare Workers Builds:

- **Build command:** `pnpm build`
- **Deploy command:** `pnpm run deploy:worker`

To deploy from your machine instead, run `pnpm deploy`. Don't use a bare `wrangler deploy`: it
re-bundles the Worker from `wrangler.jsonc` instead of shipping the Vite build.

To move the site to another domain, update `SITE_ORIGIN` in `src/shared/seo.ts`, the sitemap URL in
`frontend/public/robots.txt` and `og:url` in `frontend/index.html`.

## License

[MIT](LICENSE)
