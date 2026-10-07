// Cuts sample photos for the TEST WEBSITE's sample collection out of the intro video
// (Mike's own video, so no licensing questions), then writes full + thumbnail JPEGs the
// same size the app itself would make. Output: src/sample/photos/.
// usage: node tools/make-sample-photos.mjs
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'src', 'sample', 'photos');
mkdirSync(out, { recursive: true });

// time (s) and crop of the 720×1280 frame: [x, y, w, h] in source pixels.
const SHOTS = [
  { name: 'bud', t: 0.8, crop: [0, 200, 720, 900] },
  { name: 'opening', t: 1.9, crop: [0, 150, 720, 900] },
  { name: 'bloom', t: 3.6, crop: [0, 120, 720, 900] },
  { name: 'bloom-close', t: 4.6, crop: [90, 260, 540, 540] },
  { name: 'glow', t: 5.4, crop: [0, 160, 720, 900] },
  { name: 'swirl', t: 7.2, crop: [0, 160, 720, 900] },
  { name: 'lip-close', t: 3.0, crop: [170, 420, 380, 380] },
  { name: 'evening', t: 9.4, crop: [0, 220, 720, 900] },
];

const work = mkdtempSync(join(tmpdir(), 'samples-'));
copyFileSync(join(root, 'src', 'assets', 'intro.mp4'), join(work, 'v.mp4'));
writeFileSync(join(work, 'i.html'), '<video id="v" src="v.mp4" muted playsinline preload="auto"></video><canvas id="c"></canvas>');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--remote-debugging-port=9340', '--allow-file-access-from-files',
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'samplesc-'))}`, pathToFileURL(join(work, 'i.html')).href,
]);
let ws;
for (let i = 0; i < 50 && !ws; i++) {
  await sleep(200);
  try {
    const p = (await (await fetch('http://127.0.0.1:9340/json/list')).json()).find((t) => t.type === 'page');
    if (p) ws = new WebSocket(p.webSocketDebuggerUrl);
  } catch { /* starting */ }
}
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const ev = (expression) => new Promise((resolve) => {
  const n = ++id;
  ws.addEventListener('message', function h(e) {
    const m = JSON.parse(e.data);
    if (m.id === n) { ws.removeEventListener('message', h); resolve(m.result?.result?.value); }
  });
  ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
});
await sleep(1500);
await ev(`new Promise((r) => { const v = document.getElementById('v'); v.readyState >= 1 ? r() : (v.onloadedmetadata = r); })`);

for (const s of SHOTS) {
  const [x, y, w, h] = s.crop;
  const png = await ev(`new Promise((res) => { const v = document.getElementById('v'); v.currentTime = ${s.t};
    v.onseeked = () => { const c = document.getElementById('c'); c.width = ${w}; c.height = ${h};
      c.getContext('2d').drawImage(v, ${x}, ${y}, ${w}, ${h}, 0, 0, ${w}, ${h}); res(c.toDataURL('image/png').split(',')[1]); }; })`);
  const src = sharp(Buffer.from(png, 'base64'));
  // Same limits the app uses for real photos (src/lib/images.ts): full ≤1600, thumb ≤480.
  await src.clone().jpeg({ quality: 82, mozjpeg: true }).toFile(join(out, `${s.name}.jpg`));
  await src.clone().resize(480, 480, { fit: 'inside' }).jpeg({ quality: 82, mozjpeg: true }).toFile(join(out, `${s.name}.thumb.jpg`));
  console.log('wrote', s.name);
}
ws.close();
chrome.kill();
