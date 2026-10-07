import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/** 3 MiB: a multiple of 3, so each chunk's base64 joins cleanly with the next. */
const CHUNK = 3 * 1024 * 1024;

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/**
 * Save a file in the browser via a temporary download link.
 */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser time to start the download before the URL goes away.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Hand the backup to the person: a download in the browser; on Android (where WebView
 * ignores download links) the file is written to the app's cache in chunks — so a large
 * backup never sits in memory as one huge string — and opened in the share sheet
 * (Google Drive, email, Files…). Returns false if she closed the share sheet.
 */
export async function saveBackupFile(blob: Blob, fileName: string, title: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    downloadBlob(blob, fileName);
    return true;
  }
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const path = `backups/${fileName}`;
  const chunk = (offset: number) => toBase64(bytes.subarray(offset, offset + CHUNK));
  await Filesystem.writeFile({ path, data: chunk(0), directory: Directory.Cache, recursive: true });
  for (let offset = CHUNK; offset < bytes.length; offset += CHUNK) {
    await Filesystem.appendFile({ path, data: chunk(offset), directory: Directory.Cache });
  }
  const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache });
  try {
    await Share.share({ title, files: [uri] });
    return true;
  } catch (e) {
    // Closing the share sheet rejects with "Share canceled"; that's a choice, not a failure.
    if (e instanceof Error && /cancel/i.test(e.message)) return false;
    throw e;
  }
}
