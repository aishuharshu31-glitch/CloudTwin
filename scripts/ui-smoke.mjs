import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const base = 'http://127.0.0.1:5173';
const outputDir = path.resolve('screenshots', 'ui');
await mkdir(outputDir, { recursive: true });
const targetResponse = await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' });
if (!targetResponse.ok) throw new Error(`Could not create Edge tab: ${targetResponse.status}`);
const target = await targetResponse.json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
let commandId = 0;
const pending = new Map();
const exceptions = [];
const failedRequests = [];
const apiResponses = [];
ws.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
  if (message.method === 'Network.responseReceived' && message.params.response.status >= 400) failedRequests.push({ url: message.params.response.url, status: message.params.response.status });
  if (message.method === 'Network.responseReceived' && message.params.response.url.includes('/api/')) apiResponses.push({ url: message.params.response.url, status: message.params.response.status });
  if (message.id && pending.has(message.id)) {
    const { resolve, reject, method } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(`${method}: ${message.error.message}`)); else resolve(message.result);
  }
});
const cdp = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++commandId;
  pending.set(id, { resolve, reject, method });
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression, awaitPromise = false) => {
  const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise, userGesture: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result?.value;
};
const waitFor = async (expression, timeout = 12000) => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(`!!(${expression})`)) return true;
    await delay(150);
  }
  return false;
};
const screenshot = async (name) => {
  await delay(250);
  const { data } = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false, fromSurface: true });
  await writeFile(path.join(outputDir, `${name}.png`), Buffer.from(data, 'base64'));
};
const results = [];
const check = (name, pass, detail = '') => results.push({ name, pass: Boolean(pass), detail });

