// Real-browser check of the TEST WEBSITE's sample collection (demo build):
// first visit fills the app, every screen has content, Remove works, no re-seeding.
// usage: (demo build served) node tools/e2e-samples.mjs <outDir> <baseUrl> [en|ru]
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [outDir, baseUrl, lang = 'en'] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--remote-debugging-port=9341', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'ofy-smp-'))}`, 'about:blank',
]);
let wsUrl;
for (let i = 0; i < 50 && !wsUrl; i++) {
  await sleep(200);
  try { wsUrl = (await (await fetch('http://127.0.0.1:9341/json/list')).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch { /* starting */ }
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
const waitFor = async (expr, what, ms = 15000) => { for (let t = 0; t < ms; t += 250) { if (await ev(expr)) return; await sleep(250); } throw new Error('timeout: ' + what); };
const shot = async (name) => { const { data } = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(outDir, `${name}.png`), Buffer.from(data, 'base64')); };
const go = async (hash) => { await ev(`location.hash = ${JSON.stringify(hash)}`); await sleep(900); };

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'prefers-color-scheme', value: 'light' }] });
await send('Network.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14) Mobile', acceptLanguage: lang });
await send('Page.navigate', { url: `${baseUrl}/` });

await waitFor(`document.querySelectorAll('.orchid-card').length >= 4`, 'samples on Home');
await sleep(1500);
console.log('Home tiles:', await ev(`[...document.querySelectorAll('.stat')].map((s) => s.querySelector('.stat-value').textContent + ' ' + s.querySelector('.stat-label').textContent).join(' | ')`));
console.log('Today card:', await ev(`document.querySelector('.hero-text').textContent`));
await shot('s1-home');
await go('#/orchids');
console.log('orchids:', await ev(`document.querySelectorAll('.orchid-card').length`), '| with photos:', await ev(`[...document.querySelectorAll('.orchid-card img')].filter((i) => i.complete && i.naturalWidth > 0).length`));
await shot('s2-list');
await ev(`[...document.querySelectorAll('.orchid-card')].find((c) => c.textContent.includes('schilleriana')).click()`);
await waitFor(`!!document.querySelector('.detail-hero img')`, 'detail');
await sleep(800);
await shot('s3-detail-top');
await ev(`document.querySelector('#care-heading').scrollIntoView({ block: 'start' })`);
await sleep(500);
await shot('s4-detail-care');
await go('#/care');
console.log('Care today:', await ev(`[...document.querySelectorAll('.care-detail')].map((d) => d.textContent).join(' | ')`));
await shot('s5-care');
await go('#/journal');
await shot('s6-journal');
await go('#/more');
await shot('s7-more');

// Remove samples → empty app; reload must not bring them back.
await ev(`[...document.querySelectorAll('button')].find((b) => /Remove sample|Удалить примеры/.test(b.textContent)).click()`);
await sleep(400);
await ev(`[...document.querySelectorAll('.dialog button')].find((b) => /Remove sample|Удалить примеры/.test(b.textContent)).click()`);
await waitFor(`document.body.textContent.includes('Sample orchids removed') || document.body.textContent.includes('Примеры удалены')`, 'removed');
await send('Page.reload');
await sleep(2500);
await go('#/orchids');
console.log('after remove + reload, orchids:', await ev(`document.querySelectorAll('.orchid-card').length`));
console.log('page errors:', errors.length ? errors : 'none');
ws.close();
chrome.kill();
