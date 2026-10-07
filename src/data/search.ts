import type { Growing, Orchid } from './types';

/** Lower-case and fold ё→е so "Ёлка" and "елка" match, as Russian readers expect. */
export function normalize(text: string): string {
  return text.toLocaleLowerCase().replace(/ё/g, 'е').trim();
}

export type OrchidFilter = 'all' | 'blooming' | Growing;

export function filterOrchids(orchids: readonly Orchid[], query: string, filter: OrchidFilter): Orchid[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return orchids.filter((o) => {
    if (filter === 'blooming' && o.bloomingSince === null) return false;
    if (filter !== 'all' && filter !== 'blooming' && o.growing !== filter) return false;
    if (words.length === 0) return true;
    const haystack = normalize(`#${o.number} ${o.name} ${o.genus} ${o.species} ${o.location}`);
    return words.every((w) => haystack.includes(w));
  });
}

/** Newest collection number first. */
export function sortByNumberDesc(orchids: readonly Orchid[]): Orchid[] {
  return [...orchids].sort((a, b) => b.number - a.number);
}
