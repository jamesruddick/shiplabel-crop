# ShipLabel Crop

A free, private shipping label cropper. Drop label PDFs or images from USPS, UPS, FedEx, DHL, Amazon,
eBay, Etsy, Shopify or Pirate Ship and get print-ready 4 × 6 thermal labels back. Everything runs in
the browser: labels are never uploaded, and there is no account, watermark or limit per day.

## Features

- **Automatic label detection.** Finds the label on a letter or A4 page and leaves out receipts and
  instructions. Pages with two labels are split into two.
- **Vector output.** PDF labels are clipped and placed without being redrawn, so barcodes stay sharp.
  Images and unreadable PDFs fall back to a high-resolution raster.
- **Adjustable.** Drag the crop box or its corners (or use the arrow keys), rotate, reset, duplicate
  or remove any label. The result preview shows exactly what will print.
- **Layouts.** 4 × 6 in, 4 × 4 in, 100 × 150 mm, 100 × 100 mm, or two labels per letter or A4 page.
- **Batches.** Up to 50 files and 200 pages at once, from multi-page PDFs, images or a pasted screenshot.
- **Downloads.** One combined PDF, or 300 DPI PNG images (as a ZIP when there are several).
- **Carrier pages.** `/crop/usps`, `/crop/ups`, `/crop/fedex` and others, each with tips and its own
  metadata for search.

## Stack

A [Hono](https://hono.dev) Worker serves server-rendered [React 19](https://react.dev) pages styled
with [Tailwind CSS 4](https://tailwindcss.com), built by one [Vite](https://vite.dev) pipeline and
deployed as a single Cloudflare Worker. Label processing uses
[pdf.js](https://mozilla.github.io/pdf.js/) and [pdf-lib](https://pdf-lib.js.org) in the browser,
loaded only when the first file is added. There is no database and there are no secrets.

## Quick start

Requires Node 26+ and Corepack (`corepack enable`), which pins pnpm to the version in `package.json`.

```sh
pnpm install
pnpm dev        # http://localhost:5173
```

## Scripts

| Command                     | Description                                                 |
| --------------------------- | ----------------------------------------------------------- |
| `pnpm dev`                  | Dev server (frontend + Worker) on port 5173                 |
| `pnpm build`                | Build client assets and the Worker into `dist/`             |
| `pnpm deploy`               | Build and deploy to Cloudflare                              |
| `pnpm typecheck`            | Type-check the Worker, frontend and e2e tests               |
| `pnpm lint` / `pnpm format` | Check or apply Biome formatting and lint rules              |
| `pnpm test`                 | Vitest suite against a real `workerd`                       |
| `pnpm e2e`                  | Playwright cropper, layout and WCAG 2.2 AA tests            |
| `pnpm types`                | Regenerate `worker-configuration.d.ts` after config changes |

## Project structure

```
src/                   Worker: Hono app, health route, middleware, document rendering
  shared/              Route metadata, carrier pages and FAQ (shared with the frontend)
frontend/src/          React app
  components/          LabelCropper, LabelCard, CropEditor, ResultPreview, layout
  lib/                 Detection and geometry, file reading, PDF/PNG output, ZIP writer
frontend/public/       Static files: _headers, icons, manifest, robots.txt
tests/                 Vitest suite, run inside workerd
e2e/                   Playwright browser tests
```

## Deploying

The site runs at <https://shiplabel-crop.jamesruddick.workers.dev>. To change the domain, update
`SITE_ORIGIN` in `src/shared/seo.ts` and the sitemap URL in `frontend/public/robots.txt`.

Deploy from GitHub with Cloudflare Workers Builds, using `pnpm build` as the build command and
`pnpm run deploy:worker` as the deploy command, or deploy locally with `pnpm deploy`.

## License

[MIT](LICENSE)
