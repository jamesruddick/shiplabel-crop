const PREFERRED_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp'];

const EXTENSIONS: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
};

export class ClipboardUnavailable extends Error {}

function canReadClipboard(): boolean {
  return typeof navigator.clipboard?.read === 'function';
}

export async function readClipboardFiles(): Promise<File[]> {
  if (!canReadClipboard()) throw new ClipboardUnavailable();
  const items = await navigator.clipboard.read();
  const files: File[] = [];
  for (const item of items) {
    const type = PREFERRED_TYPES.find(t => item.types.includes(t));
    if (!type) continue;
    const blob = await item.getType(type);
    files.push(new File([blob], `pasted-label-${files.length + 1}.${EXTENSIONS[type]}`, { type }));
  }
  return files;
}

export function pastedFiles(data: DataTransfer | null): File[] {
  if (!data) return [];
  if (data.files.length > 0) return [...data.files];
  return [...data.items].flatMap(item => {
    const file = item.kind === 'file' ? item.getAsFile() : null;
    return file ? [file] : [];
  });
}
