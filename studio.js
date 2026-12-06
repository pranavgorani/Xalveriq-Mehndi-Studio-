'use strict';
const byId = id => document.getElementById(id);
const value = id => byId(id).value;
const labelOf = id => byId(id).selectedOptions[0].text;
const money = n => new Intl.NumberFormat('en-IN', {style: 'currency', currency: 'INR', maximumFractionDigits: 0}).format(n);

const styles = (window.StudioCatalogue || []).slice(0, 3);
const dialog = byId('details');
let selected;
let lastFocusedCard = null;

function renderSignatureCards() {
  const container = byId('cards');
  container.replaceChildren();
  for (const s of styles) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'card';

    const img = document.createElement('img');
    img.loading = 'lazy';
    img.width = 480;
    img.height = 360;
    img.src = s.image;
    img.alt = s.title + ' — ' + s.short;

    const h3 = document.createElement('h3');
    h3.textContent = s.title;

    const p = document.createElement('p');
    p.textContent = s.short;

    button.append(img, h3, p);
    button.onclick = () => {
      lastFocusedCard = button;
      selected = s;
      byId('photo').src = s.image;
      byId('photo').alt = s.short;
      byId('styleName').textContent = s.title;
      const desc = byId('description');
      desc.replaceChildren();
      for (const [dtText, ddText] of [['Motifs', s.motifs], ['Placement', s.placement], ['Coverage', s.coverage]]) {
        const dt = document.createElement('dt');
        dt.textContent = dtText;
        const dd = document.createElement('dd');
        dd.textContent = ddText;
        desc.append(dt, dd);
      }
      if (byId('dialogAttribution')) {
        byId('dialogAttribution').textContent = s.attribution || 'Licensed design inspiration';
      }
      dialog.showModal();
    };
    container.append(button);
  }
}
renderSignatureCards();

byId('closeDialog').onclick = () => {
  dialog.close();
  if (lastFocusedCard) lastFocusedCard.focus();
};

const menu = document.querySelector('.menu');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  byId('navigation').classList.toggle('open', open);
}
menu.onclick = () => toggleMenu(menu.getAttribute('aria-expanded') === 'false');
byId('navigation').onclick = () => toggleMenu(false);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    toggleMenu(false);
    menu.focus();
  }
});

