import { describe, expect, it } from 'vitest';
import { fakePhoto } from '../test-utils';
import { db } from './db';
import { OrchidValidationError, countGenera, createOrchid, deleteOrchid, updateOrchid } from './orchids';
import { MAX_PHOTOS, emptyOrchidInput, type OrchidInput } from './types';

const input = (over: Partial<OrchidInput> = {}): OrchidInput => ({ ...emptyOrchidInput(), name: 'Cattleya', ...over });

describe('createOrchid', () => {
  it('numbers orchids 1, 2, 3', async () => {
    const a = await createOrchid(input());
    const b = await createOrchid(input());
    const c = await createOrchid(input());
    expect([a.number, b.number, c.number]).toEqual([1, 2, 3]);
  });

  it('never reuses a number after a delete', async () => {
    await createOrchid(input());
    const second = await createOrchid(input());
    await deleteOrchid(second.id);
    expect((await createOrchid(input())).number).toBe(3);
  });

  it('trims text and keeps the rest', async () => {
    const o = await createOrchid(input({ name: '  Aerangis  ', genus: ' Aerangis ', location: ' East window ' }));
    expect(o.name).toBe('Aerangis');
    expect(o.genus).toBe('Aerangis');
    expect(o.location).toBe('East window');
    expect(await db.orchids.get(o.id)).toEqual(o);
  });

  it.each([
    [{ name: '   ' }, 'nameRequired'],
    [{ name: 'x'.repeat(81) }, 'nameTooLong'],
    [{ waterEveryDays: 0 }, 'waterDays'],
    [{ waterEveryDays: 61 }, 'waterDays'],
    [{ waterEveryDays: 1.5 }, 'waterDays'],
    [{ growing: 'floating' as never }, 'invalidValue'],
  ])('rejects %o', async (over, code) => {
    await expect(createOrchid(input(over))).rejects.toEqual(new OrchidValidationError(code as never));
    expect(await db.orchids.count()).toBe(0);
  });

  it('stores photos in order, first is the cover', async () => {
    const o = await createOrchid(input(), [fakePhoto('a'), fakePhoto('b')]);
    expect(o.photoIds).toHaveLength(2);
    const photos = await db.photos.bulkGet(o.photoIds);
    expect(photos.map((p) => p?.orchidId)).toEqual([o.id, o.id]);
    expect(await photos[0]?.full.text()).toBe('full-a');
  });

  it('refuses more than the photo limit', async () => {
    const many = Array.from({ length: MAX_PHOTOS + 1 }, (_, i) => fakePhoto(String(i)));
    await expect(createOrchid(input(), many)).rejects.toBeInstanceOf(OrchidValidationError);
    expect(await db.photos.count()).toBe(0);
  });
});

describe('updateOrchid', () => {
  it('reorders, removes and adds photos, deleting removed ones from storage', async () => {
    const o = await createOrchid(input(), [fakePhoto('a'), fakePhoto('b'), fakePhoto('c')]);
    const [a, b, c] = o.photoIds as [string, string, string];

    const updated = await updateOrchid(o.id, input({ name: 'Renamed' }), [
      { kind: 'existing', id: c },
      { kind: 'new', photo: fakePhoto('d') },
      { kind: 'existing', id: a },
    ]);

    expect(updated.name).toBe('Renamed');
    expect(updated.number).toBe(o.number);
    expect(updated.photoIds[0]).toBe(c);
    expect(updated.photoIds[2]).toBe(a);
    expect(updated.photoIds).not.toContain(b);
    expect(await db.photos.get(b)).toBeUndefined();
    expect(await db.photos.count()).toBe(3);
  });

  it("ignores another orchid's photo id", async () => {
    const mine = await createOrchid(input());
    const other = await createOrchid(input(), [fakePhoto('x')]);
    const updated = await updateOrchid(mine.id, input(), [{ kind: 'existing', id: other.photoIds[0]! }]);
    expect(updated.photoIds).toEqual([]);
    expect((await db.orchids.get(other.id))?.photoIds).toHaveLength(1);
  });

  it('fails for a missing orchid', async () => {
    await expect(updateOrchid('nope', input(), [])).rejects.toThrow('not found');
  });
});

describe('deleteOrchid', () => {
  it('removes the orchid and only its photos', async () => {
    const keep = await createOrchid(input(), [fakePhoto('k')]);
    const gone = await createOrchid(input(), [fakePhoto('g1'), fakePhoto('g2')]);
    await deleteOrchid(gone.id);
    expect(await db.orchids.get(gone.id)).toBeUndefined();
    expect(await db.photos.where('orchidId').equals(gone.id).count()).toBe(0);
    expect(await db.photos.where('orchidId').equals(keep.id).count()).toBe(1);
  });
});

describe('countGenera', () => {
  it('counts distinct genera ignoring case and blanks', () => {
    expect(countGenera([{ genus: 'Cattleya' }, { genus: ' cattleya ' }, { genus: 'Phalaenopsis' }, { genus: '' }])).toBe(2);
  });
});
