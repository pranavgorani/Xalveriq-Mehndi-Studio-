'use strict';

const crypto = require('node:crypto');
const {calculate, validateRules, defaults} = require('../shared/pricing.js');

const DEFAULT_STUDIO_ID = '00000000-0000-4000-8000-000000000001';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

const fail = (status, message) => Object.assign(new Error(message), {status});

function studioId() {
  const id = process.env.STUDIO_ID || DEFAULT_STUDIO_ID;
  if (!UUID_RE.test(id)) throw fail(500, 'Invalid studio configuration.');
  return id;
}

function configured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function supabaseUrl(suffix) {
  const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  return base + suffix;
}

async function db(path, options = {}) {
  if (!configured()) throw fail(503, 'Studio database is currently offline.');
  const method = options.method || 'GET';
  const headers = {
    apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: 'Bearer ' + process.env.SUPABASE_SERVICE_ROLE_KEY,
    ...options.headers
  };
  let body;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  const response = await fetch(supabaseUrl('/rest/v1/' + path), {
    method,
    headers,
    body,
    signal: AbortSignal.timeout(10000)
  });
  const text = await response.text();
  let parsed = null;
  if (text) {
    try { parsed = JSON.parse(text); } catch { parsed = text; }
  }
  if (!response.ok) {
    const code = parsed?.code;
    const msg = parsed?.message || 'Database request failed.';
    if (code === '23P01') throw fail(409, msg || 'This time slot is unavailable.');
    if (code === '23505') throw fail(409, msg || 'Duplicate record.');
    if (code === '22023') throw fail(400, msg || 'Invalid input.');
    if (code === 'P0002') throw fail(404, msg || 'Record unavailable.');
    throw fail(response.status >= 400 && response.status < 500 ? response.status : 502, msg);
  }
  return parsed;
}

async function rateLimit(key, max, windowSeconds) {
  if (!configured()) return true;
  try {
    return await db('rpc/studio_limit', {
      method: 'POST',
      body: {s: studioId(), bucket_key: key, maximum: max, window_seconds: windowSeconds}
    });
  } catch {
    return true;
  }
}

async function pricing() {
  if (!configured()) return defaults;
  try {
    const rows = await db('pricing_rules?studio_id=eq.' + studioId() + '&select=rules&limit=1');
    return rows?.[0]?.rules || defaults;
  } catch {
    return defaults;
  }
}

