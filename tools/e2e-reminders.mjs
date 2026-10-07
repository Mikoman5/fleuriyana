// Real-browser check that a reminder actually fires: grants notification permission,
// records every Notification the page creates, sets the reminder one minute ahead, waits.
// usage: (preview running) node tools/e2e-reminders.mjs <outDir> http://localhost:4173
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [outDir, baseUrl] = process.argv.slice(2);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9335;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'ofy-rem-'))}`, 'about:blank',
]);
let wsUrl;
for (let i = 0; i < 50 && !wsUrl; i++) {
  await sleep(200);
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    wsUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
  } catch { /* not up yet */ }
}
const browserWs = (await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl;

function connect(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    else if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id;
    pending.set(n, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  return { ready: new Promise((r) => ws.addEventListener('open', r, { once: true })), send, errors, close: () => ws.close() };
}

const browser = connect(browserWs);
await browser.ready;
await browser.send('Browser.grantPermissions', { origin: new URL(baseUrl).origin, permissions: ['notifications'] });

const page = connect(wsUrl);
await page.ready;
const { send, errors } = page;
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};
const waitFor = async (expr, what, ms = 8000) => {
  for (let t = 0; t < ms; t += 200) { if (await evaluate(expr)) return; await sleep(200); }
  throw new Error(`timeout: ${what}`);
};

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'prefers-color-scheme', value: 'light' }] });
await send('Network.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14) Mobile', acceptLanguage: 'en' });
// Record notifications the page shows, while still letting them through.
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `window.__shown = [];
    const Real = window.Notification;
    window.Notification = class extends Real {
      constructor(title, opts) { super(title, opts); window.__shown.push({ title, body: opts && opts.body }); }
    };
    Object.defineProperty(window.Notification, 'permission', { get: () => Real.permission });
    window.Notification.requestPermission = (...a) => Real.requestPermission(...a);`,
});
await send('Page.navigate', { url: `${baseUrl}/#/add` });
await sleep(1500);

const setValue = (sel, v) => `(() => { const el = document.querySelector(${JSON.stringify(sel)});
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(v)});
  el.dispatchEvent(new Event('input', { bubbles: true })); })()`;

await evaluate(setValue('form input.input', 'Reminder test orchid'));
await evaluate(`document.querySelector('button[type=submit]').click()`);
await waitFor(`!!document.querySelector('.detail-title')`, 'saved');

await evaluate(`location.hash = '#/more'`);
await waitFor(`!!document.querySelector('.reminders input[role=switch]')`, 'reminders card');
await evaluate(`document.querySelector('.reminders input[role=switch]').click()`);
await waitFor(`!!document.querySelector('.reminders input[type=time]')`, 'time input');

const fire = new Date(Date.now() + 60_000);
const hhmm = `${String(fire.getHours()).padStart(2, '0')}:${String(fire.getMinutes()).padStart(2, '0')}`;
await evaluate(setValue('.reminders input[type=time]', hhmm));
await sleep(800);
const { data } = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(join(outDir, 'reminders-on.png'), Buffer.from(data, 'base64'));
console.log('reminder set for', hhmm, '| card says:', await evaluate(`document.querySelector('.reminders .hint.left[aria-live]')?.textContent`));

const msUntil = new Date(fire.getFullYear(), fire.getMonth(), fire.getDate(), fire.getHours(), fire.getMinutes()).getTime() - Date.now();
console.log(`waiting ${Math.round(msUntil / 1000)}s for it to fire…`);
await waitFor(`window.__shown.length > 0`, 'notification', msUntil + 15_000);
console.log('notification shown:', JSON.stringify(await evaluate('window.__shown')));
console.log('page errors:', errors.length ? errors : 'none');
page.close();
browser.close();
chrome.kill();
