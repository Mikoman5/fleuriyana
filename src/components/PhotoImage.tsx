import { usePhoto } from '../data/hooks';
import { BlobImage } from './BlobImage';
import { Icon } from './Icon';

type Props = {
  photoId: string | undefined;
  size: 'thumb' | 'full';
  alt: string;
  className?: string;
  iconSize?: number;
};

/** A saved photo, or a tinted orchid placeholder when there is none (or while it loads). */
export function PhotoImage({ photoId, size, alt, className = '', iconSize = 48 }: Props) {
  const photo = usePhoto(photoId);
  if (!photo) {
    return (
      <div className={`photo-placeholder ${className}`} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
        <Icon name="orchid" size={iconSize} />
      </div>
    );
  }
  return (
    <BlobImage
      blob={size === 'thumb' ? photo.thumb : photo.full}
      cacheKey={`${photo.id}:${size}`}
      alt={alt}
      className={`photo ${className}`}
    />
  );
}