async function signedUrl(imagePath) {
  if (!imagePath) return '';
  if (imagePath.startsWith('/assets/')) return imagePath;
  if (!configured()) return '';
  try {
    const res = await fetch(supabaseUrl('/storage/v1/object/sign/studio-gallery/' + encodeURIComponent(imagePath).replace(/%2F/g, '/')), {
      method: 'POST',
      headers: {
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: 'Bearer ' + process.env.SUPABASE_SERVICE_ROLE_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({expiresIn: 3600}),
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) return '';
    const data = await res.json();
    return data?.signedURL ? supabaseUrl('/storage/v1' + data.signedURL) : '';
  } catch {
    return '';
  }
}

async function publicDesigns() {
  if (!configured()) return [];
  try {
    const rows = await db('designs?studio_id=eq.' + studioId() + '&active=eq.true&select=slug,title,category,motifs,complexity,description,image_path,attribution,placement,coverage,base,rate&order=created_at.desc');
    if (!Array.isArray(rows)) return [];
    return Promise.all(rows.map(async row => ({
      key: row.slug,
      title: row.title,
      category: row.category,
      short: row.description,
      motifs: Array.isArray(row.motifs) ? row.motifs.join(', ') : '',
      complexity: row.complexity,
      placement: row.placement,
      coverage: row.coverage,
      base: row.base,
      rate: row.rate,
      attribution: row.attribution,
      terms: [row.title, row.category, row.description, ...(row.motifs || [])].join(' ').toLowerCase(),
      image: await signedUrl(row.image_path)
    })));
  } catch {
    return [];
  }
}

async function aiFlags(envFlags) {
  if (!configured()) return envFlags;
  try {
    const rows = await db('studios?id=eq.' + studioId() + '&select=ai_features&limit=1');
    const studioFeatures = rows?.[0]?.ai_features || {};
    return {
      consult: Boolean(envFlags.consult && studioFeatures.consult !== false),
      concierge: Boolean(envFlags.concierge && studioFeatures.consult !== false),
      vision: Boolean(envFlags.vision && studioFeatures.vision !== false)
    };
  } catch {
    return envFlags;
  }
}

async function knowledge() {
  if (!configured()) return [];
  try {
    const rows = await db('knowledge?studio_id=eq.' + studioId() + '&active=eq.true&select=topic,answer');
    return Array.isArray(rows) ? rows.map(r => ({question: r.topic, answer: r.answer})) : [];
  } catch {
    return [];
  }
}

async function recordUsage({feature, model, success, inputTokens, outputTokens}) {
  if (!configured()) return;
  await db('conversations', {
    method: 'POST',
    body: {
      studio_id: studioId(),
      feature: String(feature || 'unknown').slice(0, 60),
      success: Boolean(success),
      tokens: (Number(inputTokens) || 0) + (Number(outputTokens) || 0),
      cost: 0
    }
  });
}

function parseCookies(req) {
  const header = req.headers?.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function getToken(req) {
  const auth = req.headers?.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return parseCookies(req).xalveriq_admin || '';
}

async function requireAdmin(req) {
  if (!configured() || !process.env.SUPABASE_ANON_KEY) throw fail(503, 'Studio authentication is unavailable.');
  const token = getToken(req);
  if (!token) throw fail(401, 'Sign in to access studio operations.');
  const res = await fetch(supabaseUrl('/auth/v1/user'), {
    headers: {apikey: process.env.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token},
    signal: AbortSignal.timeout(5000)
  });
  if (!res.ok) throw fail(401, 'Your session expired. Sign in again.');
  const user = await res.json();
  if (!user?.id) throw fail(401, 'Invalid session.');
  const profiles = await db('profiles?id=eq.' + encodeURIComponent(user.id) + '&studio_id=eq.' + studioId() + '&active=eq.true&select=id,role&limit=1');
  const profile = profiles?.[0];
  if (!profile || !['owner', 'manager'].includes(profile.role)) throw fail(403, 'Studio administrator permission required.');
  return {id: user.id, email: user.email, role: profile.role};
}

function cleanString(v, max = 240) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function validateSubmission(body, appointment) {
  const name = cleanString(body.name, 100);
  const phone = cleanString(body.phone, 22).replace(/\D/g, '');
  const email = cleanString(body.email, 160);
  if (!name) throw fail(400, 'Enter your name.');
  if (!/^\d{7,15}$/.test(phone)) throw fail(400, 'Enter a WhatsApp number with 7 to 15 digits.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail(400, 'Enter a valid email address.');
  if (body.consent !== true) throw fail(400, 'Consent is required before submitting.');
  const people = body.people === undefined ? 1 : Number(body.people);
  if (!Number.isInteger(people) || people < 1 || people > 50) throw fail(400, 'Guest count must be between 1 and 50.');
  const date = cleanString(body.date, 10);
  if (date && !DATE_RE.test(date)) throw fail(400, 'Use YYYY-MM-DD for the preferred date.');
  const requestId = UUID_RE.test(body.requestId || '') ? body.requestId : crypto.randomUUID();
  const designs = Array.isArray(body.designs) ? body.designs.filter(d => typeof d === 'string').slice(0, 12).map(d => d.slice(0, 80)) : [];
  const details = {
    requestId,
    name,
    phone,
    email,
    occasion: cleanString(body.occasion, 60),
    location: cleanString(body.location, 160),
    date,
    people,
    package: cleanString(body.package, 60),
    designs,
    requirements: cleanString(body.requirements, 1000),
    consent: true,
    whatsappOptIn: Boolean(body.whatsappOptIn)
  };
  if (appointment) {
    if (!UUID_RE.test(body.artistId || '')) throw fail(400, 'Select an available artist.');
    if (!DATE_RE.test(date)) throw fail(400, 'Select an appointment date.');
    if (!TIME_RE.test(body.time || '')) throw fail(400, 'Select an appointment time.');
    details.artistId = body.artistId;
    details.time = body.time;
  }
  return details;
}

async function dispatch(pathWithQuery, method, body, req, res) {
  const url = new URL(pathWithQuery, 'http://localhost');
  const path = url.pathname;
  const s = studioId();

  if (path === '/api/availability' && method === 'GET') {
    const date = url.searchParams.get('date') || '';
    if (!DATE_RE.test(date)) throw fail(400, 'Provide a valid date (YYYY-MM-DD).');
    if (!configured()) return {configured: false, date, timezone: 'Asia/Kolkata', slots: [], artists: []};
    const [slots, artists] = await Promise.all([
      db('rpc/studio_slots', {method: 'POST', body: {s, on_day: date}}),
      db('artists?studio_id=eq.' + s + '&active=eq.true&select=id,name,session_minutes,buffer_minutes')
    ]);
    return {configured: true, date, timezone: 'Asia/Kolkata', slots: Array.isArray(slots) ? slots : [], artists: Array.isArray(artists) ? artists : []};
  }

  if ((path === '/api/enquiries' || path === '/api/bookings') && method === 'POST') {
    const appointment = path === '/api/bookings';
    const details = validateSubmission(body, appointment);
    if (!configured()) throw fail(503, 'Database booking is unavailable right now. Use the WhatsApp enquiry handoff.');
    return await db('rpc/studio_submit', {method: 'POST', body: {s, details, appointment}});
  }

  if (path === '/api/admin/login' && method === 'POST') {
    if (!configured() || !process.env.SUPABASE_ANON_KEY) throw fail(503, 'Studio authentication is unavailable.');
    const email = cleanString(body.email, 160);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!email || !password) throw fail(400, 'Enter your email and password.');
    const authRes = await fetch(supabaseUrl('/auth/v1/token?grant_type=password'), {
      method: 'POST',
      headers: {apikey: process.env.SUPABASE_ANON_KEY, 'Content-Type': 'application/json'},
      body: JSON.stringify({email, password}),
      signal: AbortSignal.timeout(8000)
    });
    if (!authRes.ok) throw fail(401, 'Invalid studio credentials.');
    const session = await authRes.json();
    const profiles = await db('profiles?id=eq.' + encodeURIComponent(session.user?.id || '') + '&studio_id=eq.' + s + '&active=eq.true&select=id,role&limit=1');
    if (!profiles?.length) throw fail(403, 'Account is not authorized for this studio.');
    const secure = String(process.env.APP_URL || '').startsWith('https://') ? '; Secure' : '';
    if (res) res.setHeader('Set-Cookie', 'xalveriq_admin=' + encodeURIComponent(session.access_token) + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=3600' + secure);
    return {authenticated: true, role: profiles[0].role, email: session.user.email};
  }

  if (path === '/api/admin/logout' && method === 'POST') {
    if (res) res.setHeader('Set-Cookie', 'xalveriq_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    return {authenticated: false};
  }

  if (path.startsWith('/api/admin/') || path.startsWith('/api/bookings/')) {
    const admin = await requireAdmin(req);

    const bookingMatch = path.match(/^\/api(?:\/admin)?\/bookings\/([0-9a-f-]{36})$/i);
    if (bookingMatch && method === 'PATCH') {
      const target = cleanString(body.status, 40);
      if (!['Requested', 'Pending confirmation', 'Confirmed', 'Completed', 'Cancelled', 'Rescheduled'].includes(target)) {
        throw fail(400, 'Invalid booking status.');
      }
      return await db('rpc/studio_update_booking', {
        method: 'POST',
        body: {s, record_id: bookingMatch[1], actor: admin.id, details: body}
      });
    }

    if (path === '/api/admin/analytics' && method === 'GET') {
      const [analytics, studio] = await Promise.all([
        db('rpc/studio_analytics', {method: 'POST', body: {s}}),
        db('studios?id=eq.' + s + '&select=name,timezone,ai_features&limit=1')
      ]);
      return {analytics, studio: studio?.[0] || null, role: admin.role, email: admin.email};
    }

    if (path === '/api/admin/bookings' && method === 'GET') {
      const [bookings, artists, availability] = await Promise.all([
        db('bookings?studio_id=eq.' + s + '&select=id,reference,status,starts_at,ends_at,paid_amount,customer:customers(id,name,phone,email,whatsapp_opt_in),artist:artists(id,name)&order=starts_at.desc&limit=100'),
        db('artists?studio_id=eq.' + s + '&select=id,name,active,session_minutes,buffer_minutes'),
        db('availability?studio_id=eq.' + s + '&select=id,artist_id,kind,weekday,day,opens,closes&order=created_at.desc&limit=100')
      ]);
      return {bookings, artists, availability};
    }

    if (path === '/api/admin/customers' && method === 'GET') {
      const customers = await db('customers?studio_id=eq.' + s + '&select=id,name,phone,email,notes,whatsapp_opt_in,created_at,leads(id,reference,occasion,location,preferred_date,people,package,designs,requirements)&order=created_at.desc&limit=100');
      return {customers};
    }

    const customerMatch = path.match(/^\/api\/admin\/customers\/([0-9a-f-]{36})$/i);
    if (customerMatch && method === 'PATCH') {
      const notes = cleanString(body.notes, 1000);
      const updated = await db('customers?id=eq.' + customerMatch[1] + '&studio_id=eq.' + s, {
        method: 'PATCH',
        headers: {Prefer: 'return=representation'},
        body: {notes}
      });
      await db('audit_logs', {method: 'POST', body: {studio_id: s, actor_id: admin.id, action: 'customer.notes', record_id: customerMatch[1]}});
      return {customer: updated?.[0] || null};
    }

    if (path === '/api/admin/quotations' && method === 'GET') {
      const quotations = await db('quotations?studio_id=eq.' + s + '&select=id,reference,status,total,valid_until,snapshot,customer:customers(id,name,phone)&order=created_at.desc&limit=100');
      return {quotations};
    }

    if (path === '/api/admin/quotations' && method === 'POST') {
      const rules = await pricing();
      const estimate = calculate(body, rules);
      const status = body.status === 'Approved' ? 'Approved' : 'Draft';
      const details = {
        customerId: UUID_RE.test(body.customerId || '') ? body.customerId : null,
        leadId: UUID_RE.test(body.leadId || '') ? body.leadId : null,
        status
      };
      return await db('rpc/studio_quote', {
        method: 'POST',
        body: {s, record_id: UUID_RE.test(body.id || '') ? body.id : null, actor: admin.id, details, estimate}
      });
    }

    if (path === '/api/admin/pricing' && method === 'PUT') {
      const rules = validateRules(body.rules);
      await db('pricing_rules?on_conflict=studio_id', {
        method: 'POST',
        headers: {Prefer: 'resolution=merge-duplicates,return=representation'},
        body: {studio_id: s, rules}
      });
      await db('audit_logs', {method: 'POST', body: {studio_id: s, actor_id: admin.id, action: 'pricing.update'}});
      return {pricing: rules};
    }

    if (path === '/api/admin/designs' && method === 'GET') {
      const designs = await db('designs?studio_id=eq.' + s + '&select=*&order=created_at.desc');
      return {designs};
    }

    if (path === '/api/admin/designs' && method === 'POST') {
      const slug = cleanString(body.slug, 60).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
      const title = cleanString(body.title, 80);
      const category = cleanString(body.category, 60) || 'Bridal';
      if (!slug || !title) throw fail(400, 'Slug and title are required.');
      await db('design_categories?on_conflict=studio_id,name', {
        method: 'POST',
        headers: {Prefer: 'resolution=ignore-duplicates'},
        body: {studio_id: s, name: category}
      });
      const created = await db('designs', {
        method: 'POST',
        headers: {Prefer: 'return=representation'},
        body: {
          studio_id: s,
          slug,
          title,
          category,
          motifs: Array.isArray(body.motifs) ? body.motifs.slice(0, 12).map(m => cleanString(m, 40)) : [],
          complexity: cleanString(body.complexity, 30) || 'moderate',
          description: cleanString(body.description, 300),
          image_path: cleanString(body.imagePath, 240) || '/assets/photography/bridal.webp',
          attribution: cleanString(body.attribution, 200) || 'Studio portfolio',
          placement: cleanString(body.placement, 120) || 'Palms and wrists',
          coverage: cleanString(body.coverage, 120) || 'Half hand',
          base: Object.hasOwn(defaults.bases, body.base) ? body.base : 'half',
          rate: Object.hasOwn(defaults.styles, body.rate) ? body.rate : 'traditional',
          active: body.active !== false
        }
      });
      return {design: created?.[0] || null};
    }

    const designMatch = path.match(/^\/api\/admin\/designs\/([0-9a-f-]{36})$/i);
    if (designMatch && method === 'DELETE') {
      await db('designs?id=eq.' + designMatch[1] + '&studio_id=eq.' + s, {method: 'DELETE'});
      return {deleted: true};
    }

    if (path === '/api/admin/images' && method === 'POST') {
      const mime = ['image/webp', 'image/jpeg', 'image/png'].includes(body.type) ? body.type : '';
      const raw = typeof body.data === 'string' ? body.data : '';
      if (!mime || !raw || raw.length > 1500000) throw fail(400, 'Upload a WebP, JPEG, or PNG image under 1.5 MB.');
      const ext = mime.split('/')[1] === 'jpeg' ? 'jpg' : mime.split('/')[1];
      const objectPath = s + '/' + crypto.randomUUID() + '.' + ext;
      const up = await fetch(supabaseUrl('/storage/v1/object/studio-gallery/' + objectPath), {
        method: 'POST',
        headers: {
          apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: 'Bearer ' + process.env.SUPABASE_SERVICE_ROLE_KEY,
          'Content-Type': mime
        },
        body: Buffer.from(raw, 'base64'),
        signal: AbortSignal.timeout(10000)
      });
      if (!up.ok) throw fail(502, 'Image storage upload failed.');
      return {imagePath: objectPath};
    }

    if (path === '/api/admin/knowledge' && method === 'GET') {
      const items = await db('knowledge?studio_id=eq.' + s + '&select=id,topic,answer,active&order=created_at.desc');
      return {knowledge: items};
    }

    if (path === '/api/admin/knowledge' && method === 'POST') {
      const topic = cleanString(body.topic, 120);
      const answer = cleanString(body.answer, 600);
      if (!topic || !answer) throw fail(400, 'Question topic and answer are required.');
      const created = await db('knowledge', {
        method: 'POST',
        headers: {Prefer: 'return=representation'},
        body: {studio_id: s, topic, answer, active: true}
      });
      return {item: created?.[0] || null};
    }

    const kbMatch = path.match(/^\/api\/admin\/knowledge\/([0-9a-f-]{36})$/i);
    if (kbMatch && method === 'DELETE') {
      await db('knowledge?id=eq.' + kbMatch[1] + '&studio_id=eq.' + s, {method: 'DELETE'});
      return {deleted: true};
    }

    if (path === '/api/admin/ai-features' && method === 'PATCH') {
      const aiFeatures = {consult: Boolean(body.consult), vision: Boolean(body.vision)};
      await db('studios?id=eq.' + s, {method: 'PATCH', body: {ai_features: aiFeatures}});
      return {ai_features: aiFeatures};
    }

    if (path === '/api/admin/availability' && method === 'POST') {
      if (!UUID_RE.test(body.artistId || '')) throw fail(400, 'Select an artist.');
      const kind = body.kind === 'blocked' ? 'blocked' : 'weekly';
      const opens = cleanString(body.opens, 5);
      const closes = cleanString(body.closes, 5);
      if (!TIME_RE.test(opens) || !TIME_RE.test(closes)) throw fail(400, 'Use HH:MM for opening and closing times.');
      const row = {studio_id: s, artist_id: body.artistId, kind, opens, closes};
      if (kind === 'blocked') {
        if (!DATE_RE.test(body.day || '')) throw fail(400, 'Provide a valid date.');
        row.day = body.day;
      } else {
        const weekday = Number(body.weekday);
        if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) throw fail(400, 'Weekday must be 0–6.');
        row.weekday = weekday;
      }
      const created = await db('availability', {method: 'POST', headers: {Prefer: 'return=representation'}, body: row});
      return {availability: created?.[0] || null};
    }
  }

  return undefined;
}

module.exports = {
  studioId,
  configured,
  db,
  rateLimit,
  pricing,
  publicDesigns,
  aiFlags,
  knowledge,
  recordUsage,
  dispatch
};
