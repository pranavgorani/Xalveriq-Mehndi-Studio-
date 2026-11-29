'use strict';
(() => {
  const byId = id => document.getElementById(id);
  const offlineBox = byId('adminOffline');
  const loginSection = byId('adminLoginSection');
  const appSection = byId('adminApp');
  const logoutBtn = byId('adminLogout');
  const identityEl = byId('adminIdentity');
  const loginError = byId('adminLoginError');

  function showState(state) {
    offlineBox.hidden = state !== 'offline';
    loginSection.hidden = state !== 'login';
    appSection.hidden = state !== 'ready';
    logoutBtn.hidden = state !== 'ready';
  }

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = String(text);
    if (className) node.className = className;
    return node;
  }

  async function loadDashboard() {
    try {
      const data = await studioRequest('admin/analytics');
      showState('ready');
      identityEl.textContent = (data.email || 'Owner') + ' · ' + (data.role || 'owner');
      const a = data.analytics || {};
      const grid = byId('metricsGrid');
      grid.replaceChildren(
        metricCard('Total Enquiries', a.totalEnquiries ?? 0),
        metricCard('Confirmed Bookings', a.confirmedAppointments ?? 0),
        metricCard('Upcoming Sessions', a.upcomingAppointments ?? 0),
        metricCard('Recorded Revenue', '₹' + Number(a.revenue ?? 0).toLocaleString('en-IN')),
        metricCard('Pending Quotations', a.pendingQuotations ?? 0),
        metricCard('Conversion Rate', (a.conversionRate ?? 0) + '%')
      );
      const ai = a.aiUsage || {};
      byId('analyticsDetails').replaceChildren(
        infoBlock('Popular Occasions', formatMap(a.popularOccasions)),
        infoBlock('Requested Designs', formatMap(a.requestedDesigns)),
        infoBlock('Lead Sources', formatMap(a.leadSources)),
        infoBlock('AI Usage', `Calls: ${ai.calls ?? 0} · Failures: ${ai.failures ?? 0} · Tokens: ${ai.tokens ?? 0}`)
      );
      if (data.studio?.ai_features) {
        byId('toggleConsult').checked = data.studio.ai_features.consult !== false;
        byId('toggleVision').checked = data.studio.ai_features.vision !== false;
      }
      await Promise.all([loadBookings(), loadCustomers(), loadQuotations(), loadDesigns(), loadKnowledge()]);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        showState('login');
        identityEl.textContent = 'Sign in required';
      } else {
        showState('offline');
        identityEl.textContent = 'Studio backend unavailable';
      }
    }
  }

  function metricCard(label, val) {
    const card = el('div', undefined, 'policy-block');
    card.append(el('span', label, 'eyebrow'), el('h3', val));
    return card;
  }

  function infoBlock(title, text) {
    const block = el('div', undefined, 'policy-block');
    block.append(el('h3', title), el('p', text || 'No records yet.'));
    return block;
  }

  function formatMap(obj) {
    const entries = Object.entries(obj || {});
    return entries.length ? entries.map(([k, v]) => `${k}: ${v}`).join(' · ') : 'No records yet.';
  }

  async function loadBookings() {
    const list = byId('bookingsList');
    const data = await studioRequest('admin/bookings').catch(() => ({bookings: [], artists: []}));
    const artistSelect = byId('availArtist');
    artistSelect.replaceChildren();
    for (const artist of data.artists || []) {
      const opt = el('option', artist.name);
      opt.value = artist.id;
      artistSelect.append(opt);
    }
    list.replaceChildren();
    if (!data.bookings?.length) {
      list.append(el('p', 'No appointment requests recorded yet.', 'muted'));
      return;
    }
    for (const b of data.bookings) {
      const row = el('div', undefined, 'policy-block');
      row.append(
        el('strong', b.reference + ' · ' + (b.customer?.name || 'Guest')),
        el('p', `${b.status} · ${new Date(b.starts_at).toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})} · Artist: ${b.artist?.name || 'Unassigned'} · Paid: ₹${b.paid_amount || 0}`)
      );
      const select = el('select');
      for (const s of ['Requested', 'Pending confirmation', 'Confirmed', 'Completed', 'Cancelled']) {
        const o = el('option', s);
        o.value = s;
        if (s === b.status) o.selected = true;
        select.append(o);
      }
      const btn = el('button', 'Update status');
      btn.type = 'button';
      btn.onclick = async () => {
        await studioRequest('admin/bookings/' + b.id, {method: 'PATCH', body: JSON.stringify({status: select.value})});
        await loadBookings();
      };
      row.append(select, btn);
      list.append(row);
    }
  }

  async function loadCustomers() {
    const list = byId('customersList');
    const data = await studioRequest('admin/customers').catch(() => ({customers: []}));
    list.replaceChildren();
    if (!data.customers?.length) {
      list.append(el('p', 'No customer records yet.', 'muted'));
      return;
    }
    for (const c of data.customers) {
      const row = el('div', undefined, 'policy-block');
      row.append(
        el('strong', `${c.name} (${c.phone})`),
        el('p', `WhatsApp opt-in: ${c.whatsapp_opt_in ? 'Yes' : 'No'} · Leads: ${c.leads?.length || 0}`),
        el('p', c.notes || 'No studio notes.', 'muted')
      );
      list.append(row);
    }
  }

  async function loadQuotations() {
    const list = byId('quotationsList');
    const [qData, pData] = await Promise.all([
      studioRequest('admin/quotations').catch(() => ({quotations: []})),
      studioRequest('pricing').catch(() => ({pricing: {}}))
    ]);
    byId('pricingJson').value = JSON.stringify(pData.pricing || {}, null, 2);
    list.replaceChildren();
    if (!qData.quotations?.length) {
      list.append(el('p', 'No saved quotations yet.', 'muted'));
      return;
    }
    for (const q of qData.quotations) {
      const row = el('div', undefined, 'policy-block');
      row.append(el('strong', `${q.reference} · ${q.status} · ₹${Number(q.total).toLocaleString('en-IN')}`));
      list.append(row);
    }
  }

  async function loadDesigns() {
    const list = byId('designsList');
    const data = await studioRequest('admin/designs').catch(() => ({designs: []}));
    list.replaceChildren();
    if (!data.designs?.length) {
      list.append(el('p', 'Using built-in licensed catalogue references.', 'muted'));
      return;
    }
    for (const d of data.designs) {
      const row = el('div', undefined, 'policy-block');
      row.append(el('strong', `${d.title} (${d.category})`), el('p', d.description));
      const del = el('button', 'Remove');
      del.type = 'button';
      del.onclick = async () => {
        await studioRequest('admin/designs/' + d.id, {method: 'DELETE'});
        await loadDesigns();
      };
      row.append(del);
      list.append(row);
    }
  }

  async function loadKnowledge() {
    const list = byId('knowledgeList');
    const data = await studioRequest('admin/knowledge').catch(() => ({knowledge: []}));
    list.replaceChildren();
    for (const item of data.knowledge || []) {
      const row = el('div', undefined, 'policy-block');
      row.append(el('strong', item.topic), el('p', item.answer));
      const del = el('button', 'Delete');
      del.type = 'button';
      del.onclick = async () => {
        await studioRequest('admin/knowledge/' + item.id, {method: 'DELETE'});
        await loadKnowledge();
      };
      row.append(del);
      list.append(row);
    }
  }

  byId('adminTabs').onclick = e => {
    const btn = e.target.closest('button[data-tab]');
    if (!btn) return;
    const target = btn.dataset.tab;
    for (const tab of byId('adminTabs').children) {
      tab.setAttribute('aria-selected', String(tab === btn));
    }
    for (const panel of document.querySelectorAll('.admin-panel')) {
      panel.hidden = panel.id !== 'tab-' + target;
    }
  };

  byId('adminLoginForm').onsubmit = async e => {
    e.preventDefault();
    loginError.textContent = '';
    try {
      await studioRequest('admin/login', {
        method: 'POST',
        body: JSON.stringify({email: byId('adminEmail').value, password: byId('adminPassword').value})
      });
      await loadDashboard();
    } catch (err) {
      loginError.textContent = err.message;
    }
  };

  logoutBtn.onclick = async () => {
    await studioRequest('admin/logout', {method: 'POST'}).catch(() => {});
    showState('login');
  };

  byId('pricingForm').onsubmit = async e => {
    e.preventDefault();
    try {
      const rules = JSON.parse(byId('pricingJson').value);
      await studioRequest('admin/pricing', {method: 'PUT', body: JSON.stringify({rules})});
      byId('pricingStatus').textContent = 'Pricing rules updated.';
    } catch (err) {
      byId('pricingStatus').textContent = err.message;
    }
  };

  byId('availabilityForm').onsubmit = async e => {
    e.preventDefault();
    try {
      await studioRequest('admin/availability', {
        method: 'POST',
        body: JSON.stringify({
          artistId: byId('availArtist').value,
          kind: byId('availKind').value,
          day: byId('availDay').value,
          weekday: Number(byId('availWeekday').value),
          opens: byId('availOpens').value,
          closes: byId('availCloses').value
        })
      });
      byId('availStatus').textContent = 'Availability saved.';
    } catch (err) {
      byId('availStatus').textContent = err.message;
    }
  };

  byId('knowledgeForm').onsubmit = async e => {
    e.preventDefault();
    await studioRequest('admin/knowledge', {
      method: 'POST',
      body: JSON.stringify({topic: byId('kbTopic').value, answer: byId('kbAnswer').value})
    });
    byId('kbTopic').value = '';
    byId('kbAnswer').value = '';
    await loadKnowledge();
  };

  byId('saveAiFlags').onclick = async () => {
    await studioRequest('admin/ai-features', {
      method: 'PATCH',
      body: JSON.stringify({consult: byId('toggleConsult').checked, vision: byId('toggleVision').checked})
    });
    byId('aiFlagStatus').textContent = 'AI feature settings saved.';
  };

  byId('designForm').onsubmit = async e => {
    e.preventDefault();
    try {
      let imagePath = '/assets/photography/bridal.webp';
      const file = byId('designImageFile').files?.[0];
      if (file) {
        const buf = await file.arrayBuffer();
        const b64 = btoa(String.fromCharCode(...new Uint8Array(buf)));
        const uploaded = await studioRequest('admin/images', {method: 'POST', body: JSON.stringify({type: file.type, data: b64})});
        imagePath = uploaded.imagePath;
      }
      await studioRequest('admin/designs', {
        method: 'POST',
        body: JSON.stringify({
          slug: byId('designSlug').value,
          title: byId('designTitle').value,
          category: byId('designCategory').value,
          motifs: byId('designMotifs').value.split(',').map(s => s.trim()).filter(Boolean),
          description: byId('designDescription').value,
          imagePath
        })
      });
      byId('designStatus').textContent = 'Design added.';
      await loadDesigns();
    } catch (err) {
      byId('designStatus').textContent = err.message;
    }
  };

  Promise.resolve(window.studioReady).then(cfg => {
    if (!cfg?.admin) {
      showState('offline');
      identityEl.textContent = 'Database authentication not configured';
    } else {
      loadDashboard();
    }
  });
})();
