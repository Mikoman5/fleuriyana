import { Blob as NodeBlob } from 'node:buffer';
import { describe, expect, it, vi } from 'vitest';

// Pretend to be the Android app: record what gets written and shared.
const written: { op: string; data: string }[] = [];
let shareError: Error | null = null;
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Filesystem: {
    writeFile: async ({ data }: { data: string }) => void written.push({ op: 'write', data }),
    appendFile: async ({ data }: { data: string }) => void written.push({ op: 'append', data }),
    getUri: async ({ path }: { path: string }) => ({ uri: `file:///cache/${path}` }),
  },
}));
const shared: unknown[] = [];
vi.mock('@capacitor/share', () => ({
  Share: {
    share: async (opts: unknown) => {
      if (shareError) throw shareError;
      shared.push(opts);
    },
  },
}));

const { saveBackupFile, toBase64 } = await import('./download');


describe('saving a backup on Android', () => {
  it('writes in chunks that join back into exactly the original bytes', async () => {
    written.length = 0;
    shared.length = 0;
    const bytes = new Uint8Array(7 * 1024 * 1024 + 5).map((_, i) => (i * 31) % 256); // 3 chunks
    const ok = await saveBackupFile(new NodeBlob([bytes]) as unknown as Blob, 'fleuriyana-backup-2026-10-07.zip', 'Fleuriyana');

    expect(ok).toBe(true);
    expect(written.map((w) => w.op)).toEqual(['write', 'append', 'append']);
    const joined = Buffer.concat(written.map((w) => Buffer.from(w.data, 'base64')));
    expect(joined.equals(Buffer.from(bytes))).toBe(true);
    expect(shared[0]).toEqual({ title: 'Fleuriyana', files: ['file:///cache/backups/fleuriyana-backup-2026-10-07.zip'] });
  });

  it('treats closing the share sheet as "not saved", not as an error', async () => {
    shareError = new Error('Share canceled');
    expect(await saveBackupFile(new NodeBlob(['x']) as unknown as Blob, 'b.zip', 'Fleuriyana')).toBe(false);
    shareError = new Error('Something broke');
    await expect(saveBackupFile(new NodeBlob(['x']) as unknown as Blob, 'b.zip', 'Fleuriyana')).rejects.toThrow('Something broke');
    shareError = null;
  });

  it('base64-encodes large arrays without overflowing the call stack', () => {
    const big = new Uint8Array(200_000).fill(65);
    expect(toBase64(big)).toBe(btoa('A'.repeat(200_000)));
  });
});
