import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { Blob as NodeBlob } from 'node:buffer';
import { afterEach, beforeAll, vi } from 'vitest';
import { blobFactory } from './backup/backup';
import { db } from './data/db';
import { resetReminderSettingsCache } from './reminders/settings';
import { fake } from './test-fakes/localNotifications';

vi.mock('@capacitor/local-notifications', () => import('./test-fakes/localNotifications'));

beforeAll(() => {
  blobFactory.make = (bytes, type) => new NodeBlob([bytes as Uint8Array<ArrayBuffer>], { type }) as unknown as Blob;
  // jsdom has no object URLs; the app only needs a string it can put in <img src>.
  let n = 0;
  URL.createObjectURL = () => `blob:test/${++n}`;
  URL.revokeObjectURL = () => {};
});

afterEach(async () => {
  cleanup();
  window.localStorage.clear();
  resetReminderSettingsCache();
  fake.reset();
  delete document.documentElement.dataset.theme;
  await Promise.all([db.orchids.clear(), db.photos.clear(), db.meta.clear(), db.careEvents.clear(), db.blooms.clear()]);
});
