// Real-browser backup → restore across two separate Chrome profiles ("old phone" → "new phone"):
// real downloads, real file picker, real photos, then checks the restored photos actually render.
// usage: (preview running) node tools/e2e-backup.mjs <outDir> http://localhost:4173
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [outDir, baseUrl] = process.argv.slice(2);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const downloadDir = mkdtempSync(join(tmpdir(), 'ofy-dl-'));

async function launch(port) {
  const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`,
    `--user-data-dir=${mkdtempSync(join(tmpdir(), 'ofy-bk-'))}`, 'about:blank']);
  let pageWs;
  for (let i = 0; i < 50 && !pageWs; i++) {
    await sleep(200);
    try { pageWs = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch { /* starting */ }
  }
  const browserWs = (await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl;
  return { proc, page: await connect(pageWs), browser: await connect(browserWs) };
}

async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const pending = new Map();
  const errors = [];
  const events = [];
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    else if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description);
    else if (msg.method) events.push(msg);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id;
    pending.set(n, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const waitFor = async (expr, what, ms = 15000) => {
    for (let t = 0; t < ms; t += 200) { if (await evaluate(expr)) return; await sleep(200); }
    throw new Error(`timeout: ${what}`);
  };
  return { send, evaluate, waitFor, errors, events, close: () => ws.close() };
}

async function setupPage(p) {
  await p.send('Runtime.enable');
  await p.send('Page.enable');
  await p.send('DOM.enable');
  await p.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'prefers-color-scheme', value: 'light' }] });
  await p.send('Network.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14) Mobile', acceptLanguage: 'en' });
  await p.send('Page.navigate', { url: `${baseUrl}/` });
  await sleep(1500);
}

const HELPERS = `
window.__set = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
window.__flower = async (hue) => { const c = document.createElement('canvas'); c.width = 2000; c.height = 2600; const g = c.getContext('2d');
  g.fillStyle = 'hsl(' + (hue + 120) + ',35%,22%)'; g.fillRect(0, 0, 2000, 2600); g.translate(1000, 1300);
  for (let i = 0; i < 5; i++) { g.rotate(Math.PI * 0.4); g.fillStyle = 'hsl(' + hue + ',70%,65%)'; g.beginPath(); g.ellipse(0, -480, 220, 500, 0, 0, 7); g.fill(); }
  return new File([await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9))], 'o.jpg', { type: 'image/jpeg' }); };
window.__attach = async (hues) => { const input = document.querySelectorAll('input[type=file]')[1]; const dt = new DataTransfer();
  for (const h of hues) dt.items.add(await window.__flower(h)); input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true })); };`;

// ---- Old phone: add orchids with photos, care and a bloom, then back up. ----
const A = await launch(9336);
await setupPage(A.page);
for (const [name, hues] of [['Backed-up Cattleya', [300, 330]], ['Backed-up Phalaenopsis', [20]]]) {
  await A.page.evaluate(`location.hash = '#/add'`);
  await sleep(600);
  await A.page.evaluate(HELPERS);
  await A.page.evaluate(`__attach(${JSON.stringify(hues)})`);
  await A.page.waitFor(`document.querySelectorAll('.photo-tile').length === ${hues.length} && !document.querySelector('button[type=submit]').disabled`, 'photos');
  await A.page.evaluate(`__set(document.querySelector('form input.input'), ${JSON.stringify(name)})`);
  await A.page.evaluate(`document.querySelector('button[type=submit]').click()`);
  await A.page.waitFor(`!!document.querySelector('.detail-title')`, 'saved');
}
await A.page.evaluate(`[...document.querySelectorAll('.care-line button')][0].click()`); // log watering
await sleep(500);

await A.browser.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloadDir, eventsEnabled: true });
await A.page.evaluate(`location.hash = '#/more'`);
await A.page.waitFor(`[...document.querySelectorAll('button')].some((b) => b.textContent.includes('Back up now'))`, 'backup button');
await A.page.evaluate(`[...document.querySelectorAll('button')].find((b) => b.textContent.includes('Back up now')).click()`);
for (let t = 0; t < 20000 && !A.browser.events.some((e) => e.method === 'Browser.downloadProgress' && e.params.state === 'completed'); t += 200) await sleep(200);
const files = readdirSync(downloadDir).filter((f) => f.endsWith('.zip'));
if (files.length !== 1) throw new Error('backup file was not downloaded: ' + readdirSync(downloadDir));
const backupPath = join(downloadDir, files[0]);
console.log('downloaded', files[0], '| status:', await A.page.evaluate(`document.querySelector('[role=status]')?.textContent`));
const { data: shotA } = await A.page.send('Page.captureScreenshot', { format: 'png' });
writeFileSync(join(outDir, 'backup-done.png'), Buffer.from(shotA, 'base64'));
A.proc.kill();

// ---- New phone: empty profile, restore the file. ----
const B = await launch(9337);
await setupPage(B.page);
await B.page.evaluate(`location.hash = '#/more'`);
await B.page.waitFor(`!!document.querySelector('input[type=file][accept*=zip]')`, 'restore input');
const { root } = await B.page.send('DOM.getDocument', { depth: -1, pierce: true });
const { nodeId } = await B.page.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'input[type=file][accept*=zip]' });
await B.page.send('DOM.setFileInputFiles', { nodeId, files: [backupPath] });
await B.page.waitFor(`!!document.querySelector('[role=alertdialog]')`, 'confirm dialog');
console.log('dialog says:', await B.page.evaluate(`document.querySelector('.dialog-text').textContent`));
const { data: shotDialog } = await B.page.send('Page.captureScreenshot', { format: 'png' });
writeFileSync(join(outDir, 'restore-confirm.png'), Buffer.from(shotDialog, 'base64'));
await B.page.evaluate(`[...document.querySelectorAll('.dialog button')].find((b) => b.textContent === 'Restore').click()`);
await B.page.waitFor(`document.body.textContent.includes('Backup restored.')`, 'restored message');

await B.page.evaluate(`location.hash = '#/orchids'`);
await B.page.waitFor(`document.querySelectorAll('.orchid-card').length === 2`, 'two cards');
await B.page.waitFor(`[...document.querySelectorAll('.orchid-card img')].length === 2 && [...document.querySelectorAll('.orchid-card img')].every((i) => i.complete && i.naturalWidth > 0)`, 'restored photos render');
const imgs = await B.page.evaluate(`[...document.querySelectorAll('.orchid-card img')].map((i) => i.naturalWidth + 'x' + i.naturalHeight)`);
console.log('restored photos rendering at:', imgs.join(', '));
const { data: shotB } = await B.page.send('Page.captureScreenshot', { format: 'png' });
writeFileSync(join(outDir, 'restored-list.png'), Buffer.from(shotB, 'base64'));
console.log('page errors:', [...A.page.errors, ...B.page.errors].length ? [...A.page.errors, ...B.page.errors] : 'none');
B.proc.kill();
