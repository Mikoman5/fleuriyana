// Real-browser walk-through via Chrome DevTools Protocol: real image processing,
// real IndexedDB, reload persistence, phone-size screenshots.
// usage: npm run build && npx vite preview --port 4173, then: node tools/e2e.mjs <outDir> http://localhost:4173
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [outDir, baseUrl] = process.argv.slice(2);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9334;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'ofy-e2e-'))}`, 'about:blank',
]);

let wsUrl;
for (let i = 0; i < 50 && !wsUrl; i++) {
  await sleep(200);
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    wsUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
  } catch { /* not up yet */ }
}
if (!wsUrl) throw new Error('Chrome did not start');

const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  else if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
  else if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'warning')) errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const n = ++id;
  pending.set(n, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
  ws.send(JSON.stringify({ id: n, method, params }));
});
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(`eval failed: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
  return r.result.value;
};
const shot = async (name) => {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(outDir, `${name}.png`), Buffer.from(data, 'base64'));
  const w = await evaluate('document.documentElement.scrollWidth');
  console.log(`shot ${name} scrollWidth=${w}`);
};
const go = async (hash) => { await evaluate(`location.hash = ${JSON.stringify(hash)}`); await sleep(700); };
const waitFor = async (expr, what, ms = 8000) => {
  for (let t = 0; t < ms; t += 100) { if (await evaluate(expr)) return; await sleep(100); }
  throw new Error(`timeout waiting for ${what}`);
};

// Page-side helpers: type into React inputs and attach generated JPEGs to the gallery input.
const HELPERS = `
window.__setValue = (el, value) => {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
};
window.__byLabel = (text) => [...document.querySelectorAll('label')].find((l) => l.textContent.trim() === text)?.control;
window.__click = (text) => {
  const el = [...document.querySelectorAll('button, a, label')].find((b) => b.textContent.trim() === text || b.getAttribute('aria-label') === text);
  if (!el) throw new Error('no element: ' + text);
  el.click();
};
window.__flower = async (hue, w, h) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = 'hsl(' + (hue + 120) + ', 35%, 22%)'; g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2);
  for (let i = 0; i < 5; i++) {
    g.rotate((Math.PI * 2) / 5);
    g.fillStyle = 'hsl(' + hue + ', 70%, ' + (60 + i * 3) + '%)';
    g.beginPath(); g.ellipse(0, -h * 0.18, w * 0.11, h * 0.2, 0, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = 'hsl(' + ((hue + 40) % 360) + ', 80%, 45%)';
  g.beginPath(); g.arc(0, 0, w * 0.07, 0, Math.PI * 2); g.fill();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
  return new File([blob], 'orchid-' + hue + '.jpg', { type: 'image/jpeg' });
};
window.__attach = async (hues) => {
  const input = document.querySelectorAll('input[type=file]')[1];
  const dt = new DataTransfer();
  for (const hue of hues) dt.items.add(await window.__flower(hue, 3024, 4032));
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
};
`;

async function addOrchid({ name, genus, species, location, hues, temp, fragrant }) {
  await go('#/add');
  await evaluate(HELPERS);
  if (hues?.length) {
    await evaluate(`window.__attach(${JSON.stringify(hues)})`);
    await waitFor(`document.querySelectorAll('.photo-tile').length === ${hues.length} && !document.querySelector('button[type=submit]').disabled`, 'photos processed', 20000);
  }
  await evaluate(`__setValue(__byLabel('Name'), ${JSON.stringify(name)})`);
  if (genus) await evaluate(`__setValue(__byLabel('Genus'), ${JSON.stringify(genus)})`);
  if (species) await evaluate(`__setValue(__byLabel('Species'), ${JSON.stringify(species)})`);
  if (location) await evaluate(`__setValue(__byLabel('Location'), ${JSON.stringify(location)})`);
  if (temp) await evaluate(`__click(${JSON.stringify(temp)})`);
  if (fragrant) await evaluate(`document.querySelector('input[role=switch]').click()`);
  return true;
}

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'prefers-color-scheme', value: 'light' }] });
await send('Network.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14) Mobile', acceptLanguage: 'en' });
await send('Page.navigate', { url: `${baseUrl}/` });
await sleep(1200);

// 1) Form with two real photos (12 MP each), before saving.
await addOrchid({ name: 'Cattleya amethystoglossa', genus: 'Cattleya', species: 'amethystoglossa', location: 'East window', hues: [300, 320], temp: 'Intermediate', fragrant: true });
await shot('01-form-with-photos');
await evaluate(`__click('Save orchid')`);
await waitFor(`!!document.querySelector('.detail-hero img')`, 'detail photo');
await sleep(500);
await shot('02-detail');

