# CLAUDE.md

ShipLabel Crop: a free, private shipping label cropper. Hono + React 19 + Tailwind CSS 4, built by
one Vite pipeline and deployed as a single Worker. The Worker only serves server-rendered pages; every
label is read, detected, cropped and exported in the browser with pdf.js and pdf-lib. No file, address
or tracking number is ever sent to the server, and the product copy promises that: keep it true.

The code carries almost no comments; the rules live here. Keep comments minimal and record any rule
a change must keep in this file. Tool directives (`biome-ignore`, `@ts-`, `/// <reference>`) stay.

## Commands

```sh
pnpm dev                    # Vite dev server, frontend + Worker on one origin, always :5173
pnpm build                  # wrangler types + frontend tsc + vite build -> dist/
pnpm typecheck              # wrangler types + tsc for worker, frontend and e2e
pnpm lint                   # biome check .
pnpm test                   # vitest inside workerd
pnpm e2e                    # Playwright against pnpm dev (local only)
pnpm exec vitest run tests/api.test.ts -t "name"   # single test
```

Document tests read the built shell: run `pnpm build` before `pnpm test` after touching
`frontend/index.html` (no build means every document returns 503).

## Hard rules

- Biome only (no ESLint/Prettier). It reports unused code as a warning and exits 0, so
  `noUnusedLocals`/`noUnusedParameters` are what fail CI on dead code.
- Keep the Hono method chain unbroken, in each router and in `src/index.ts`'s `.route()` chain.
  Separate `app.get(...)` statements lose route types and break the client.
- Use the RPC client (`hc`); never hand-typed `fetch`.
- Every route in `App.tsx` needs an entry in `src/shared/seo.ts`.
- No `style={{...}}` props: the CSP has no `unsafe-inline`. Use Tailwind classes.
- Labels never leave the device: no API route accepts files, and no label data goes into requests,
  logs or analytics. Anything server-side (storage, uploads, OCR) needs an explicit product decision.
- `pdfjs-dist` and `pdf-lib` load only through `lib/pdfjs.ts`, behind `import.meta.env.SSR`, so they
  stay out of the Worker bundle. Never import them statically or from server-rendered code paths.
- Client work stays bounded: `LIMITS` in `lib/label-sources.ts` caps files, pages and bytes per batch;
  release preview object URLs (`releasePage`, `forgetPreview`) whenever a page leaves state.
- Never delete `frontend/public/_headers` or remove `run_worker_first`.
- Tests run in real `workerd`: no jsdom, no runtime mocks, no `@cloudflare/workers-types`.
- No `vite build` inside `frontend/`; bundling happens at the root.
- `dependencies` only for what ships in the Worker (e.g. `hono`); everything else is a dev dependency.
  React also ships in the Worker for server rendering; it stays in `frontend/package.json`.
- No CORS middleware: the app is same-origin by design.
- Nothing may flash on load, on any page. Every document is server-rendered and its CSS is linked
  from `index.html` (never imported from JS). The first render must match on server and client: no
  `window`, `document`, storage, `Date.now()` or random values in render or `useState` initializers;
  read them in effects. Loading states are skeletons, not empty space.
- No React Router `<ScrollRestoration>`: it scrolls to the top at hydration before restoring, so a
  reload flashes the top of the page. The browser restores scroll; `useScrollReset` handles links.

## Architecture

### Build and workspace

`vite.config.ts` (root) sets `root: "frontend"`; `@cloudflare/vite-plugin` reads `wrangler.jsonc` and
builds `dist/client/` plus the Worker in one `vite build`. Vite plugins live in the root
`package.json`. Two pnpm packages (`.` and `frontend/`) exist only for separate tsconfig and
dependency concerns; shared compiler options go in `tsconfig.base.json`.

`vite.config.ts` also injects `__BUILD_VERSION__` (`{ commit, dirty }`, shown in the footer) and
`__BUILD_YEAR__` (the footer copyright), so render code never reads the clock.

### Layout

