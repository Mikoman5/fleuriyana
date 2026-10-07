// Phone-sized screenshots via the Chrome DevTools Protocol (no extra packages).
// usage: (preview running) node tools/screenshots.mjs <outDir> http://localhost:4173
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [outDir, baseUrl] = process.argv.slice(2);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9333;
const SHOTS = [
  { name: '1-home-en-light', path: '', lang: 'en', scheme: 'light' },
  { name: '2-home-ru-light', path: '', lang: 'ru', scheme: 'light' },
  { name: '3-home-en-dark', path: '', lang: 'en', scheme: 'dark' },
  { name: '4-orchids-ru-dark', path: '#/orchids', lang: 'ru', scheme: 'dark' },
  { name: '5-more-ru-light', path: '#/more', lang: 'ru', scheme: 'light' },
  { name: '6-care-en-light', path: '#/care', lang: 'en', scheme: 'light' },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'ofy-'))}`, 'about:blank',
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
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
  }
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const n = ++id;
    pending.set(n, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
    ws.send(JSON.stringify({ id: n, method, params }));
  });

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

for (const s of SHOTS) {
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'prefers-color-scheme', value: s.scheme }] });
  await send('Network.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14) Mobile', acceptLanguage: s.lang });
  await send('Emulation.setLocaleOverride', { locale: s.lang === 'ru' ? 'ru-RU' : 'en-US' }).catch(() => {});
  // Fresh start for each shot: no saved language/theme, so the device settings above decide.
  await send('Page.navigate', { url: `${baseUrl}/` });
  await sleep(500);
  await send('Runtime.evaluate', { expression: 'localStorage.clear()' });
  await send('Page.navigate', { url: `${baseUrl}/${s.path}` });
  await sleep(1500);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(outDir, `${s.name}.png`), Buffer.from(data, 'base64'));
  const { result } = await send('Runtime.evaluate', {
    expression: 'JSON.stringify({w: document.documentElement.scrollWidth, vw: innerWidth, lang: document.documentElement.lang, theme: document.documentElement.dataset.theme})',
  });
  console.log(s.name, result.value);
}
console.log('page errors:', errors.length ? errors : 'none');
ws.close();
chrome.kill();