// Check the stored photos really are compressed.
const sizes = await evaluate(`new Promise((res) => {
  const req = indexedDB.open('orchids-for-yana');
  req.onsuccess = () => {
    const tx = req.result.transaction('photos'); const all = tx.objectStore('photos').getAll();
    all.onsuccess = () => res(all.result.map((p) => ({ full: p.full.size, thumb: p.thumb.size, type: p.full.type })));
  };
})`);
console.log('stored photos:', JSON.stringify(sizes));

// 2) More orchids.
for (const o of [
  { name: 'Phalaenopsis schilleriana', genus: 'Phalaenopsis', species: 'schilleriana', hues: [335], temp: 'Warm' },
  { name: 'Aerangis biloba', genus: 'Aerangis', species: 'biloba', hues: [40] },
  { name: 'Dendrobium kingianum', genus: 'Dendrobium', species: 'kingianum', hues: [280], temp: 'Cool' },
  { name: 'No photo yet', genus: 'Oncidium' },
]) {
  await addOrchid(o);
  await evaluate(`__click('Save orchid')`);
  await waitFor(`!!document.querySelector('.detail-title')`, 'saved ' + o.name);
}

// 3) Reload: data must survive.
await send('Page.reload');
await sleep(1500);
await go('#/orchids');
await waitFor(`document.querySelectorAll('.orchid-card').length === 5`, '5 cards after reload');
await sleep(600);
await shot('03-list-en-light');
await go('#/');
await sleep(600);
await shot('04-home-en-light');

// 3b) Care: everything is "not watered yet" → due today. Mark one, then check the page + journal.
await go('#/care');
await waitFor(`document.querySelectorAll('.check-btn').length === 5`, 'care list');
await shot('04b-care-en-light');
await evaluate(`document.querySelector('.check-btn').click()`);
await waitFor(`!!document.querySelector('.check-btn.checked')`, 'done today section');
await sleep(400);
await shot('04c-care-marked-en-light');
await evaluate(`document.querySelector('.care-row-main').click()`);
await waitFor(`!!document.querySelector('.care-line')`, 'detail care card');
await evaluate(`document.querySelector('.care-line').scrollIntoView({ block: 'center' })`);
await sleep(400);
await shot('04d-detail-care-en-light');
await go('#/journal');
await waitFor(`document.querySelectorAll('.care-row').length === 1`, 'journal entry');
await shot('04e-journal-en-light');
await go('#/');
await sleep(500);
await shot('04f-home-todo-en-light');

// 3c) Blooms: start one on the first orchid through the real dialog.
await go('#/orchids');
await waitFor(`document.querySelectorAll('.orchid-card').length === 5`, 'list for bloom');
await evaluate(`[...document.querySelectorAll('.orchid-card')].pop().click()`); // #1, oldest
await waitFor(`[...document.querySelectorAll('button')].some((b) => b.textContent.includes('New bloom'))`, 'new bloom button');
await evaluate(HELPERS);
await evaluate(`__click('New bloom')`);
await waitFor(`!!document.querySelector('form.dialog')`, 'bloom dialog');
await evaluate(`__setValue(document.querySelectorAll('form.dialog input')[1], '14')`);
await evaluate(`__setValue(document.querySelectorAll('form.dialog input')[2], 'First spike this year')`);
await shot('04g-bloom-dialog-en-light');
await evaluate(`document.querySelector('form.dialog button[type=submit]').click()`);
await waitFor(`!document.querySelector('form.dialog') && [...document.querySelectorAll('button')].some((b) => b.textContent.includes('Bloom ended'))`, 'bloom saved');
await evaluate(`document.getElementById('bloom-heading').scrollIntoView({ block: 'start' })`);
await sleep(400);
await shot('04h-detail-bloom-en-light');
await go('#/');
await sleep(600);
await shot('04i-home-blooming-en-light');

// 4) Russian + dark.
await evaluate(`localStorage.setItem('ofy.lang','ru'); localStorage.setItem('ofy.theme','dark')`);
await send('Page.reload');
await sleep(1500);
await go('#/orchids');
await sleep(800);
await shot('05-list-ru-dark');
await evaluate(`document.querySelector('.orchid-card').click()`);
await sleep(800);
await shot('06-detail-ru-dark');
await evaluate(`[...document.querySelectorAll('button')].find((b) => b.textContent.includes('Удалить орхидею')).click()`);
await sleep(400);
await shot('07-delete-dialog-ru-dark');
await evaluate(`[...document.querySelectorAll('.dialog button')].find((b) => b.textContent === 'Удалить').click()`);
await waitFor(`document.querySelectorAll('.orchid-card').length === 4`, 'list after delete');
const photoCount = await evaluate(`new Promise((res) => { const r = indexedDB.open('orchids-for-yana'); r.onsuccess = () => { const c = r.result.transaction('photos').objectStore('photos').count(); c.onsuccess = () => res(c.result); }; })`);
console.log('photos left after deleting the newest orchid:', photoCount);

console.log('page errors/warnings:', errors.length ? errors : 'none');
ws.close();
chrome.kill();
