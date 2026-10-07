// Draws the app icon sources in assets/ from the orchid mark (24-unit paths, the same as
// the in-app icon). Then `npm run android:assets` turns them into every Android size.
// Placeholder artwork until a final logo exists: replace the paths/colors and re-run.
// usage: node tools/make-icons.mjs
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
mkdirSync(out, { recursive: true });

const VIOLET = '#5B2380';
const RASPBERRY = '#F06292';
const INTRO_GREEN = '#213A26';

const PETALS = [
  'M12 13c-2-3-6-4-8-2 1 3 5 4 8 2z',
  'M12 13c2-3 6-4 8-2-1 3-5 4-8 2z',
  'M12 12c-2-3-2-7 0-9 2 2 2 6 0 9z',
];
const LIP = 'M12 13c-1 2-1 4 0 5 1-1 1-3 0-5z';
const STEM = 'M12 18v3';

/** The mark centred on a size×size canvas, `height` px tall (it spans 18 of 24 units). */
function mark(size, height, petal = '#FFFFFF', lip = RASPBERRY) {
  const s = height / 18;
  const t = size / 2 - 12 * s;
  return `<g transform="translate(${t} ${t}) scale(${s})" stroke-linecap="round" stroke-linejoin="round">
    ${PETALS.map((d) => `<path d="${d}" fill="${petal}" stroke="${petal}" stroke-width="0.6"/>`).join('')}
    <path d="${LIP}" fill="${lip}" stroke="${lip}" stroke-width="0.6"/>
    <path d="${STEM}" fill="none" stroke="${petal}" stroke-width="1.4"/>
  </g>`;
}

const svg = (size, body, bg) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
      (bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : '') +
      body +
      '</svg>',
  );

const files = {
  // Adaptive icon: the launcher masks it to a circle/squircle; keep the mark inside the
  // central 66% safe zone (≈676 px of 1024).
  'icon-foreground.png': svg(1024, mark(1024, 560)),
  'icon-background.png': svg(1024, '', VIOLET),
  // Legacy (Android 7) and Play-store icon: full square, mark a little larger.
  'icon-only.png': svg(1024, mark(1024, 600), VIOLET),
  // Same green as the intro video, so launch screen → video → app has no colour jump.
  'splash.png': svg(2732, mark(2732, 520, '#F4EAF7', RASPBERRY), INTRO_GREEN),
  'splash-dark.png': svg(2732, mark(2732, 520, '#F4EAF7', RASPBERRY), INTRO_GREEN),
  // Google Play listing icon (512×512, no transparency).
  'play-store-icon-512.png': svg(512, mark(512, 300), VIOLET),
};

for (const [name, data] of Object.entries(files)) {
  await sharp(data).png().toFile(join(out, name));
  console.log('wrote assets/' + name);
}

// Web app icons (browser "Add to Home screen"), served from public/.
const pub = join(out, '..', 'public');
mkdirSync(pub, { recursive: true });
const web = {
  'icon-192.png': svg(192, mark(192, 112), VIOLET),
  'icon-512.png': svg(512, mark(512, 300), VIOLET),
  // "maskable": the launcher may crop to a circle, so the mark stays in the middle 60%.
  'icon-maskable-512.png': svg(512, mark(512, 250), VIOLET),
  'apple-touch-icon.png': svg(180, mark(180, 104), VIOLET),
  'favicon-32.png': svg(32, mark(32, 26), VIOLET),
};
for (const [name, data] of Object.entries(web)) {
  await sharp(data).png().toFile(join(pub, name));
  console.log('wrote public/' + name);
}
