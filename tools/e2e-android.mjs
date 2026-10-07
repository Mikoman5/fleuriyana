// Walk-through on a running emulator/device with the DEBUG build installed:
// in-app steps via the WebView's DevTools, native screens (camera, photo picker,
// permission prompt, share sheet, Back key, notifications) via adb.
// usage: node tools/e2e-android.mjs <outDir>
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const outDir = process.argv[2];
const ADB = `${process.env.LOCALAPPDATA}/Android/Sdk/platform-tools/adb.exe`;
const PKG = 'com.fleuriyana.app';
const PORT = 9444;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...args) => execFileSync(ADB, args, { encoding: 'utf8' });
const shot = (name) => {
  writeFileSync(join(outDir, `${name}.png`), execFileSync(ADB, ['exec-out', 'screencap', '-p']));
  console.log('shot', name);
};
const focused = () => (adb('shell', 'dumpsys', 'window', 'displays').match(/mCurrentFocus=.*?\{[^}]*\s(\S+)\}/) ?? [])[1] ?? '?';

let ws;
let id = 0;
const pending = new Map();
async function connect() {
  // The socket is named after the app's process; after a restart old ones can linger.
  let page;
  for (let t = 0; t < 20_000 && !page; t += 500) {
    const pid = adb('shell', 'pidof', PKG).trim();
    if (pid && adb('shell', 'cat', '/proc/net/unix').includes(`webview_devtools_remote_${pid}`)) {
      adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${pid}`);
      try {
        page = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((p) => p.type === 'page');
      } catch { /* not ready */ }
    }
    if (!page) await sleep(500);
  }
  if (!page) throw new Error('App WebView not reachable');
  ws?.close();
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  });
  // A fresh launch plays the startup video over the app; skip it (tools/e2e-intro.mjs tests it).
  await evaluate(`document.querySelector('.intro-skip')?.click()`);
  await sleep(500);
  return page;
}
const evaluate = (expression) => new Promise((resolve, reject) => {
  const n = ++id;
  pending.set(n, (m) => {
    const r = m.result;
    if (r?.exceptionDetails) reject(new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
    else resolve(r?.result?.value);
  });
  ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
});
const waitFor = async (expr, what, ms = 10000) => {
  for (let t = 0; t < ms; t += 250) { if (await evaluate(expr)) return; await sleep(250); }
  throw new Error('timeout: ' + what);
};
/** Tap an element for real (adb input), so native pickers see a genuine user gesture. */
async function tap(selectorJs, webviewTop) {
  const r = await evaluate(`(() => { const el = ${selectorJs}; el.scrollIntoView({ block: 'center' });
    const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, devicePixelRatio]; })()`);
  await sleep(300);
  const [x, y, dpr] = r;
  adb('shell', 'input', 'tap', String(Math.round(x * dpr)), String(Math.round(y * dpr + webviewTop)));
}
const byText = (text, sel = 'button, a, label') =>
  `[...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => e.textContent.trim().includes(${JSON.stringify(text)}))`;

// ---- Fresh start ----
adb('shell', 'pm', 'clear', PKG);
adb('shell', 'cmd', 'uimode', 'night', 'no');
adb('shell', 'monkey', '-p', PKG, '-c', 'android.intent.category.LAUNCHER', '1');
await sleep(5000);
const page = await connect();
const top = JSON.parse(page.description).screenY ?? 0;
await waitFor(`!!document.querySelector('.nav')`, 'app loaded');
await evaluate(`localStorage.setItem('ofy.lang', 'en'); location.reload()`).catch(() => {});
await sleep(2500);
await connect();
await waitFor(`!!document.querySelector('.nav')`, 'app reloaded');

// ---- 1. Add an orchid with a (generated) photo ----
await evaluate(`location.hash = '#/add'`);
await waitFor(`!!document.querySelector('.photo-picker')`, 'add form');
await evaluate(`(async () => {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 1600; const g = c.getContext('2d');
  g.fillStyle = '#2d4a2b'; g.fillRect(0, 0, 1200, 1600); g.translate(600, 800);
  for (let i = 0; i < 5; i++) { g.rotate(Math.PI * 0.4); g.fillStyle = '#e48ad6'; g.beginPath(); g.ellipse(0, -300, 140, 320, 0, 0, 7); g.fill(); }
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
  const input = document.querySelectorAll('input[type=file]')[1]; const dt = new DataTransfer();
  dt.items.add(new File([blob], 'o.jpg', { type: 'image/jpeg' })); input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await waitFor(`document.querySelectorAll('.photo-tile').length === 1`, 'photo processed');
await evaluate(`(() => { const el = document.querySelector('form input.input');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, 'Phalaenopsis on Android');
  el.dispatchEvent(new Event('input', { bubbles: true })); })()`);

// ---- 2. Real native pickers from the same form ----
await tap(byText('Take photo'), top);
await sleep(2500);
const camera = focused();
console.log('Take photo opened:', camera);
shot('a1-camera');
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
await sleep(1500);
await tap(byText('Gallery'), top);
await sleep(2500);
const picker = focused();
console.log('Gallery opened:', picker);
shot('a2-gallery-picker');
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
await sleep(1500);
console.log('back in app after pickers:', focused().includes(PKG));

// ---- 3. Android Back on a changed form asks first ----
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
await waitFor(`!!document.querySelector('[role=alertdialog]')`, 'discard dialog from Back key');
shot('a3-back-discard-dialog');
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); // closes the dialog, keeps the form
await waitFor(`!document.querySelector('[role=alertdialog]') && !!document.querySelector('.photo-picker')`, 'dialog closed, still on form');
await evaluate(`${byText('Save orchid', 'button')}.click()`);
await waitFor(`!!document.querySelector('.detail-title')`, 'saved');
await waitFor(`[...document.querySelectorAll('.detail-hero img')].some((i) => i.complete && i.naturalWidth > 0)`, 'photo shows');
shot('a4-detail');

// ---- 4. Back key navigates, then leaves the app from Home ----
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
await sleep(800);
console.log('after Back from new orchid:', await evaluate('location.hash || "#/"'));
await evaluate(`location.hash = '#/'`);
await sleep(600);
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
await sleep(1500);
console.log('Back on Home → app in background:', !focused().includes(PKG));
adb('shell', 'monkey', '-p', PKG, '-c', 'android.intent.category.LAUNCHER', '1');
await sleep(2500);
await connect();

// ---- 5. Reminders: real permission prompt, alarms scheduled, notification fires ----
await evaluate(`location.hash = '#/more'`);
await waitFor(`!!document.querySelector('.reminders input[role=switch]')`, 'reminders card');
await tap(`document.querySelector('.reminders input[role=switch]')`, top);
await sleep(2000);
shot('a5-permission-prompt');
const allow = adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml') && adb('shell', 'cat', '/sdcard/ui.xml')
  .match(/text="Allow"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
if (!allow) throw new Error('Notification permission prompt did not appear');
adb('shell', 'input', 'tap', String((+allow[1] + +allow[3]) >> 1), String((+allow[2] + +allow[4]) >> 1));
await waitFor(`!!document.querySelector('.reminders input[type=time]')`, 'reminders on');
const fire = new Date(Date.now() + 65_000);
const hhmm = `${String(fire.getHours()).padStart(2, '0')}:${String(fire.getMinutes()).padStart(2, '0')}`;
await evaluate(`(() => { const el = document.querySelector('.reminders input[type=time]');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '${hhmm}');
  el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
await sleep(1500);
shot('a6-reminders-on');
const alarms = adb('shell', 'dumpsys', 'alarm').split('\n').filter((l) => new RegExp(`^\\s+RTC(_WAKEUP)? #\\d+: Alarm\\{.*${PKG}`).test(l)).length;
console.log('alarms scheduled for the app:', alarms, '| exact-alarm permission held:',
  adb('shell', 'dumpsys', 'package', PKG).includes('SCHEDULE_EXACT_ALARM: granted=true'));
adb('shell', 'input', 'keyevent', 'KEYCODE_HOME'); // reminder must arrive with the app in the background
console.log(`waiting for the ${hhmm} reminder (inexact alarms may run a little late)…`);
// Only OUR notification counts: the app's record, then its title and text lines.
let posted = '';
for (let t = 0; t < 8 * 60_000 && !posted; t += 10_000) {
  await sleep(10_000);
  const dump = adb('shell', 'dumpsys', 'notification', '--noredact');
  const ours = dump.split(/NotificationRecord\(/).find((rec) => rec.includes(`pkg=${PKG}`) && rec.includes('android.title=String (Fleuriyana)'));
  if (ours) posted = (ours.match(/android\.(title|text)=String \(([^)]*)\)/g) ?? []).join(' | ');
}
console.log('notification posted:', posted || 'NO');
adb('shell', 'cmd', 'statusbar', 'expand-notifications');
await sleep(1500);
shot('a7-notification-shade');
adb('shell', 'cmd', 'statusbar', 'collapse');

// ---- 6. Backup goes to the Android share sheet ----
adb('shell', 'monkey', '-p', PKG, '-c', 'android.intent.category.LAUNCHER', '1');
await sleep(2500);
await connect();
await evaluate(`location.hash = '#/more'`);
await waitFor(`!!${byText('Back up now', 'button')}`, 'backup button');
await tap(byText('Back up now', 'button'), top);
await sleep(3000);
console.log('Back up now opened:', focused());
shot('a8-share-sheet');
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
await sleep(1500);
console.log('status after closing share sheet:', await evaluate(`document.querySelector('.reminders + * , [role=status]')?.textContent ?? document.querySelector('[role=status]')?.textContent`));

// ---- 7. Dark mode follows the phone ----
adb('shell', 'cmd', 'uimode', 'night', 'yes');
await sleep(2500);
await connect();
await evaluate(`location.hash = '#/'`);
await sleep(1000);
console.log('theme in dark mode:', await evaluate('document.documentElement.dataset.theme'));
shot('a9-home-dark');
adb('shell', 'cmd', 'uimode', 'night', 'no');
const errors = adb('logcat', '-d', `--pid=${adb('shell', 'pidof', PKG).trim()}`).split('\n')
  .filter((l) => /Capacitor\/Console.*E |Uncaught|FATAL/.test(l) && !l.includes('safe area CSS'));
console.log('app console errors:', errors.length ? errors : 'none');
ws.close();
