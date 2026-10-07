import { describe, expect, it } from 'vitest';
import { db } from '../data/db';
import { createOrchid } from '../data/orchids';
import { careStatus, isDueToday } from '../data/schedule';
import { emptyOrchidInput } from '../data/types';
import { fakePhoto } from '../test-utils';
import { SAMPLE_ORCHIDS } from './samples';
import { addSampleOrchids, removeSampleOrchids, sampleIds, seedSamplesOnFirstVisit } from './seed';

const TODAY = '2026-10-07';
const load = async (name: string) => fakePhoto(name);

describe('sample orchids', () => {
  it('adds every sample with photos, care history and blooms', async () => {
    const ids = await addSampleOrchids('en', TODAY, load);
    expect(ids).toHaveLength(SAMPLE_ORCHIDS.length);
    expect(sampleIds()).toEqual(ids);
    expect(await db.photos.count()).toBe(SAMPLE_ORCHIDS.reduce((n, s) => n + s.photos.length, 0));
    expect(await db.careEvents.count()).toBe(SAMPLE_ORCHIDS.reduce((n, s) => n + s.watered.length + s.fertilized.length, 0));
    expect(await db.blooms.count()).toBe(SAMPLE_ORCHIDS.reduce((n, s) => n + s.blooms.length, 0));

    const orchids = await db.orchids.toArray();
    expect(orchids.every((o) => o.photoIds.length > 0)).toBe(true);
    // Added before its own history.
    expect(orchids.every((o) => o.createdAt < new Date(2026, 9, 7).toISOString())).toBe(true);
  });

  it('gives the screens a real mix: due today, overdue, done today, in bloom, no feeding plan', async () => {
    await addSampleOrchids('en', TODAY, load);
    const orchids = await db.orchids.toArray();
    const water = orchids.map((o) => careStatus(o, 'water', TODAY)!);
    expect(water.some((s) => isDueToday(s, TODAY) && s.overdueDays === 0)).toBe(true);
    expect(water.some((s) => s.overdueDays > 0)).toBe(true);
    expect(water.some((s) => s.doneToday)).toBe(true);
    expect(water.some((s) => !isDueToday(s, TODAY) && !s.doneToday)).toBe(true);
    expect(orchids.filter((o) => o.bloomingSince !== null).length).toBeGreaterThanOrEqual(2);
    expect(orchids.some((o) => o.fertilizeEveryDays === null)).toBe(true);
  });

  it('writes the text in the chosen language', async () => {
    await addSampleOrchids('ru', TODAY, load);
    const first = (await db.orchids.toArray()).find((o) => o.name === 'Phalaenopsis schilleriana');
    expect(first?.location).toBe('Гостиная — восточное окно');
    expect(first?.notes).toMatch(/^Листья/);
  });

  it('removing samples keeps the person’s own orchids', async () => {
    const mine = await createOrchid({ ...emptyOrchidInput(), name: 'My own orchid' });
    await addSampleOrchids('en', TODAY, load);
    expect(await removeSampleOrchids()).toBe(SAMPLE_ORCHIDS.length);
    expect((await db.orchids.toArray()).map((o) => o.id)).toEqual([mine.id]);
    expect(await db.careEvents.count()).toBe(0);
    expect(await db.blooms.count()).toBe(0);
    expect(sampleIds()).toEqual([]);
  });
});

describe('first-visit seeding (test website)', () => {
  it('never runs twice, and never over real orchids', async () => {
    await createOrchid({ ...emptyOrchidInput(), name: 'Already here' });
    await seedSamplesOnFirstVisit();
    expect(await db.orchids.count()).toBe(1); // real orchid present → no samples
    await db.orchids.clear();
    await seedSamplesOnFirstVisit();
    expect(await db.orchids.count()).toBe(0); // already decided once → not again
  });
});