```
src/index.ts             Middleware, then one .route() chain; exports AppType
src/routes/health.ts     GET /api/health (uptime checks); the only API route
src/routes/shell.ts      Catch-all: JSON 404 for /api, files to ASSETS, documents via renderDocument
src/document.ts          Streams each route's <head> and server-rendered app into the shell
src/ssr.d.ts             Types `@ssr` for the Worker tsconfig, which has no DOM or JSX
src/shared/              DOM-free, Workers-free code imported by both sides (seo.ts, faq.ts)
src/http/                response.ts (error envelope), html.ts
src/middleware/          headers.ts (CSP, nonce, HSTS, cache), request-policy.ts (guards)
frontend/src/
  App.tsx                Route table (`routes`), shared by main.tsx and entry-server.tsx
  main.tsx               Hydrates the server render (`data-ssr`), else renders from scratch
  entry-server.tsx       renderApp(request): the route tree rendered to HTML in the Worker
  components/ui/         Primitives, re-exported from index.ts
  components/            Layout, ErrorBoundary, Logo, Icon, LabelCropper (the tool), LabelCard,
                         CropEditor (SVG crop box), ResultPreview (canvas of the printed label)
  pages/                 One named export per route
  lib/                   label-geometry.ts (pure: detection, coordinates, layouts, placement),
                         label-items.ts (pure reducer + settings), label-page.ts (LabelPage type),
                         label-sources.ts (read files),
                         label-output.ts (build PDF/PNG), print.ts, pdfjs.ts (lazy loaders), zip.ts, canvas.ts
tests/                   Vitest (*.test.ts); helpers.ts
e2e/                     Playwright (*.e2e.ts); fixtures.ts blocks off-localhost requests
```

Component files are PascalCase after their main export; all other files are kebab-case. Group by
kind (`components/`, `pages/`, `lib/`), not by feature. Self-contained widgets own their state.

### Aliases and imports

`@/*` → `frontend/src/`, `@worker` → `src/index.ts`, `@shared/*` → `src/shared/`, `@ssr` →
`frontend/src/entry-server.tsx`. Declare an alias in `vite.config.ts` **and** the tsconfigs (`@`,
`@shared` and `@ssr` also in `vitest.config.ts`; the Worker tsconfig types `@ssr` through
`src/ssr.d.ts`, so keep that in step with `renderApp`); `paths` need a
leading `./` (no `baseUrl`). The chain Vite's config loader imports (`vite-plugins.ts` →
`src/shared/seo.ts`) uses explicit `.ts` specifiers; everything else is extensionless.

### API and errors

Handlers do HTTP only. Errors go through `apiError(c, status, code, message)` →
`{ success: false, error: { code, message } }`. Never annotate a handler's return as `Response`.
`onError` reshapes `HTTPException`s into the envelope and never echoes `err.message`. The frontend
makes no API calls today; if it needs one, add an `hc<AppType>` client rather than raw `fetch`.

### Label pipeline

1. `readSource` renders each PDF page (pdf.js) or image to a preview canvas of ≤1200px, keeps a JPEG
   object URL and a coarse ink grid (~240 cells on the long side). Sizes are in PDF points for PDFs and
   pixels for images, in the page's displayed (rotated) orientation.
2. `detectCrops` runs an XY-cut over the ink grid and scores every contiguous run of bands by aspect
   and physical size against the layout's slot; near-equal, non-overlapping winners become separate
   labels (two-up pages). Modes: `label`, `trim`, `page`. The margin is added after detection.
3. `itemsReducer` holds pages and crop items. Changing size, detection or margin re-detects pages whose
   items the user has not touched (`edited`); removing an item locks its page's remaining items.
4. `buildPdf` embeds the source page clipped to the crop (`viewRectToPdf` maps view → PDF space, page
   `/Rotate` included) so output stays vector; images and PDFs pdf-lib cannot parse fall back to a
   ≤2400px raster. Rotation is clockwise relative to the displayed page: `autoRotation` matches the
   slot's orientation, user turns add to it. PNG export renders that PDF at 300 DPI.

`label-geometry.ts`, `label-items.ts`, `label-page.ts` and `zip.ts` stay DOM-free so Vitest can cover
them; keep DOM types out of anything they import.

### Documents and routing

`run_worker_first` sends every document to the Worker; hashed assets and fixed-name files in
`frontend/public/` are excluded. **A new file in `frontend/public/` needs a `!/` exclusion**, or each
request costs an invocation.

