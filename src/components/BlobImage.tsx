import { useEffect, useLayoutEffect, useRef, type ImgHTMLAttributes } from 'react';

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  blob: Blob;
  /**
   * What the picture IS (e.g. photo id + size). The database hands back a new Blob object
   * every time anything refreshes; reloading the image for each one made it flicker on
   * Android. The image is only reloaded when this key changes.
   */
  cacheKey: string;
};

/**
 * <img> for a stored Blob. The object URL is created and revoked by the same effect,
 * so it never leaks and stays correct when React mounts effects twice (StrictMode).
 */
export function BlobImage({ blob, cacheKey, alt, ...rest }: Props) {
  const ref = useRef<HTMLImageElement>(null);
  const latestBlob = useRef(blob);
  useLayoutEffect(() => {
    latestBlob.current = blob;
  });

  useEffect(() => {
    const img = ref.current;
    if (!img) return;
    const url = URL.createObjectURL(latestBlob.current);
    img.src = url;
    return () => {
      img.removeAttribute('src');
      URL.revokeObjectURL(url);
    };
  }, [cacheKey]);

  return <img ref={ref} alt={alt} {...rest} />;
}
