// Real-browser check of the startup video: it plays, looks right on a phone and a computer,
// ends by itself into the app, and Skip / reduced motion work.
// usage: (preview running) node tools/e2e-intro.mjs <outDir> http://localhost:4173
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [outDir, baseUrl] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--remote-debugging-port=9339', '--autoplay-policy=user-gesture-required',
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'ofy-intro-'))}`, 'about:blank',
]);
let wsUrl;
for (let i = 0; i < 50 && !wsUrl; i++) {
  await sleep(200);
  try { wsUrl = (await (await fetch('http://127.0.0.1:9339/json/list')).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch { /* starting */ }
}
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description);
});
const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, (m) => resolve(m.result)); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }))?.result?.value;
const shot = async (name) => {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(outDir, `${name}.png`), Buffer.from(data, 'base64'));
};
const state = () => ev(`(() => { const v = document.querySelector('.intro-video');
  return v ? { t: +v.currentTime.toFixed(2), paused: v.paused, muted: v.muted, w: Math.round(v.getBoundingClientRect().width), h: Math.round(v.getBoundingClientRect().height) } : 'intro gone'; })()`);

await send('Runtime.enable');
await send('Page.enable');

// Phone: a normal launch, autoplay rules like a real browser (muted video may autoplay).
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: `${baseUrl}/` });
await sleep(1200);
console.log('phone 1s:', JSON.stringify(await state()));
await shot('intro-phone-1s');
await sleep(3500);
console.log('phone 4.5s:', JSON.stringify(await state()));
await shot('intro-phone-4s');
await sleep(4000);
await shot('intro-phone-8s');
await sleep(4000);
console.log('phone 12.5s:', JSON.stringify(await state()), '| home visible:', await ev(`!!document.querySelector('.nav') && !document.querySelector('[inert]')`));
await shot('intro-phone-after');

// Skip button.
await send('Page.reload');
await sleep(1500);
await ev(`document.querySelector('.intro-skip').click()`);
await sleep(700);
console.log('after Skip:', JSON.stringify(await state()));

// Computer screen.
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send('Page.reload');
await sleep(4000);
console.log('desktop 4s:', JSON.stringify(await state()));
await shot('intro-desktop-4s');

// Reduced motion: no intro at all.
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await send('Page.reload');
await sleep(1200);
console.log('reduced motion:', JSON.stringify(await state()));
console.log('page errors:', errors.length ? errors : 'none');
ws.close();
chrome.kill();