The site has one tool page, `/`; carrier-specific pages were dropped because the cropper treats every
carrier the same. The FAQ (also emitted as FAQPage JSON-LD) lives in `src/shared/faq.ts`; keep claims
accurate and general.

`renderDocument` streams title, description, OG/Twitter tags, robots, canonical and JSON-LD from
`resolveRouteMeta(pathname)`, and puts `renderApp(request)` into `#root` with `data-ssr`, which the
client hydrates. If the server render throws, it logs and falls back to an `sr-only` crawler body
and the client renders from scratch. The render emits no inline scripts (`hydrate={false}`, no
loaders), so it needs no nonce; adding loaders means passing hydration data under the nonce.
`useRouteHead()` (called once, in `Layout`) reapplies the head on client navigation. Pages never set
their own head; they may read `useRouteMeta()`.

- HTMLRewriter only rewrites tags that exist: removing a meta tag from `index.html` removes it everywhere.
- `index.html` comments are stripped at build. `sitemap.xml` is generated from `ENTRY_POINTS`.
- `SITE_ORIGIN` in `seo.ts` feeds canonicals, `og:url` and the sitemap; `robots.txt` restates it.
- `boot.css` holds first-paint colours and `.sr-only`; keep it tiny and in step with `Layout`. Its
  unlayered `.sr-only` beats Tailwind's `not-sr-only`, so hide responsively with `max-*:sr-only`.
- `viewport-fit=cover` is on; edge elements pad with `env(safe-area-inset-*)`.

### Generated types

`worker-configuration.d.ts` (gitignored) defines `Env`; regenerate with `pnpm types` after editing
`wrangler.jsonc`. `src/vite-env.d.ts` declares `import.meta.env` by hand to keep DOM types out of the
Worker.

## UI

Every screen works from 320px wide (the floor: `body` has `min-width: 20rem`; below 380px the `max-xs:`
variant tightens padding) up to large desktops: no sideways scroll, no clipped text, touch
and pointer both comfortable. Check 320, 768 and 1440 before finishing. UI copy is professional,
concise and friendly, in Title Case for headings, labels and buttons.

Primitives in `components/ui/` accept `ComponentProps<element>`, spread props and compose `className`
onto a `base` constant. Reuse them instead of copying class strings.

- `Card`. Cards are `@container`s: size card internals with container variants (`@xs:`, `@md:`), not
  viewport breakpoints.
- `Button` / `ButtonLink`: `variant` and `size`; size with `size`, never padding classes. Defaults to
  `type="button"`. While an action is in flight use `aria-disabled` and ignore the click, not
  `disabled`, which drops keyboard focus.
- `Select`: a themed select-only combobox (`role="combobox"` + `listbox`, `aria-activedescendant`)
  labelled by `labelId`. It owns the keyboard contract (arrows, Home/End, PageUp/Down, Enter/Space,
  Escape, Tab, type-ahead) and flips its popup up or right when it would leave the viewport.

A loading state renders the final markup around sample text of similar length, so placeholders share
the real line metrics, then swaps values in with an opacity-only fade. Never size a placeholder by guesswork: any mismatch shows as a layout shift. `html` reserves the
scrollbar gutter for the same reason.
The cropper renders only static markup on the server (settings and the drop zone); everything that
depends on files appears after user action, so nothing shifts on load. Positions inside the crop
editor are SVG attributes (`viewBox` in page units), never inline styles, because of the CSP. The
whole window accepts dropped files while the cropper is mounted, and a click anywhere in the drop zone
opens the file picker (keyboard users use Choose Files). There is no paste: iOS asks for a
second confirmation on every clipboard read, so the feature was dropped.
The crop box is keyboard operable: arrows move it, Shift+arrows resize, Alt for fine steps.