function downloadBrief(content) {
  const url = URL.createObjectURL(new Blob([content], {type: 'text/plain;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Xalveriq-artist-brief.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

let plannedCollection;
function carrySelection(s) {
  plannedCollection = s;
  if (s.rate) byId('bookingStyle').value = s.rate;
  if (s.base) byId('coverage').value = s.base;
  byId('bookingOccasion').value = value('occasion').toLowerCase();
  invalidateQuote();
}

window.selectStudioDesign = item => {
  plannedCollection = item;
  if (item.rate) byId('bookingStyle').value = item.rate;
  if (item.base) byId('coverage').value = item.base;
  invalidateQuote();
  location.hash = 'booking';
  byId('bookingOccasion').focus();
};

function showBrief(s) {
  const brief = [
    'Occasion: ' + value('occasion'),
    'Original request: ' + value('preferences'),
    'Collection: ' + s.title,
    'Suggested motifs: ' + s.motifs,
    'Placement: ' + s.placement,
    'Coverage: ' + s.coverage,
    'Confirm with the artist: sides of each hand, final coverage, personal details and appointment timing.'
  ].join('\n');
  const title = document.createElement('h3');
  const copy = document.createElement('p');
  title.textContent = s.title;
  copy.className = 'brief';
  copy.textContent = brief;
  const download = document.createElement('button');
  download.type = 'button';
  download.textContent = 'Download artist brief';
  download.onclick = () => downloadBrief(brief);
  const estimate = document.createElement('button');
  estimate.type = 'button';
  estimate.textContent = 'Estimate this design';
  estimate.onclick = () => {
    carrySelection(s);
    location.hash = 'booking';
    byId('bookingOccasion').focus();
  };
  byId('result').replaceChildren(title, copy, download, estimate);
  carrySelection(s);
}

byId('useStyle').onclick = () => {
  dialog.close();
  byId('preferences').value = selected.title + '. ' + selected.short;
  showBrief(selected);
  location.hash = 'finder';
  byId('preferences').focus();
};

byId('form').oninput = () => byId('result').replaceChildren();
byId('form').onsubmit = e => {
  e.preventDefault();
  const words = new Set(value('preferences').toLowerCase().match(/[a-z]+/g));
  const ranked = styles.map(s => ({s, score: s.terms.split(' ').filter(t => words.has(t)).length})).sort((a, b) => b.score - a.score);
  if (!ranked[0].score || ranked[0].score === ranked[1].score) {
    byId('result').textContent = 'Could you add a visual detail? Try paisley lacework, a floral vine or fine dots.';
    return;
  }
  const occ = [...byId('occasion').options].find(o => words.has(o.value.toLowerCase()));
  if (occ) byId('occasion').value = occ.value;
  showBrief(ranked[0].s);
};

let pricingRules = window.StudioPricing ? window.StudioPricing.defaults : {
  bases: {minimal: 800, half: 1500, full: 2500, bridal: 8000},
  occasions: {wedding: 1.6, engagement: 1.25, festival: 1.1, party: 1.05, everyday: 1},
  styles: {traditional: 1, arabic: 1.1, 'indo-arabic': 1.15, minimal: 0.9, portrait: 1.35},
  travel: {local: 0, near: 1500, regional: 3500, destination: 6000}
};

const travelKeyMap = {'0': 'local', '1500': 'near', '3500': 'regional', '6000': 'destination'};
const travelValueFromKey = key => Object.entries(travelKeyMap).find(([, k]) => k === key)?.[0] || '0';

const rateList = (id, format) => [...byId(id).options].map(opt => opt.text + ' ' + format(opt.value)).join(', ') + '.';
let pricingText = '';
let travelGuideText = '';

function refreshRateGuide() {
  pricingText = 'Coverage bases: ' + rateList('coverage', key => money(pricingRules.bases[key])) +
    ' Occasion multipliers: ' + rateList('bookingOccasion', key => '×' + pricingRules.occasions[key]) +
    ' Style multipliers: ' + rateList('bookingStyle', key => '×' + pricingRules.styles[key]);
  travelGuideText = 'Travel is added once per enquiry: ' + rateList('travel', v => money(Number(v)));
  byId('rateGuide').textContent = pricingText + ' ' + travelGuideText;
}
refreshRateGuide();

function localDay() {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
byId('bookingDate').min = localDay();
byId('bookingDate').onfocus = () => { byId('bookingDate').min = localDay(); };

let enquiryDetails = '';
let lastQuotePayload = null;
let lastQuoteResult = null;
let runtimeConfig = {database: false, consult: false, vision: false, concierge: false, whatsappNumber: ''};

function invalidateMessage() {
  byId('review').hidden = true;
  byId('message').value = '';
  byId('wa').hidden = true;
  byId('wa').removeAttribute('href');
}

function invalidateQuote() {
  byId('quote').hidden = true;
  enquiryDetails = '';
  lastQuotePayload = null;
  lastQuoteResult = null;
  invalidateMessage();
}

const extraGroupsContainer = byId('extraGroups');
const addGroupBtn = byId('addGroupBtn');
if (addGroupBtn && extraGroupsContainer) {
  addGroupBtn.onclick = () => {
    const row = document.createElement('div');
    row.className = 'extra-group-row';

    const makeSelect = (options, cls) => {
      const s = document.createElement('select');
      s.className = cls;
      for (const opt of options) {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.text;
        s.append(o);
      }
      return s;
    };

    const occSel = makeSelect(byId('bookingOccasion').options, 'extra-occasion');
    occSel.value = value('bookingOccasion');
    const covSel = makeSelect(byId('coverage').options, 'extra-coverage');
    covSel.value = 'minimal';
    const stySel = makeSelect(byId('bookingStyle').options, 'extra-style');
    stySel.value = 'arabic';
    const pplInput = document.createElement('input');
    pplInput.type = 'number';
    pplInput.min = '1';
    pplInput.max = '50';
    pplInput.value = '1';
    pplInput.className = 'extra-people';

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'secondary-light-btn';
    removeBtn.textContent = 'Remove';
    removeBtn.onclick = () => {
      row.remove();
      invalidateQuote();
    };

    const wrap = (lblText, control) => {
      const l = document.createElement('label');
      l.textContent = lblText;
      l.append(control);
      return l;
    };

    row.append(
      wrap('Occasion', occSel),
      wrap('Coverage', covSel),
      wrap('Style', stySel),
      wrap('People', pplInput),
      removeBtn
    );
    extraGroupsContainer.append(row);
    invalidateQuote();
  };
}

byId('bookingForm').oninput = invalidateQuote;
byId('bookingForm').onchange = invalidateQuote;

async function refreshAvailability(date) {
  const box = byId('availabilityBox');
  const select = byId('slotSelect');
  const submitDb = byId('submitDbBooking');
  if (!box || !select || !runtimeConfig.database || !date) return;
  try {
    const res = await studioRequest('availability?date=' + encodeURIComponent(date));
    select.replaceChildren();
    if (res.slots?.length) {
      const artistNames = Object.fromEntries((res.artists || []).map(a => [a.id, a.name]));
      for (const slot of res.slots) {
        const opt = document.createElement('option');
        opt.value = slot.artistId + '|' + slot.time;
        opt.textContent = slot.time + ' IST · ' + (artistNames[slot.artistId] || 'Studio Artist');
        select.append(opt);
      }
      box.hidden = false;
      if (submitDb) submitDb.hidden = false;
    } else {
      box.hidden = true;
      if (submitDb) submitDb.hidden = false;
    }
  } catch {
    box.hidden = true;
  }
}

byId('bookingForm').onsubmit = e => {
  e.preventDefault();
  byId('bookingDate').min = localDay();
  if (!e.target.reportValidity()) {
    invalidateQuote();
    return;
  }

  const items = [{
    coverage: value('coverage'),
    occasion: value('bookingOccasion'),
    style: value('bookingStyle'),
    people: Number(value('people'))
  }];

  if (extraGroupsContainer) {
    for (const row of extraGroupsContainer.children) {
      const ppl = Number(row.querySelector('.extra-people').value);
      if (!Number.isInteger(ppl) || ppl < 1 || ppl > 50) {
        invalidateQuote();
        return;
      }
      items.push({
        coverage: row.querySelector('.extra-coverage').value,
        occasion: row.querySelector('.extra-occasion').value,
        style: row.querySelector('.extra-style').value,
        people: ppl
      });
    }
  }

  const travelKey = travelKeyMap[value('travel')] || 'local';
  const calc = window.StudioPricing
    ? window.StudioPricing.calculate({items, travel: travelKey}, pricingRules)
    : (() => {
        const base = pricingRules.bases[items[0].coverage];
        const occasion = pricingRules.occasions[items[0].occasion];
        const style = pricingRules.styles[items[0].style];
        const travelFee = Number(value('travel'));
        const amt = Math.round(base * occasion * style * items[0].people + 1e-8);
        return {items: [{...items[0], base, occasionMultiplier: occasion, styleMultiplier: style, amount: amt}], subtotal: amt, travelFee, total: amt + travelFee};
      })();

  const quoteRef = 'XM-' + Array.from(crypto.getRandomValues(new Uint8Array(6))).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  const amount = money(calc.total);
  const reference = plannedCollection?.rate === value('bookingStyle') ? plannedCollection.title : '';
  const first = calc.items[0];
  const totalPeople = calc.items.reduce((sum, i) => sum + i.people, 0);

  if (byId('quoteRef')) byId('quoteRef').textContent = quoteRef;
  byId('amount').textContent = amount;
  byId('breakdown').textContent = items.length === 1
    ? (reference ? reference + ' · ' : '') + money(first.base) + ' base × ' + first.occasionMultiplier + ' occasion × ' + first.styleMultiplier + ' style × ' + first.people + ' people + ' + money(calc.travelFee) + ' travel = ' + amount
    : calc.items.map((it, idx) => `Group ${idx + 1}: ${it.people} × ${it.coverage} (${it.style}, ${it.occasion}) = ${money(it.amount)}`).join(' · ') + ' + ' + money(calc.travelFee) + ' travel (once) = ' + amount;

  const bridal = items.some(i => i.coverage === 'bridal');
  const days = (Date.parse(value('bookingDate')) - Date.parse(localDay())) / 86400000;
  byId('packageAdvice').textContent = (bridal ? 'Bridal session. Allow a dedicated sitting for hands and feet.' : totalPeople > 1 ? 'Guest-group session. Choose repeatable motifs and discuss staggered arrival times.' : 'Individual session. Confirm the placement and the sides of each hand.') +
    (totalPeople > 1 && items.length === 1 ? ' For mixed coverage, add a guest coverage group or calculate separately with travel on only one estimate.' : '') +
    (days <= 7 ? ' Your preferred date is within a week. Ask the artist to confirm timing.' : ' Share your event time when asking the artist to confirm this date.');

  enquiryDetails = [
    'Reference: ' + quoteRef,
    'Preferred date: ' + value('bookingDate'),
    'Occasion: ' + labelOf('bookingOccasion'),
    reference && 'Collection: ' + reference,
    'Coverage: ' + labelOf('coverage'),
    'Style: ' + labelOf('bookingStyle'),
    'People: ' + totalPeople,
    'Travel: ' + labelOf('travel') + ' (' + money(calc.travelFee) + ')',
    'Estimated total: ' + amount
  ].filter(Boolean).join('\n');

  lastQuotePayload = {items, travel: travelKey, reference: quoteRef, expectedTotal: calc.total};
  lastQuoteResult = {...calc, reference: quoteRef};
  try {
    const sq = JSON.parse(localStorage.getItem('xalveriq_saved_quotes') || '[]');
    sq.unshift({reference: quoteRef, total: calc.total, status: 'Estimate', date: value('bookingDate')});
    localStorage.setItem('xalveriq_saved_quotes', JSON.stringify(sq.slice(0, 10)));
    document.dispatchEvent(new CustomEvent('xalveriq:portal-update'));
  } catch {}

  invalidateMessage();
  byId('quote').hidden = false;
  byId('quote').focus();
  refreshAvailability(value('bookingDate'));
};

if (byId('downloadQuotePdf')) {
  byId('downloadQuotePdf').onclick = async () => {
    if (!lastQuotePayload) return;
    try {
      const response = await fetch('/api/quotes/pdf', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(lastQuotePayload)
      });
      if (!response.ok) throw new Error('PDF unavailable');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = lastQuotePayload.reference + '.pdf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      downloadBrief(enquiryDetails + '\n\nEstimate only — confirmed separately by Xalveriq Mehndi Studio.');
    }
  };
}

byId('enquiry').oninput = () => {
  invalidateMessage();
  byId('phone').setCustomValidity('');
  byId('client').setCustomValidity('');
};

function getWhatsAppNumber() {
  if (runtimeConfig.whatsappNumber) return runtimeConfig.whatsappNumber;
  if (typeof STUDIO_WHATSAPP !== 'undefined' && STUDIO_WHATSAPP) return STUDIO_WHATSAPP;
  if (typeof STUDIO_WHATSAPP_NUMBER !== 'undefined' && STUDIO_WHATSAPP_NUMBER) return STUDIO_WHATSAPP_NUMBER;
  return '';
}

function updateLink() {
  const link = byId('wa');
  const number = getWhatsAppNumber();
  link.hidden = !value('message').trim();
  link.href = 'https://wa.me/' + number + '?text=' + encodeURIComponent(value('message'));
  link.textContent = number ? 'Open studio chat on WhatsApp' : 'Choose a contact on WhatsApp';
}
byId('message').oninput = updateLink;

byId('enquiry').onsubmit = e => {
  e.preventDefault();
  if (!enquiryDetails) return;
  const phone = value('phone').trim(), name = value('client').trim();
  if (!name) byId('client').setCustomValidity('Enter your name.');
  if (!/^[+\d\s()-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, ''))) {
    byId('phone').setCustomValidity('Enter a WhatsApp number with 7 to 15 digits.');
  }
  if (!e.target.reportValidity()) return;
  const locationText = byId('clientLocation')?.value.trim();
  byId('message').value = [
    'Hi Xalveriq Mehndi Studio, please confirm availability for this enquiry.',
    'Name: ' + name,
    'WhatsApp: ' + phone,
    locationText && 'Location: ' + locationText,
    enquiryDetails
  ].filter(Boolean).join('\n');
  byId('review').hidden = false;
  updateLink();
  byId('message').focus();
};

if (byId('submitDbBooking')) {
  byId('submitDbBooking').onclick = async () => {
    const statusEl = byId('bookingServerStatus');
    const phone = value('phone').trim(), name = value('client').trim();
    if (!name || !/^\d{7,15}$/.test(phone.replace(/\D/g, ''))) {
      statusEl.textContent = 'Enter your name and valid WhatsApp number first.';
      return;
    }
    if (!byId('enquiryConsent')?.checked) {
      statusEl.textContent = 'Consent is required before submitting an appointment request.';
      return;
    }
    const slotVal = byId('slotSelect')?.value || '';
    const [artistId, time] = slotVal.split('|');
    const isBooking = Boolean(artistId && time);
    try {
      const res = await studioRequest(isBooking ? 'bookings' : 'enquiries', {
        method: 'POST',
        body: JSON.stringify({
          name,
          phone: phone.replace(/\D/g, ''),
          email: byId('clientEmail')?.value.trim() || '',
          occasion: labelOf('bookingOccasion'),
          location: byId('clientLocation')?.value.trim() || '',
          date: value('bookingDate'),
          people: Number(value('people')),
          package: labelOf('coverage'),
          designs: plannedCollection ? [plannedCollection.key] : [],
          requirements: enquiryDetails,
          consent: true,
          whatsappOptIn: Boolean(byId('whatsappOptIn')?.checked),
          ...(isBooking ? {artistId, time} : {})
        })
      });
      statusEl.textContent = `Request recorded (${res.reference}). Status: ${res.status}. A studio artist will confirm shortly.`;
    } catch (err) {
      statusEl.textContent = err.message;
    }
  };
}

if (byId('aiConsultBtn')) {
  byId('aiConsultBtn').onclick = async () => {
    const out = byId('aiConsultOutput');
    if (!byId('consultConsent')?.checked) {
      out.textContent = 'Please check the consent box before sending your design description to the AI consultant.';
      return;
    }
    const text = value('preferences').trim();
    if (!text) {
      out.textContent = 'Describe your design preferences in the form first.';
      return;
    }
    out.textContent = 'Consulting studio catalogue…';
    try {
      const data = await studioRequest('ai/consult', {
        method: 'POST',
        body: JSON.stringify({
          consent: true,
          language: byId('consultLang').value,
          messages: [text]
        })
      });
      out.replaceChildren();
      const summary = document.createElement('p');
      summary.textContent = `Recommended: ${data.design.title} (${data.coverage} coverage, ${data.complexity} complexity). Motifs: ${data.motifs.join(', ') || data.design.motifs}.`;
      out.append(summary);
      if (data.estimate) {
        const est = document.createElement('p');
        est.textContent = `Deterministic estimate: ${money(data.estimate.total)} (services ${money(data.estimate.subtotal)} + travel ${money(data.estimate.travelFee)}).`;
        out.append(est);
      }
      if (data.questions?.length) {
        const q = document.createElement('p');
        q.className = 'muted';
        q.textContent = 'Details to confirm: ' + data.questions.join(', ') + '.';
        out.append(q);
      }
    } catch (err) {
      out.textContent = err.message;
    }
  };
}

const topics = [
  [/availab|slot|date|appointment|free|opening/, 'Send your preferred date to the studio. The artist checks the calendar and confirms the appointment directly.'],
  [/travel|distance|km|outside/, () => travelGuideText],
  [/dry|dri(e|ed)/, 'Drying time varies with paste thickness and humidity. Leave the design uncovered and still while it sets. Ask your artist when it is ready for removal.'],
  [/aftercare|care|wash|last|water|remov/, 'Avoid rubbing the design as it sets. Follow your artist’s instructions for removing their paste and when to wash the area.'],
  [/pric|cost|rate|budget|charge|expensive|how much/, () => pricingText],
  [/book|reserve|whatsapp/, 'Calculate an estimate, add your details and review the WhatsApp message. Send the enquiry to the studio for confirmation.']
];

byId('chat').onsubmit = async e => {
  e.preventDefault();
  const q = value('question').trim();
  if (runtimeConfig.concierge) {
    try {
      const res = await studioRequest('ai/concierge', {
        method: 'POST',
        body: JSON.stringify({consent: true, language: 'English', messages: [q]})
      });
      if (res.answer) {
        byId('answer').textContent = res.answer;
        return;
      }
    } catch {
      // Fall back cleanly to deterministic local FAQ rules.
    }
  }
  const answers = topics.filter(([re]) => re.test(q.toLowerCase()));
  byId('answer').textContent = answers.length
    ? answers.map(([, answer]) => (typeof answer === 'function' ? answer() : answer)).join(' ')
    : 'Ask about pricing, travel, booking, availability, drying or aftercare. You can include other questions in your studio enquiry.';
};

Promise.resolve(window.studioReady).then(cfg => {
  runtimeConfig = cfg || runtimeConfig;
  if (cfg?.consult && byId('aiConsultControls')) {
    byId('aiConsultControls').hidden = false;
    byId('aiConsultStatus').textContent = 'AI design consultant ready (English, Hindi, Marathi, Hinglish).';
  }
  if (cfg?.database && byId('submitDbBooking')) {
    byId('submitDbBooking').hidden = false;
  }
}).catch(() => {});

fetch('/api/pricing', {cache: 'no-store'})
  .then(r => (r.ok ? r.json() : null))
  .then(data => {
    if (data?.pricing) {
      pricingRules = data.pricing;
      refreshRateGuide();
    }
  })
  .catch(() => {});
