import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BlobImage } from './BlobImage';

describe('BlobImage', () => {
  it('keeps the same image when only the Blob object changes, reloads for a new key', () => {
    const create = vi.spyOn(URL, 'createObjectURL');
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    const { rerender, container, unmount } = render(<BlobImage blob={new Blob(['a'])} cacheKey="p1:full" alt="Orchid" />);
    const first = container.querySelector('img')!.getAttribute('src');
    const createdOnce = create.mock.calls.length;

    // Same photo, new Blob object (what a database refresh hands back): no reload.
    rerender(<BlobImage blob={new Blob(['a'])} cacheKey="p1:full" alt="Orchid" />);
    expect(create.mock.calls.length).toBe(createdOnce);
    expect(container.querySelector('img')!.getAttribute('src')).toBe(first);

    // A different photo: new URL, and the old one is released.
    rerender(<BlobImage blob={new Blob(['b'])} cacheKey="p2:full" alt="Orchid" />);
    expect(create.mock.calls.length).toBe(createdOnce + 1);
    expect(revoke).toHaveBeenCalledWith(first);
    expect(container.querySelector('img')!.getAttribute('src')).not.toBe(first);

    unmount();
    expect(revoke).toHaveBeenCalledTimes(2);
    create.mockRestore();
    revoke.mockRestore();
  });
});
