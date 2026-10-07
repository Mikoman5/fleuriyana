import { describe, expect, it } from 'vitest';
import { filterOrchids, sortByNumberDesc } from './search';
import { emptyOrchidInput, type Orchid } from './types';

const orchid = (number: number, over: Partial<Orchid>): Orchid => ({
  ...emptyOrchidInput(),
  id: String(number),
  number,
  photoIds: [],
  lastWatered: null,
  lastFertilized: null,
  bloomingSince: null,
  createdAt: '',
  updatedAt: '',
  name: 'x',
  ...over,
});

const list = [
  orchid(1, { name: 'Cattleya walkeriana', genus: 'Cattleya', location: 'East window' }),
  orchid(2, { name: 'Aerangis biloba', genus: 'Aerangis', growing: 'mounted' }),
  orchid(3, { name: 'Ёлочка', location: 'Кухня' }),
];

const names = (os: Orchid[]) => os.map((o) => o.number);

describe('filterOrchids', () => {
  it('matches every word, any field, any case', () => {
    expect(names(filterOrchids(list, 'cattleya EAST', 'all'))).toEqual([1]);
    expect(names(filterOrchids(list, 'aerangis', 'all'))).toEqual([2]);
  });
  it('treats ё and е as the same letter', () => {
    expect(names(filterOrchids(list, 'елочка', 'all'))).toEqual([3]);
  });
  it('finds by collection number', () => {
    expect(names(filterOrchids(list, '#2', 'all'))).toEqual([2]);
  });
  it('applies the growing filter', () => {
    expect(names(filterOrchids(list, '', 'mounted'))).toEqual([2]);
    expect(names(filterOrchids(list, '', 'potted'))).toEqual([1, 3]);
  });
  it('filters to orchids in bloom', () => {
    const blooming = [...list, orchid(4, { name: 'Flowering', bloomingSince: '2026-10-01' })];
    expect(names(filterOrchids(blooming, '', 'blooming'))).toEqual([4]);
  });
  it('returns everything for a blank query', () => {
    expect(filterOrchids(list, '   ', 'all')).toHaveLength(3);
  });
});

describe('sortByNumberDesc', () => {
  it('puts the newest number first without changing the input', () => {
    expect(names(sortByNumberDesc(list))).toEqual([3, 2, 1]);
    expect(names(list)).toEqual([1, 2, 3]);
  });
});
