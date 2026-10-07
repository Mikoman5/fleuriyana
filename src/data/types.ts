import type { DateKey } from '../lib/dates';

export const TEMPERATURES =['cool', 'intermediate', 'warm'] as const;
export const LIGHTS = ['low', 'medium', 'high'] as const;
export const GROWING = ['potted', 'mounted', 'basket'] as const;

export type Temperature = (typeof TEMPERATURES)[number];
export type Light = (typeof LIGHTS)[number];
export type Growing = (typeof GROWING)[number];

export const WATER_DAYS_MIN = 1;
export const WATER_DAYS_MAX = 60;
export const WATER_DAYS_DEFAULT = 7;
export const FEED_DAYS_MIN = 1;
export const FEED_DAYS_MAX = 90;
export const FEED_DAYS_DEFAULT = 14;

export const CARE_TYPES = ['water', 'fertilize'] as const;
export type CareType = (typeof CARE_TYPES)[number];
export const MAX_PHOTOS = 12;
export const NAME_MAX = 80;

/** What the add/edit form produces. */
export type OrchidInput = {
  name: string;
  genus: string;
  species: string;
  location: string;
  growing: Growing;
  temperature: Temperature | null;
  light: Light | null;
  fragrant: boolean;
  waterEveryDays: number;
  /** null = no fertilizing schedule for this orchid. */
  fertilizeEveryDays: number | null;
  notes: string;
};

export type Orchid = OrchidInput & {
  id: string;
  /** Yana's collection number (#1, #2, …). Never reused, even after a delete. */
  number: number;
  /** Photo ids in display order; the first is the cover. */
  photoIds: string[];
  /**
   * Latest logged day per care type, kept in step with `careEvents` inside the same
   * transaction on every log/undo/delete, so schedules never need to scan the history.
   */
  lastWatered: DateKey | null;
  lastFertilized: DateKey | null;
  /** Start of the open bloom, or null when not in bloom. Kept in step with `blooms`. */
  bloomingSince: DateKey | null;
  createdAt: string;
  updatedAt: string;
};

export const FLOWERS_MAX = 999;

export type Bloom = {
  id: string;
  orchidId: string;
  startDate: DateKey;
  /** null while still in bloom. At most one open bloom per orchid. */
  endDate: DateKey | null;
  flowers: number | null;
  note: string;
  createdAt: string;
};

export type CareEvent = {
  id: string;
  orchidId: string;
  type: CareType;
  /** The day it was done (local calendar day). */
  date: DateKey;
  createdAt: string;
};

export type Photo = {
  id: string;
  orchidId: string;
  full: Blob;
  thumb: Blob;
  createdAt: string;
};

/** A processed image that is not saved yet. */
export type NewPhoto = { full: Blob; thumb: Blob };

export function emptyOrchidInput(): OrchidInput {
  return {
    name: '',
    genus: '',
    species: '',
    location: '',
    growing: 'potted',
    temperature: null,
    light: null,
    fragrant: false,
    waterEveryDays: WATER_DAYS_DEFAULT,
    fertilizeEveryDays: FEED_DAYS_DEFAULT,
    notes: '',
  };
}
