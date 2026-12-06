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
    await pause(400);
  }

  const evidenceDir = path.join(__dirname, '..', 'evidence', 'v3');
  await fs.mkdir(evidenceDir, {recursive: true});

  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'xalveriq-v3-'));
  const chrome = spawn(
    process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    ['--headless=new', '--no-sandbox', '--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--disable-background-networking', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'],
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

    for (const width of [320, 375, 390, 430, 768, 1024, 1440, 1920]) {
      await send('Emulation.setDeviceMetricsOverride', {width, height: 900, deviceScaleFactor: 1, mobile: width < 768});
      await send('Page.navigate', {url: 'http://127.0.0.1:4173/'});
      await waitFor(() => js("document.querySelectorAll('.portfolio-card').length === 9"));
      const overflow = await js('document.documentElement.scrollWidth <= innerWidth');
      assert(overflow, 'Horizontal overflow at ' + width);
      if ([390, 768, 1440].includes(width)) {
        const shot = await send('Page.captureScreenshot', {format: 'png'});
        await fs.writeFile(path.join(evidenceDir, `${width}.png`), Buffer.from(shot.data, 'base64'));
      }
    }

    // 3D hero pause control & 3D studio
    await js("heroPauseMotion.click()");
    assert.equal(await js("heroPauseMotion.getAttribute('aria-pressed')"), 'true');
    assert(await js("Boolean(window.Studio3DEngine)"), '3D engine initialized');
    await js("d3Design.value='arabic';d3Design.dispatchEvent(new Event('change',{bubbles:true}))");
    await js("d3AnimPlay.click()");

    // AI Design Lab procedural fallback & Customer Portal sync
    await js("labPrompt.value='Bridal lotus mandala with initials';designLabForm.requestSubmit()");
    await waitFor(() => js("labPreview.querySelector('svg') !== null"));
    assert(await js("labInfo.textContent.includes('Procedural')"), 'Design Lab procedural label visible');
    await js("labSaveBtn.click()");
    assert(await js("customerPortalContent.textContent.includes('Bridal lotus mandala')"), 'Customer portal synced saved concept');

    // Motif Creator
    await js("motifType.value='peacock';motifAddBtn.click()");
    assert(await js("motifCanvas.querySelectorAll('g').length >= 2"), 'Motif added to canvas');
    await js("motifUndoBtn.click()");

    // Stain Visualizer
    await js("stainStageSlider.value='1';stainStageSlider.dispatchEvent(new Event('input',{bubbles:true}))");
    assert(await js("stainStageLabel.textContent.includes('6h')"), 'Stain visualizer updates');

    // Wedding Planner
    await js("wpGuests.value='20';weddingPlannerForm.requestSubmit()");
    assert(await js("weddingPlanOutput.textContent.includes('20 guests')"), 'Wedding planner schedule generated');

    assert.deepEqual(errors, [], 'Unexpected runtime exceptions');
    assert.deepEqual(failedResponses, [], 'Unexpected failed HTTP responses');
    console.log('E2E v3 checks passed across 320, 375, 390, 430, 768, 1024, 1440, 1920px + 3D + Design Lab + Motif Editor + Stain + Wedding Planner + Customer Portal.');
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
