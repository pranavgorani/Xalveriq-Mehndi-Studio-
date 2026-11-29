'use strict';
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {spawn} = require('node:child_process');
const assert = require('node:assert/strict');

const pause = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(check) {
  for (let i = 0; i < 100; i++) {
    const result = await check();
    if (result) return result;
    await pause(80);
  }
  throw Error('Timed out waiting for check');
}

async function run() {
  let serverProcess;
  try {
    await fetch('http://127.0.0.1:4173', {signal: AbortSignal.timeout(1000)});
  } catch {
    serverProcess = spawn(process.execPath, [path.join(__dirname, '..', 'serve.cjs')], {stdio: 'ignore'});
    await pause(350);
  }

  console.log('Starting e2e-v2...');
  const evidenceDir = path.join(__dirname, '..', 'evidence', 'after');
  await fs.mkdir(evidenceDir, {recursive: true});
  console.log('Created evidenceDir:', evidenceDir);

  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'xalveriq-v2-'));
  const chrome = spawn(
    process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-background-networking', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'],
    {windowsHide: true, stdio: 'ignore'}
  );

  let ws;
  try {
    const port = await waitFor(async () => {
      try { return (await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; } catch { return false; }
    });
    const targets = async () => await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    const page = (await targets()).find(t => t.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise(resolve => { ws.onopen = resolve; });

    let id = 0;
    const calls = new Map();
    const errors = [];
    const failedResponses = [];
    ws.onmessage = ({data}) => {
      const m = JSON.parse(data);
      if (calls.has(m.id)) {
        const [ok, fail] = calls.get(m.id);
        calls.delete(m.id);
        m.error ? fail(Error(m.error.message)) : ok(m.result);
      }
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails);
      if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) {
        failedResponses.push(m.params.response.status + ' ' + m.params.response.url);
      }
    };

    const send = (method, params = {}) => new Promise((res, rej) => {
      calls.set(++id, [res, rej]);
      ws.send(JSON.stringify({id, method, params}));
    });
    const js = async expression => {
      const r = await send('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true, userGesture: true});
      if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };

    for (const name of ['Page', 'Network', 'Runtime']) await send(name + '.enable');

    for (const width of [360, 390, 768, 1024, 1440, 1920]) {
      await send('Emulation.setDeviceMetricsOverride', {width, height: 900, deviceScaleFactor: 1, mobile: width < 768});
      await send('Page.navigate', {url: 'http://127.0.0.1:4173/'});
      await waitFor(() => js("document.querySelectorAll('.portfolio-card').length === 9"));
      const overflow = await js('document.documentElement.scrollWidth <= innerWidth');
      assert(overflow, 'Horizontal overflow at ' + width);
      const shot = await send('Page.captureScreenshot', {format: 'png'});
      await fs.writeFile(path.join(evidenceDir, `${width}.png`), Buffer.from(shot.data, 'base64'));
    }

    // Portfolio filter & search
    await js("document.querySelectorAll('#portfolioFilters button')[2].click()");
    assert(await js("document.querySelectorAll('.portfolio-card').length >= 1"), 'Category filter works');
    await js("document.querySelector('#portfolioFilters button').click()");
    await js("portfolioSearch.value='lotus';portfolioSearch.dispatchEvent(new Event('input',{bubbles:true}))");
    assert(await js("document.querySelectorAll('.portfolio-card').length >= 1"), 'Portfolio search works');

    // Virtual try-on controls
    await js("tryOnDesign.value='bridal';tryOnScale.value='120';tryOnRotate.value='15';tryOnOpacity.value='75';tryOnDesign.dispatchEvent(new Event('change',{bubbles:true}))");
    await js("tryOnReset.click()");
    assert.equal(await js("tryOnScale.value"), '100');

    // Mixed-group pricing: 1 bridal wedding traditional (12800) + 2 minimal wedding arabic (2816) + 1500 travel = 17116
    await js("bookingOccasion.value='wedding';coverage.value='bridal';bookingStyle.value='traditional';people.value='1';travel.value='1500';bookingDate.value=bookingDate.min;");
    await js("addGroupBtn.click()");
    await js("const r=extraGroups.children[0];r.querySelector('.extra-occasion').value='wedding';r.querySelector('.extra-coverage').value='minimal';r.querySelector('.extra-style').value='arabic';r.querySelector('.extra-people').value='2';");
    await js("bookingForm.requestSubmit()");
    assert.equal(await js("amount.textContent"), '₹17,116');

    // Policies & Admin pages
    await send('Page.navigate', {url: 'http://127.0.0.1:4173/policies.html'});
    await waitFor(() => js("document.querySelector('h1')?.textContent.includes('Privacy')"));
    assert(await js('document.documentElement.scrollWidth <= innerWidth'), 'Policies overflow');

    await send('Page.navigate', {url: 'http://127.0.0.1:4173/admin.html'});
    await waitFor(() => js("!adminOffline.hidden"));
    assert(await js("adminOffline.textContent.includes('offline')"), 'Admin offline state visible');

    assert.deepEqual(errors, [], 'Unexpected runtime exceptions');
    assert.deepEqual(failedResponses, [], 'Unexpected failed HTTP responses');
    console.log('E2E v2 checks passed across 360, 390, 768, 1024, 1440, 1920px + portfolio + try-on + mixed quote + policies + admin.');
  } finally {
    if (ws) ws.close();
    chrome.kill();
    if (serverProcess) serverProcess.kill();
  }
}

run().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
