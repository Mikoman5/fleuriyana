import { useEffect, useRef, type ImgHTMLAttributes } from 'react';

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { blob: Blob };

/**
 * <img> for a stored Blob. The object URL is created and revoked by the same effect,
 * so it never leaks and stays correct when React mounts effects twice (StrictMode).
 */
export function BlobImage({ blob, alt, ...rest }: Props) {
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const img = ref.current;
    if (!img) return;
    const url = URL.createObjectURL(blob);
    img.src = url;
    return () => {
      img.removeAttribute('src');
      URL.revokeObjectURL(url);
    };
  }, [blob]);

  return <img ref={ref} alt={alt} {...rest} />;
}