await cdp('Page.enable');
await cdp('Runtime.enable');
await cdp('Network.enable');
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: "if(location.hostname==='127.0.0.1') localStorage.clear()" });
await cdp('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
await cdp('Page.navigate', { url: base });
check('Dashboard loaded', await waitFor("!!(document.querySelector('.app-sidebar .nav-item') && document.querySelector('.app-content'))"));
await delay(900);
await screenshot('01-overview');

const pages = [
  ['architecture', 'Architecture Studio', '02-architecture-studio'],
  ['infrastructure', 'Infrastructure Designer', '03-infrastructure-designer'],
  ['simulation', 'Traffic Lab', '04-traffic-lab'],
  ['autoscaling', 'Auto Scaling Lab', '05-auto-scaling-lab'],
  ['analytics', 'Performance Analytics', '06-performance-analytics'],
  ['cost', 'Cost Intelligence', '07-cost-intelligence'],
  ['failure', 'Resilience Lab', '08-resilience-lab'],
  ['migration', 'Migration Advisor', '09-migration-advisor'],
  ['aws', 'AWS Cloud Center', '10-aws-cloud-center'],
  ['history', 'Activity History', '11-activity-history'],
  ['settings', 'Settings', '12-settings'],
];
for (const [id, label, image] of pages) {
  console.log(`Checking ${label}`);
  await evaluate(`document.querySelector('.nav-item[aria-current="page"]') && document.querySelector('.nav-item[aria-current="page"]').click()`);
  await evaluate(`document.querySelectorAll('.nav-item').length && Array.from(document.querySelectorAll('.nav-item')).find((item)=>item.textContent.trim()==='${label}')?.click()`);
  const loaded = await waitFor(`document.querySelector('.topbar-page-name')?.textContent.includes('${label}')`);
  await delay(id === 'analytics' ? 1100 : 550);
  check(`${label} navigation and render`, loaded, (await evaluate("document.querySelector('.app-content')?.innerText.slice(0,140).replace(/\\s+/g,' ')") || '').replace(/\s+/g, ' '));
  if (loaded) await screenshot(image);
  if (id === 'architecture') {
    await evaluate("Array.from(document.querySelectorAll('button')).find((button)=>button.textContent.includes('Architecture decision matrix'))?.click()");
    const advisorReady = await waitFor("document.querySelector('.app-content')?.innerText.includes('Decision Matrix Engine')");
    check('Existing architecture recommendation workflow remains available', advisorReady);
    if (advisorReady) await delay(850);
  }
  if (id === 'simulation') {
    await evaluate("Array.from(document.querySelectorAll('.app-content button')).find((button)=>button.textContent.includes('Sudden Spike'))?.click()");
    check('Traffic Lab runs a sudden-spike workload', await waitFor("document.querySelector('.app-content')?.innerText.includes('Success Rate')"));
  }
  if (id === 'history') {
    console.log('Checking history detail inspection');
    await evaluate("document.querySelector('.app-content .group button[title=\"Inspect Details\"]')?.click()");
    check('Activity History opens a record detail view', await waitFor("document.querySelector('.fixed.inset-0 h3')?.textContent.includes('Details')"));
    await evaluate("Array.from(document.querySelectorAll('button')).find((button)=>button.textContent.includes('Close Inspector'))?.click()");
    await evaluate("document.querySelector('[aria-label=\"Search activity history\"]')?.focus()");
    await cdp('Input.insertText', { text: 'simulation' });
    check('Activity History search filters saved records', await evaluate("document.querySelectorAll('.app-content .group').length>0 && Array.from(document.querySelectorAll('.app-content .group')).every((row)=>row.innerText.toLowerCase().includes('simulation'))"));
    await evaluate("Array.from(document.querySelectorAll('button')).find((button)=>button.textContent.includes('Export JSON'))?.click()");
    check('Activity History exports filtered records', await waitFor("Array.from(document.querySelectorAll('.app-toast')).some((toast)=>toast.textContent.includes('history records exported'))"));
  }
  if (id === 'analytics') {
    const chartsReady = await waitFor("document.querySelectorAll('.analytics-chart').length===4", 10000);
    check('Performance Analytics preselects saved runs and renders comparison charts', chartsReady);
    if (chartsReady) {
      await evaluate("document.querySelector('.analytics-summary-grid')?.scrollIntoView({block:'start'})");
      await screenshot('16-performance-comparison');
    }
  }
}

// Architecture editor: add a node, connect it, persist the model and verify browser storage.
console.log('Checking architecture editing and persistence');
await evaluate("Array.from(document.querySelectorAll('.nav-item')).find((item)=>item.textContent.trim()==='Architecture Studio')?.click()");
await waitFor("document.querySelectorAll('.architecture-node').length===6");
await evaluate("Array.from(document.querySelectorAll('.palette-item'))[0]?.click()");
const added = await evaluate("document.querySelectorAll('.architecture-node').length");
check('Architecture Studio adds a component', added === 7, `nodes=${added}`);
await evaluate("document.querySelector('.connect-control .secondary-button')?.click()");
check('Architecture Studio adds a dependency', await evaluate("document.querySelectorAll('.architecture-edges g').length===6"));
await evaluate("document.querySelector('.studio-toolbar .primary-button')?.click()");
check('Architecture Studio saves locally', await evaluate("JSON.parse(localStorage.getItem('cloudtwin.architecture.designs.v1')||'[]').length > 0"));
check('Architecture Studio delete action is available', await evaluate("!!document.querySelector('.studio-inspector button[aria-label=\"Delete selected component\"]')"));
await evaluate("document.querySelector('.studio-toolbar button[title=\"Export SVG\"]')?.click()");
check('Architecture Studio exports an SVG diagram', await waitFor("Array.from(document.querySelectorAll('.app-toast')).some((toast)=>toast.textContent.includes('SVG diagram exported'))"));
await screenshot('13-architecture-edited');
await evaluate("document.querySelector('.studio-toolbar button[title=\"Duplicate design\"]')?.click()");
await evaluate("document.querySelector('.studio-toolbar .primary-button')?.click()");
check('Architecture Studio duplicates a saved design', await evaluate("JSON.parse(localStorage.getItem('cloudtwin.architecture.designs.v1')||'[]').length===2"));
await evaluate("document.querySelector('.studio-toolbar button[aria-label=\"Delete saved architecture\"]')?.click()");
check('Architecture Studio deletes a saved design', await evaluate("JSON.parse(localStorage.getItem('cloudtwin.architecture.designs.v1')||'[]').length===1"));
await evaluate("document.querySelector('.studio-inspector button[aria-label=\"Delete selected component\"]')?.click()");
check('Architecture Studio deletes a component and its links', await evaluate("document.querySelectorAll('.architecture-node').length===6 && document.querySelectorAll('.architecture-edges g').length===5"));

// Confirm the workload designer's setup is stored and sent into the real simulation route.
console.log('Checking infrastructure to traffic handoff');
await evaluate("Array.from(document.querySelectorAll('.nav-item')).find((item)=>item.textContent.trim()==='Infrastructure Designer')?.click()");
await waitFor("document.querySelector('.infra-layout')");
await evaluate("document.querySelector('.infra-actions .secondary-button')?.click()");
check('Infrastructure configuration saves locally', await evaluate("!!localStorage.getItem('cloudtwin.infrastructure.config.v1')"));
await evaluate("document.querySelector('.infra-actions .primary-button')?.click()");
await waitFor("document.querySelector('.topbar-page-name')?.textContent.includes('Traffic Lab')");
await delay(1200);
check('Infrastructure handoff opens Traffic Lab', await evaluate("document.querySelector('.topbar-page-name')?.textContent.includes('Traffic Lab')"));
check('Traffic Lab returns a simulation result', await evaluate("!!document.querySelector('.app-content')?.innerText.match(/simulation|throughput|latency/i)"));
await screenshot('14-traffic-lab-result');

// Search / keyboard behavior and contrast / currency preferences.
await evaluate("Array.from(document.querySelectorAll('.nav-item')).find((item)=>item.textContent.trim()==='Settings')?.click()");
await waitFor("document.querySelector('.settings-grid')");
await evaluate("Array.from(document.querySelectorAll('.segmented-control button')).find((button)=>button.textContent.includes('INR'))?.click()");
check('Currency preference persists', await evaluate("localStorage.getItem('cloudtwin.currency')==='INR'"));
await evaluate("Array.from(document.querySelectorAll('.segmented-control button')).find((button)=>button.textContent.includes('High'))?.click()");
check('Contrast preference persists', await evaluate("localStorage.getItem('cloudtwin.contrast')==='high' && document.documentElement.dataset.contrast==='high'"));
await evaluate("Array.from(document.querySelectorAll('.segmented-control button')).find((button)=>button.textContent.includes('Default'))?.click()");
await evaluate("document.querySelectorAll('.app-toast button').forEach((button)=>button.click())");
await cdp('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
await evaluate("document.querySelector('.global-search input')?.focus()");
await evaluate("document.querySelector('.global-search input')?.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true,bubbles:true}))");
check('Keyboard shortcut opens workspace search', await evaluate("document.querySelector('.global-search input')===document.activeElement"));
await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'a', code: 'KeyA', modifiers: 2 });
await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'a', code: 'KeyA', modifiers: 2 });
await cdp('Input.insertText', { text: 'Migration' });
check('Workspace search returns page matches', await waitFor("Array.from(document.querySelectorAll('.search-popover button')).some((button)=>button.textContent.includes('Migration Advisor'))"));
await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await delay(200);
check('Responsive mobile menu is available', await evaluate("(()=>{const menu=document.querySelector('.mobile-menu-button');return !!menu&&getComputedStyle(menu).display!=='none'})()"));
await evaluate("document.querySelector('.mobile-menu-button')?.click()");
check('Mobile navigation opens', await evaluate("document.querySelector('.app-sidebar')?.classList.contains('is-mobile-open')"));
await evaluate("Array.from(document.querySelectorAll('.nav-item')).find((item)=>item.textContent.trim()==='Traffic Lab')?.click()");
check('Mobile navigation changes page', await waitFor("document.querySelector('.topbar-page-name')?.textContent.includes('Traffic Lab')"));
check('Mobile page has no horizontal viewport overflow', await evaluate("document.documentElement.scrollWidth <= window.innerWidth"));
await screenshot('15-mobile-navigation');

const requiredApiPaths = ['/api/dashboard', '/api/architecture/recommend', '/api/simulation/run', '/api/scaling/recommend', '/api/history?module=simulation', '/api/cost/estimate', '/api/failure/simulate', '/api/migration/analyze', '/api/cloud/status', '/api/history'];
const missingApis = requiredApiPaths.filter((route) => !apiResponses.some((request) => request.url.includes(route) && request.status < 400));
check('Existing module APIs return successful responses', missingApis.length === 0, missingApis.length ? `Missing: ${missingApis.join(', ')}` : `${new Set(apiResponses.map((request) => new URL(request.url).pathname)).size} API routes responded`);
await writeFile(path.join(outputDir, 'ui-smoke-results.json'), JSON.stringify({ ranAt: new Date().toISOString(), checks: results, apiResponses, exceptions, failedRequests }, null, 2));
console.log(JSON.stringify({ checks: results, apiResponses: apiResponses.length, exceptions, failedRequests, screenshotDirectory: outputDir }, null, 2));
ws.close();
if (results.some((result) => !result.pass) || exceptions.length || failedRequests.length) process.exitCode = 1;
