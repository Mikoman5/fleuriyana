// Run JavaScript inside the app's WebView on a connected device/emulator (debug build).
// First: adb forward tcp:9444 localabstract:webview_devtools_remote_<pid>
// usage: node tools/android-eval.mjs <file-with-an-expression.js>   (prints the JSON result)
import { readFileSync } from 'node:fs';

const expression = readFileSync(process.argv[2], 'utf8');
const pages = await (await fetch('http://127.0.0.1:9444/json/list')).json();
const page = pages.find((p) => p.type === 'page');
if (!page) throw new Error('No WebView page found — is the app open and the port forwarded?');

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
const msg = await new Promise((r) => ws.addEventListener('message', (e) => r(JSON.parse(e.data)), { once: true }));
ws.close();
if (msg.result?.exceptionDetails) {
  console.error('ERROR:', msg.result.exceptionDetails.exception?.description ?? msg.result.exceptionDetails.text);
  process.exit(1);
}
console.log(JSON.stringify(msg.result?.result?.value ?? msg, null, 1));