Order inside the tool card: the full drop zone (only with no labels), an `sr-only` status live
region, errors, the label cards (1 column, 2 from `sm`, 3 from `xl`), the compact Add More Labels
drop zone (once labels exist), settings (2 across from `@min-[21rem]`, 4 from `@min-[42.5rem]`,
stacked below: the narrowest widths where the longest option fits on one line; re-measure them if
option labels change), then a bar (in flow at every width, never sticky) with the count and Clear All
(once labels exist) on one line, then Print and Download. The count adds the size and pages only from
`@min-[38.75rem]`, so it never wraps (measured with "2 per Letter Page"). Download shows only
"Download"; the format stays in its accessible name. Errors stay visible in the red list above the
labels. The bar always renders; with no labels Print and Download are `disabled`. The compact drop
zone keeps its text and Choose Files on one row (the button goes icon-only below `@min-[19.75rem]`
of the zone) and mounts when the first labels arrive and takes focus (without scrolling) if focus fell to `body`.
Card actions are icon buttons with `title` and an accessible name,
showing text only when the card is wide enough.

Print builds the same PDF as Download, renders each sheet to a 300 DPI PNG and prints the page
itself: `lib/print.ts` appends a hidden `.print-sheets` container and `index.css` shows only it under
`@media print`, with a named `@page` per layout so the dialog gets the exact paper size. Never print a
PDF in a frame: Chrome sizes it at 96/72 (4×6 shows as 5.33×8). Keep those `@page` rules in step with
`LAYOUTS`. On iOS, Print shares the PDF instead (`sharePdf`, then Print in the share sheet): iOS
ignores `@page` size and margins and always adds the URL, date and page number to a printed web page.
If iOS cannot share files, and in any engine without named pages, `print.ts` sets `data-fit` and each
sheet scales to fit one page. If printing or sharing throws (iOS refuses `share` once the tap is too
old), the PDF downloads instead with a message.

Leaving the page with labels loaded asks first: route changes go through `useBlocker` (a confirm
dialog) and closing or reloading the tab triggers `beforeunload`. Labels live only in memory.

The header shows a privacy badge (shortened below 400px). The footer has only the brand
block and a bottom row with the copyright and the running commit.

### Errors

Route `errorElement`s handle errors (`RouteCrashPage`): a pathless wrapper route keeps the layout,
the layout route's own `errorElement` renders standalone, and a thrown 404 renders `NotFound`.
`ErrorBoundary` only guards what sits outside the router. Never show `error.message` to visitors. If
you add `lazy` routes, resolve a failed import to a component that rethrows on render.

### Accessibility (WCAG 2.2 AA)

- Keep the skip link and `<main id="main" tabIndex={-1}>`; pages render inside that `main`.
- Keep the global `:focus-visible` ring; never `focus:outline-none` a control.
- `prefers-reduced-motion` collapses all animation in `index.css`.
- Text on light surfaces is `slate-500` or darker (`slate-400` fails 4.5:1).
- Touch targets are at least 24px. Scrollable regions are keyboard-focusable.
- No ARIA role without its keyboard contract.
- Form fields have a visible label or `sr-only` label, a 3:1 boundary (`Input` handles it), and on
  error `aria-invalid` plus `aria-describedby` pointing at the message.
- Announce async results (files read, labels found, downloads, failures) through an `aria-live` region.
- Nothing moves or auto-updates for more than 5 s without a pause control: no infinite animations or
  spinners; progress is text.
- Text must survive WCAG text-spacing overrides: use `min-h-*`, not fixed heights, around text.
- `e2e/a11y.e2e.ts` runs axe with the WCAG 2.2 AA tags on every page, light and dark, at 320 and
  1440px, after loading settles. Add new routes to its `PAGES`. Axe catches only part of WCAG; the
  rules above still apply.

## Security

| Scope         | Source                     | Policy                                           |
| ------------- | -------------------------- | ------------------------------------------------ |
| `/api/*`      | `API_CSP` in `headers.ts`  | `default-src 'none'`, `X-Robots-Tag: noindex`    |
| Documents     | `documentCsp(nonce)`       | App policy plus a per-request `script-src` nonce |
| Static assets | `frontend/public/_headers` | App policy without the nonce                     |

The document CSP and `_headers` must match byte for byte minus the nonce (`api.test.ts` asserts
it). Documents never get `default-src 'none'`. The nonce exists only for Cloudflare's injected
scripts. Drop the `cloudflareinsights` hosts from both files if Web Analytics is unused.

