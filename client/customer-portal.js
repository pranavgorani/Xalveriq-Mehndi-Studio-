'use strict';
(() => {
  /*
   * Customer Portal — Displays local guest mode saved designs, mood boards,
   * quotations, and appointment requests. Clears all local data on request.
   */
  const box = document.getElementById('customerPortalContent');
  const modeBadge = document.getElementById('customerPortalMode');
  const clearBtn = document.getElementById('customerClearData');
  if (!box) return;

  function render() {
    const concepts = JSON.parse(localStorage.getItem('xalveriq_saved_concepts') || '[]');
    const quotes = JSON.parse(localStorage.getItem('xalveriq_saved_quotes') || '[]');
    const bookings = JSON.parse(localStorage.getItem('xalveriq_saved_bookings') || '[]');

    if (modeBadge) {
      modeBadge.textContent = 'Local Guest Mode — stored privately in your browser only.';
    }

    box.replaceChildren();

    const makeSection = (title, items, emptyText, formatter) => {
      const card = document.createElement('div');
      card.className = 'policy-block';
      const h3 = document.createElement('h3');
      h3.textContent = title;
      card.append(h3);
      if (!items.length) {
        const p = document.createElement('p');
        p.className = 'muted';
        p.textContent = emptyText;
        card.append(p);
      } else {
        for (const item of items.slice(0, 5)) {
          const p = document.createElement('p');
          p.textContent = formatter(item);
          card.append(p);
        }
      }
      return card;
    };

    box.append(
      makeSection('My Appointment Requests', bookings, 'No appointment requests recorded in this browser yet.', b => `${b.reference} · ${b.status} · ${b.date || 'Date TBD'}`),
      makeSection('My Saved Quotations', quotes, 'Calculate an estimate to save a quotation here.', q => `${q.reference} · ₹${Number(q.total).toLocaleString('en-IN')} (${q.status || 'Estimate'})`),
      makeSection('Saved AI & Lab Designs', concepts, 'Save a concept from the AI Design Lab to view it here.', c => `${c.style} (${c.coverage}) — ${c.prompt || 'Custom concept'}`)
    );
  }

  if (clearBtn) {
    clearBtn.onclick = () => {
      localStorage.removeItem('xalveriq_saved_concepts');
      localStorage.removeItem('xalveriq_saved_quotes');
      localStorage.removeItem('xalveriq_saved_bookings');
      render();
    };
  }

  document.addEventListener('xalveriq:portal-update', render);
  render();
})();
