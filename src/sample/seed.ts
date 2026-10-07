import { endBloom, startBloom } from '../data/blooms';
import { logCare } from '../data/care';
import { db, type OrchidDB } from '../data/db';
import { createOrchid, deleteOrchid } from '../data/orchids';
import type { NewPhoto } from '../data/types';
import { LANG_STORAGE_KEY } from '../i18n/I18nProvider';
import { detectLanguage, isLang, type Lang } from '../i18n/i18n';
import { addDays, dateKeyToDate, toDateKey, type DateKey } from '../lib/dates';
import { readSetting, writeSetting } from '../lib/storage';
import { SAMPLE_ORCHIDS, type SamplePhoto } from './samples';

/** Which orchids are samples, so "Remove sample orchids" never touches Yana's own. */
const IDS_KEY = 'ofy.sampleIds';
/** Set once the samples were added automatically, so deleting them doesn't bring them back. */
const SEEDED_KEY = 'ofy.samplesSeeded';

export type PhotoLoader = (name: SamplePhoto) => Promise<NewPhoto>;

export function sampleIds(): string[] {
  try {
    const ids: unknown = JSON.parse(readSetting(IDS_KEY) ?? '[]');
    return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Add the example collection, written in `lang`, with history relative to `today`. */
export async function addSampleOrchids(
  lang: Lang,
  today: DateKey,
  loadPhoto: PhotoLoader,
  database: OrchidDB = db,
): Promise<string[]> {
  const ids: string[] = [];
  for (const s of SAMPLE_ORCHIDS) {
    const photos = await Promise.all(s.photos.map(loadPhoto));
    const orchid = await createOrchid(
      {
        name: s.name,
        genus: s.genus,
        species: s.species,
        location: s.location[lang],
        growing: s.growing,
        temperature: s.temperature,
        light: s.light,
        fragrant: s.fragrant,
        waterEveryDays: s.waterEveryDays,
        fertilizeEveryDays: s.fertilizeEveryDays,
        notes: s.notes[lang],
      },
      photos,
      database,
    );
    // Backdate "added", so it isn't newer than its own history.
    const added = dateKeyToDate(addDays(today, -s.addedDaysAgo));
    added.setHours(12);
    await database.orchids.update(orchid.id, { createdAt: added.toISOString() });

    for (const d of s.watered) await logCare([orchid.id], 'water', addDays(today, -d), database);
    for (const d of s.fertilized) await logCare([orchid.id], 'fertilize', addDays(today, -d), database);
    for (const b of [...s.blooms].sort((a, z) => z.start - a.start)) {
      await startBloom(orchid.id, { startDate: addDays(today, -b.start), flowers: b.flowers, note: b.note?.[lang] ?? '' }, today, database);
      if (b.end !== null) await endBloom(orchid.id, addDays(today, -b.end), today, database);
    }
    ids.push(orchid.id);
    // Recorded one by one: if the page closes halfway, what was added can still be removed.
    writeSetting(IDS_KEY, JSON.stringify([...sampleIds(), orchid.id]));
  }
  return ids;
}

/** Delete only the sample orchids (with their photos, care and blooms). */
export async function removeSampleOrchids(database: OrchidDB = db): Promise<number> {
  const ids = sampleIds();
  for (const id of ids) await deleteOrchid(id, database);
  writeSetting(IDS_KEY, '[]');
  return ids.length;
}

export function currentLang(): Lang {
  const saved = readSetting(LANG_STORAGE_KEY);
  return isLang(saved) ? saved : detectLanguage(navigator.languages?.length ? navigator.languages : [navigator.language]);
}

const PHOTO_URLS = import.meta.glob<string>('./photos/*.jpg', { eager: true, query: '?url', import: 'default' });

/** Loads a sample photo bundled with the test website. */
export const loadBundledPhoto: PhotoLoader = async (name) => {
  const fetchBlob = async (file: string) => {
    const url = PHOTO_URLS[`./photos/${file}`];
    if (!url) throw new Error(`Missing sample photo ${file}`);
    return (await fetch(url)).blob();
  };
  return { full: await fetchBlob(`${name}.jpg`), thumb: await fetchBlob(`${name}.thumb.jpg`) };
};

/**
 * Test website only: on the first visit, with nothing in the app yet, add the samples.
 * Never again after that (even if they were all deleted), and never over real orchids.
 */
export async function seedSamplesOnFirstVisit(): Promise<void> {
  if (readSetting(SEEDED_KEY)) return;
  writeSetting(SEEDED_KEY, '1');
  if ((await db.orchids.count()) > 0) return;
  await addSampleOrchids(currentLang(), toDateKey(new Date()), loadBundledPhoto);
}

