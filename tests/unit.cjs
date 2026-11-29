'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {createHmac} = require('node:crypto');
const {Readable} = require('node:stream');

const {calculate, validateRules, defaults} = require('../shared/pricing.js');
const catalogue = require('../shared/catalogue.js');
const ai = require('../server/ai.cjs');
const messaging = require('../server/messaging.cjs');
const {quotationPdf} = require('../server/pdf.cjs');
const {handler} = require('../server/http.cjs');

test('pricing: canonical ₹5,625 and ₹7,688 totals', () => {
  const r2 = calculate({
    items: [{coverage: 'half', occasion: 'engagement', style: 'arabic', people: 2}],
    travel: 'near'
  });
  assert.equal(r2.total, 5625);
  assert.equal(r2.subtotal, 4125);
  assert.equal(r2.travelFee, 1500);

  const r3 = calculate({
    items: [{coverage: 'half', occasion: 'engagement', style: 'arabic', people: 3}],
    travel: 'near'
  });
  assert.equal(r3.total, 7688);
});

test('pricing: mixed-group booking applies travel once per visit', () => {
  const mixed = calculate({
    items: [
      {coverage: 'bridal', occasion: 'wedding', style: 'traditional', people: 1},
      {coverage: 'minimal', occasion: 'wedding', style: 'arabic', people: 4}
    ],
    travel: 'regional'
  });
  // Bridal: 8000 * 1.6 * 1 * 1 = 12800
  // Guests: 800 * 1.6 * 1.1 * 4 = 5632
  // Travel once: 3500
  assert.equal(mixed.subtotal, 18432);
  assert.equal(mixed.travelFee, 3500);
  assert.equal(mixed.total, 21932);
});

test('pricing: rejects invalid guest count and invalid rules', () => {
  assert.throws(() => calculate({
    items: [{coverage: 'half', occasion: 'engagement', style: 'arabic', people: 51}],
    travel: 'local'
  }), {status: 400});

  assert.throws(() => validateRules({
    ...defaults,
    bases: {...defaults.bases, bridal: -100}
  }), {status: 400});
});

test('ai: schema validation and prompt injection resistance', async () => {
  assert.equal(ai.conforms({motifs: ['lotus'], placement: 'palms', coverage: 'bridal', density: 'dense', complexity: 'intricate', confidence: 'strong'}, {
    type: 'object',
    properties: {
      motifs: {type: 'array', items: {type: 'string', enum: ['lotus']}},
      placement: {type: 'string', enum: ['palms']},
      coverage: {type: 'string', enum: ['bridal']},
      density: {type: 'string', enum: ['dense']},
      complexity: {type: 'string', enum: ['intricate']},
      confidence: {type: 'string', enum: ['strong']}
    },
    required: ['motifs', 'placement', 'coverage', 'density', 'complexity', 'confidence'],
    additionalProperties: false
  }), true);

  assert.equal(ai.conforms({extra: 'bad'}, {
    type: 'object', properties: {}, required: [], additionalProperties: false
  }), false);

  await assert.rejects(
    ai.dispatch('/api/ai/consult', 'POST', {consent: false, language: 'English', messages: ['hi']}, {}, {
      env: {AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'test', AI_MODEL: 'gemini-2.5-flash'}
    }),
    {status: 400}
  );
});

test('ai: validatedImage accepts clean minimal JFIF JPEG and rejects non-JPEG', () => {
  assert.throws(() => ai.validatedImage('not-base64!!!'), {status: 400});
  assert.throws(() => ai.validatedImage(Buffer.from('PNG_FAKE_DATA_1234567890').toString('base64')), {status: 400});

  // Construct minimal valid JPEG: SOI + APP0(JFIF) + SOF0(10x10) + SOS + EOI
  const buf = Buffer.from([
    0xff, 0xd8,
    0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
    0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x0a, 0x00, 0x0a, 0x01, 0x01, 0x11, 0x00,
    0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x7f,
    0xff, 0xd9
  ]);
  const b64 = buf.toString('base64');
  assert.equal(ai.validatedImage(b64), b64);
});

test('pdf: generates searchable PDF-1.4 quotation document', () => {
  const pdf = quotationPdf({
    reference: 'XM-TEST123456',
    items: [{people: 2, coverage: 'half', occasion: 'engagement', style: 'arabic', amount: 4125}],
    subtotal: 4125,
    travelFee: 1500,
    total: 5625,
    validDays: 7,
    minutes: 90
  });
  const text = pdf.toString('ascii');
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.includes('XM-TEST123456'));
  assert.ok(text.includes('INR 5,625'));
});

test('messaging: verifies WhatsApp HMAC-SHA256 webhook signature', () => {
  const secret = 'test-app-secret';
  const payload = JSON.stringify({entry: []});
  const sig = 'sha256=' + createHmac('sha256', secret).update(payload).digest('hex');
  assert.equal(messaging.verify(Buffer.from(payload), sig, secret), true);
  assert.equal(messaging.verify(Buffer.from(payload), 'sha256=deadbeef', secret), false);
});

test('http: /api/config, /api/designs, /api/quotes, and /api/admin/analytics auth guard', async () => {
  async function invoke(method, url, body) {
    const raw = body ? JSON.stringify(body) : '';
    const req = Readable.from(raw ? [Buffer.from(raw)] : []);
    req.method = method;
    req.url = url;
    req.headers = {
      host: '127.0.0.1:4173',
      ...(raw ? {'content-type': 'application/json', 'content-length': String(Buffer.byteLength(raw))} : {})
    };
    req.socket = {remoteAddress: '127.0.0.1'};
    let status = 200;
    const headers = {};
    const chunks = [];
    const res = {
      setHeader: (k, v) => { headers[k.toLowerCase()] = v; },
      end: d => { if (d) chunks.push(Buffer.isBuffer(d) ? d : Buffer.from(d)); },
      set statusCode(s) { status = s; },
      get statusCode() { return status; }
    };
    await handler(req, res);
    return {status, headers, body: Buffer.concat(chunks)};
  }

  const cfg = await invoke('GET', '/api/config');
  assert.equal(cfg.status, 200);
  const cfgJson = JSON.parse(cfg.body.toString());
  assert.equal(cfgJson.database, false);

  const des = await invoke('GET', '/api/designs');
  assert.equal(des.status, 200);
  assert.equal(JSON.parse(des.body.toString()).designs.length, catalogue.length);

  const q = await invoke('POST', '/api/quotes', {
    items: [{coverage: 'half', occasion: 'engagement', style: 'arabic', people: 2}],
    travel: 'near'
  });
  assert.equal(q.status, 200);
  assert.equal(JSON.parse(q.body.toString()).total, 5625);

  const pdf = await invoke('POST', '/api/quotes/pdf', {
    items: [{coverage: 'half', occasion: 'engagement', style: 'arabic', people: 2}],
    travel: 'near',
    expectedTotal: 9999
  });
  assert.equal(pdf.status, 409);

  const adminRes = await invoke('GET', '/api/admin/analytics');
  assert.ok([401, 503].includes(adminRes.status));
});
