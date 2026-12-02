# Fleuriyana

**A private, offline-first app for caring for an orchid collection.** Photos, watering and feeding schedules, bloom history and reminders, in English and Russian, on the web and on Android.

It was built for one real person, Yana, and her orchids (the project started as *Orchids for Yana*). That's why the app greets her by name and why every design choice favours her over growth metrics: no account, no ads, no analytics, and her data never leaves her phone.

<p>
  <img src="docs/screenshots/1-home-en-light.png" width="200" alt="Home: today's care summary, collection stats and orchids in bloom" />
  <img src="docs/screenshots/6-care-en-light.png" width="200" alt="Care: a 7-day watering planner with overdue and done items" />
  <img src="docs/screenshots/4-orchids-ru-dark.png" width="200" alt="The collection in Russian, dark mode, with search and filters" />
  <img src="docs/screenshots/3-home-en-dark.png" width="200" alt="Home in dark mode" />
</p>

## What it does

- **Collection.** Add orchids with several photos each (camera or gallery, pick the cover), genus, species, location, growing style, temperature and light needs. Search and filter the whole collection.
- **Care planner.** Per-orchid watering and feeding intervals roll up into a 7-day planner. Mark one or all done, undo, and see what's overdue at a glance.
- **Blooms and journal.** Record when a bloom starts and ends, with flower counts and notes, and keep a history per plant.
- **Reminders.** Local notifications on Android. Permission is asked only when reminders are switched on.
- **Backup and restore.** The whole collection, photos included, in one zip file the user saves wherever they like (Google Drive, email, a PC).
- **Bilingual and themed.** English and Russian with proper plural rules; light and dark themes.

## Privacy by design

> Fleuriyana stores your orchids, photos, care history and settings only on your device. The app has no account, sends nothing to us or to anyone else, and contains no analytics.

From the app's own privacy statement (`docs/ANDROID_RELEASE.md`). The architecture enforces it: all data lives in IndexedDB on the device, and backups are files the user exports themselves. There's no server code at all.

## Tech

| Area | Choice |
|---|---|
| UI | React 19, React Router, TypeScript, Vite |
| Storage | IndexedDB via Dexie (offline-first, no backend) |
| Android | Capacitor 8: local notifications, filesystem, share sheet |
| Backups | zip files built in the browser with fflate |
| i18n | Own lightweight layer with plural forms (EN / RU) |
| Testing | Vitest + Testing Library: 182 tests across 24 files, including full user flows (add an orchid, care, blooms, backup); end-to-end scripts in `tools/` |
| Quality gate | `npm run check` = type-check + ESLint + tests |
| Test website | Static build on Cloudflare (Workers static assets) with a sample collection seeded on first visit |

One build detail worth a look: the sample collection is swapped in only by the test-website build (`--mode demo`, see `vite.config.ts`). The Android app ships without any of that code or its photos.

## Run it

```bash
npm ci
npm run dev                         # app at http://localhost:5173 (starts empty)
npx vite build --mode demo && npx vite preview   # with the sample collection
npm run check                       # type-check, lint, tests
```

Android build and release steps: [`docs/ANDROID_RELEASE.md`](docs/ANDROID_RELEASE.md).

## Credits

The sample orchid photos are frames cut from the author's own intro video (`tools/make-sample-photos.mjs`). The app font is Manrope (SIL Open Font License).