- `responsePolicy` is registered before `securityHeaders` so it has the last word. It omits the CSP
  under `pnpm dev` (gate on `MODE === 'development'`, not `DEV`, which vitest also sets) and sends
  HSTS only over https.
- `sameOriginGuard` refuses mutating requests with a foreign `Sec-Fetch-Site` or `Origin` (covers JSON,
  unlike `hono/csrf`). `requestBodyLimit` caps `/api/*` bodies at 64 KB.
- `Permissions-Policy` denies camera, microphone, geolocation, payment and USB in both header sources.
- `img-src` allows `blob:` for label previews and print sheets. pdf.js runs with `useWasm: false` and its worker is a
  same-origin asset, so the CSP needs no `wasm-unsafe-eval`, `worker-src` or `unsafe-eval`.

## SEO and caching

- Robots policies: `index`, `noindex-follow`, `noindex`. Keep private pages out with `noindex`, not
  `robots.txt`. Add follow links for interior pages in `crawlLinksFor`.
- No `og:image` yet: add a 1200×630 PNG, tags in `index.html`, rewrites in `document.ts` and
  `use-route-head.ts`, and switch `twitter:card` to `summary_large_image`.
- Icons (`favicon.svg`, `apple-touch-icon.png` square and opaque, `icon-192/512.png`) draw the same
  mark as `Logo.tsx`; regenerate all of them on a rebrand.
- `/assets/*` is immutable for a year; fixed-name files revalidate daily. Documents get
  `s-maxage=300, must-revalidate` and a per-route ETag (never pass the shell's ETag through). API
  responses default to `no-store`.

## Testing

Vitest runs in `workerd` with its own bindings (not `.dev.vars`) and its own `__BUILD_VERSION__` and `__BUILD_YEAR__`,
and receives the `_headers` and `App.tsx` source as bindings. Outbound `fetch` returns 502; stub it
when needed. The root tsconfig maps `@/*` so tests can import the DOM-free `lib/` modules; never import
a module that touches the DOM from a test.

Test the full request cycle with `request` / `postJson` / `errorCode` from `tests/helpers.ts`; don't
import handlers. `SELF` bypasses `run_worker_first` and `_headers`; document tests need a build.

Playwright files are `*.e2e.ts` (Vitest collects `*.test.ts`). They reuse `pnpm dev` on :5173, block
off-localhost requests and keep no screenshot baselines. `cropper.e2e.ts` uploads a generated two-page
label PDF (`label-pdf.ts`) and checks detection, editing, both downloads and axe with labels loaded.
`layout.e2e.ts` checks for sideways scroll at 320, 768 and 1440px; `a11y.e2e.ts` runs
`@axe-core/playwright`. Both list routes in `PAGES`.

## Deployment

- `deploy:worker` passes `-c dist/shiplabel_crop/wrangler.json`; the folder follows the
  Worker `name` (dashes → underscores). A bare `wrangler deploy` silently re-bundles from
  `wrangler.jsonc` instead of shipping the Vite build.
- `compatibility_date` is capped by the `workerd` that `@cloudflare/vitest-plugin` pins; a later date
  fails every test. Check `pnpm why workerd -r` and run `pnpm test` after a bump.
- `--env` is ignored by the generated config. Use the plugin's `config` customizer (function form).
- No bindings beyond `ASSETS`, no D1 and no secrets. The site lives at
  `https://shiplabel-crop.jamesruddick.workers.dev`; a domain change updates `SITE_ORIGIN` in `seo.ts`,
  the sitemap URL in `robots.txt` and `og:url` in `index.html`.
- Production deploys from GitHub through Cloudflare Workers Builds: build command `pnpm build`,
  deploy command `pnpm run deploy:worker` (never a bare `wrangler deploy`, see above).
- CI (`.github/workflows/ci.yml`): `types` → `lint` → `typecheck` → `build` → `test` → dry-run
  deploy, with `pnpm audit` as a separate job. Actions are pinned to commit SHAs; update the SHA and
  its `# vX.Y.Z` comment together. Node comes from `.node-version`.
- Dependabot covers npm (one entry for the whole workspace) and Actions weekly. Its `cooldown` is the
  supply-chain guard that binds; pnpm's `minimumReleaseAge` does not apply to Dependabot.
