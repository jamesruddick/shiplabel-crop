let frame: { element: HTMLIFrameElement; url: string } | null = null;

const FRAME_CLASSES = 'pointer-events-none fixed right-0 bottom-0 size-px opacity-0';
const PRINT_DELAY_MS = 250;
const LOAD_TIMEOUT_MS = 8_000;

export function releasePrintFrame(): void {
  if (!frame) return;
  frame.element.remove();
  URL.revokeObjectURL(frame.url);
  frame = null;
}

const SAFARI = /^((?!chrome|chromium|crios|fxios|android|edg).)*safari/i;

export function printsInPage(): boolean {
  return !window.matchMedia('(pointer: coarse)').matches && !SAFARI.test(navigator.userAgent);
}

export function openPrintTab(): Window | null {
  return window.open('', '_blank');
}

export function printPdf(data: Uint8Array, tab: Window | null): Promise<void> {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type: 'application/pdf' }));
  if (tab) {
    tab.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 10 * 60_000);
    return Promise.resolve();
  }
  releasePrintFrame();
  const element = document.createElement('iframe');
  element.className = FRAME_CLASSES;
  element.title = 'Labels for Printing';
  element.tabIndex = -1;
  element.setAttribute('aria-hidden', 'true');
  frame = { element, url };
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Print frame did not load.')), LOAD_TIMEOUT_MS);
    element.addEventListener(
      'load',
      () => {
        clearTimeout(timeout);
        setTimeout(() => {
          try {
            element.contentWindow?.focus();
            element.contentWindow?.print();
            resolve();
          } catch (err) {
            reject(err);
          }
        }, PRINT_DELAY_MS);
      },
      { once: true },
    );
    element.src = url;
    document.body.appendChild(element);
  });
}
