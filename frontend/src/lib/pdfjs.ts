import type { PDFDocumentProxy } from 'pdfjs-dist';

type PdfJs = typeof import('pdfjs-dist');
type PdfLib = typeof import('pdf-lib');

const browserOnly = () => Promise.reject(new Error('PDF tools run in the browser only.'));

let pdfJs: Promise<PdfJs> | null = null;

function loadPdfJs(): Promise<PdfJs> {
  pdfJs ??= import.meta.env.SSR
    ? browserOnly()
    : Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(([lib, worker]) => {
        lib.GlobalWorkerOptions.workerSrc = worker.default;
        return lib;
      });
  pdfJs.catch(() => {
    pdfJs = null;
  });
  return pdfJs;
}

export function loadPdfLib(): Promise<PdfLib> {
  return import.meta.env.SSR ? browserOnly() : import('pdf-lib');
}

export async function openPdf(bytes: Uint8Array): Promise<PDFDocumentProxy> {
  const lib = await loadPdfJs();
  return lib.getDocument({ data: bytes, useWasm: false, enableXfa: false }).promise;
}

export function isPasswordError(err: unknown): boolean {
  return err instanceof Error && err.name === 'PasswordException';
}
