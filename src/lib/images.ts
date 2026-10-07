import type { NewPhoto } from '../data/types';

const FULL_MAX = 1600;
const THUMB_MAX = 480;
const QUALITY = 0.82;

export class ImageReadError extends Error {}

/** Longest side scaled down to `max`; never scaled up. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

function encode(bitmap: ImageBitmap, max: number): Promise<Blob> {
  const size = fitWithin(bitmap.width, bitmap.height, max);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new ImageReadError('No 2D canvas'));
  ctx.drawImage(bitmap, 0, 0, size.width, size.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new ImageReadError('Could not encode image'))),
      'image/jpeg',
      QUALITY,
    ),
  );
}

/**
 * Turn a camera/gallery file into a compressed full image plus a thumbnail.
 * Phone photos are 3–12 MB; this keeps ~50 orchids × several photos small on the device.
 * EXIF rotation is applied so portrait shots don't come out sideways.
 */
export async function processImage(file: Blob): Promise<NewPhoto> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new ImageReadError('Unsupported or damaged image');
  }
  try {
    const full = await encode(bitmap, FULL_MAX);
    const thumb = await encode(bitmap, THUMB_MAX);
    return { full, thumb };
  } finally {
    bitmap.close();
  }
}
