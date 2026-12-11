import { describe, expect, it } from 'vitest';
import { crc32, zipStore } from '@/lib/zip';

describe('zip writer', () => {
  it('computes the standard CRC-32', () => {
    expect(crc32(new TextEncoder().encode('hello'))).toBe(0x3610a686);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it('writes stored entries with a central directory that points back at them', () => {
    const data = [new TextEncoder().encode('first'), new TextEncoder().encode('second file')];
    const zip = zipStore([
      { name: 'a.png', data: data[0] as Uint8Array },
      { name: 'b.png', data: data[1] as Uint8Array },
    ]);
    const view = new DataView(zip.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);

    const end = zip.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);
    const centralOffset = view.getUint32(end + 16, true);
    expect(view.getUint32(centralOffset, true)).toBe(0x02014b50);

    const secondLocal = view.getUint32(centralOffset + 46 + 5 + 42, true);
    expect(view.getUint32(secondLocal, true)).toBe(0x04034b50);
    expect(new TextDecoder().decode(zip.slice(secondLocal + 30, secondLocal + 35))).toBe('b.png');
    expect(new TextDecoder().decode(zip.slice(secondLocal + 35, secondLocal + 46))).toBe('second file');
  });
});
