import type { Growing, Light, Temperature } from '../data/types';

type Text = { en: string; ru: string };
/** Photo names in src/sample/photos (stills from the intro video). */
export type SamplePhoto = 'bud' | 'opening' | 'bloom' | 'bloom-close' | 'glow' | 'swirl' | 'lip-close' | 'evening';

export type SampleOrchid = {
  name: string;
  genus: string;
  species: string;
  location: Text;
  growing: Growing;
  temperature: Temperature;
  light: Light;
  fragrant: boolean;
  waterEveryDays: number;
  fertilizeEveryDays: number | null;
  notes: Text;
  photos: SamplePhoto[];
  addedDaysAgo: number;
  /** Days ago each care was logged. */
  watered: number[];
  fertilized: number[];
  /** Days ago; end null = still in bloom. */
  blooms: { start: number; end: number | null; flowers: number | null; note?: Text }[];
};

/**
 * The TEST WEBSITE's example collection: real pink orchids with sensible care, and a
 * history chosen so every screen shows something — due today, overdue, done today,
 * in bloom now, past blooms, one without a feeding schedule.
 */
export const SAMPLE_ORCHIDS: SampleOrchid[] = [
  {
    name: 'Phalaenopsis schilleriana',
    genus: 'Phalaenopsis',
    species: 'schilleriana',
    location: { en: 'Living room — east window', ru: 'Гостиная — восточное окно' },
    growing: 'potted',
    temperature: 'warm',
    light: 'medium',
    fragrant: true,
    waterEveryDays: 7,
    fertilizeEveryDays: 14,
    notes: {
      en: 'Silver-marbled leaves. Water when the bark is almost dry; never let water sit in the crown.',
      ru: 'Листья с серебристым узором. Поливать, когда кора почти сухая; не оставлять воду в розетке.',
    },
    photos: ['bloom', 'bloom-close', 'lip-close'],
    addedDaysAgo: 420,
    watered: [7, 14, 21, 28],
    fertilized: [10, 24],
    blooms: [
      { start: 400, end: 330, flowers: 22 },
      { start: 22, end: null, flowers: 14, note: { en: 'Two spikes this year', ru: 'В этом году два цветоноса' } },
    ],
  },
  {
    name: 'Phalaenopsis Pink Lady',
    genus: 'Phalaenopsis',
    species: '',
    location: { en: 'Kitchen windowsill', ru: 'Кухонный подоконник' },
    growing: 'potted',
    temperature: 'warm',
    light: 'medium',
    fragrant: false,
    waterEveryDays: 7,
    fertilizeEveryDays: 14,
    notes: {
      en: 'Supermarket rescue — now blooms every spring.',
      ru: 'Спасена из супермаркета — теперь цветёт каждую весну.',
    },
    photos: ['glow'],
    addedDaysAgo: 300,
    watered: [9, 16, 23],
    fertilized: [16],
    blooms: [{ start: 70, end: 6, flowers: 9 }],
  },
  {
    name: 'Cattleya walkeriana',
    genus: 'Cattleya',
    species: 'walkeriana',
    location: { en: 'Balcony — south', ru: 'Балкон — юг' },
    growing: 'mounted',
    temperature: 'intermediate',
    light: 'high',
    fragrant: true,
    waterEveryDays: 3,
    fertilizeEveryDays: 14,
    notes: {
      en: 'Mounted on cork. Strong vanilla scent. Give it a drier rest after flowering.',
      ru: 'На блоке из пробки. Сильный аромат ванили. После цветения — более сухой отдых.',
    },
    photos: ['lip-close', 'bloom'],
    addedDaysAgo: 200,
    watered: [1, 4, 7, 10],
    fertilized: [6],
    blooms: [{ start: 190, end: 172, flowers: 3 }],
  },
  {
    name: 'Dendrobium kingianum',
    genus: 'Dendrobium',
    species: 'kingianum',
    location: { en: 'Balcony — west', ru: 'Балкон — запад' },
    growing: 'potted',
    temperature: 'cool',
    light: 'high',
    fragrant: true,
    waterEveryDays: 7,
    fertilizeEveryDays: 21,
    notes: {
      en: 'Needs a cool, dry winter to set flowers. Keep outside until nights reach 10 °C.',
      ru: 'Для цветения нужна прохладная сухая зима. Держать на улице, пока ночью не станет 10 °C.',
    },
    photos: ['opening'],
    addedDaysAgo: 150,
    watered: [3, 10, 17],
    fertilized: [20],
    blooms: [{ start: 230, end: 205, flowers: 18 }],
  },
  {
    name: 'Laelia anceps',
    genus: 'Laelia',
    species: 'anceps',
    location: { en: 'Greenhouse — shelf 2', ru: 'Теплица — полка 2' },
    growing: 'basket',
    temperature: 'intermediate',
    light: 'high',
    fragrant: false,
    waterEveryDays: 4,
    fertilizeEveryDays: 14,
    notes: {
      en: 'New spike forming — buds should open in about a month.',
      ru: 'Растёт новый цветонос — бутоны раскроются примерно через месяц.',
    },
    photos: ['bud'],
    addedDaysAgo: 90,
    watered: [4, 8, 12],
    fertilized: [13],
    blooms: [],
  },
  {
    name: 'Cattleya intermedia',
    genus: 'Cattleya',
    species: 'intermedia',
    location: { en: 'Living room — south window', ru: 'Гостиная — южное окно' },
    growing: 'potted',
    temperature: 'intermediate',
    light: 'high',
    fragrant: true,
    waterEveryDays: 5,
    fertilizeEveryDays: 14,
    notes: {
      en: 'Pale pink with a darker lip. Forgot to water while travelling.',
      ru: 'Бледно-розовая с тёмной губой. Забыли полить, пока были в отъезде.',
    },
    photos: ['evening'],
    addedDaysAgo: 60,
    watered: [12, 17],
    fertilized: [30],
    blooms: [{ start: 14, end: null, flowers: 4 }],
  },
  {
    name: 'Oncidium Sharry Baby',
    genus: 'Oncidium',
    species: '',
    location: { en: 'Bedroom shelf', ru: 'Полка в спальне' },
    growing: 'potted',
    temperature: 'intermediate',
    light: 'medium',
    fragrant: true,
    waterEveryDays: 5,
    fertilizeEveryDays: 14,
    notes: {
      en: 'Smells of chocolate when in bloom!',
      ru: 'Во время цветения пахнет шоколадом!',
    },
    photos: ['swirl'],
    addedDaysAgo: 500,
    watered: [0, 5, 10],
    fertilized: [0],
    blooms: [{ start: 420, end: 365, flowers: 60 }],
  },
  {
    name: 'Miltoniopsis Herr Alexandre',
    genus: 'Miltoniopsis',
    species: '',
    location: { en: 'Bathroom window', ru: 'Окно в ванной' },
    growing: 'potted',
    temperature: 'cool',
    light: 'low',
    fragrant: true,
    waterEveryDays: 4,
    fertilizeEveryDays: null,
    notes: {
      en: 'Pansy orchid. Likes humidity and soft light; only weak feeding by hand.',
      ru: 'Орхидея-анютины глазки. Любит влажность и мягкий свет; подкормка вручную, слабая.',
    },
    photos: ['bloom-close'],
    addedDaysAgo: 40,
    watered: [2, 6],
    fertilized: [],
    blooms: [{ start: 9, end: null, flowers: 6 }],
  },
];
