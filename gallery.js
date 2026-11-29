'use strict';
(() => {
  const grid = document.getElementById('portfolioGrid');
  const filterBar = document.getElementById('portfolioFilters');
  const searchInput = document.getElementById('portfolioSearch');
  if (!grid || !filterBar) return;

  let items = [];
  let activeCategory = 'All';
  let query = '';

  function render() {
    const filtered = items.filter(item => {
      const catOk = activeCategory === 'All' || item.category === activeCategory;
      const hay = [item.title, item.category, item.placement, item.coverage, ...(item.motifs || [])].join(' ').toLowerCase();
      const qOk = !query || hay.includes(query);
      return catOk && qOk;
    });

    grid.replaceChildren();
    if (!filtered.length) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'No inspiration references match that filter. Try another category or keyword.';
      grid.append(empty);
      return;
    }

    for (const item of filtered) {
      const card = document.createElement('article');
      card.className = 'portfolio-card';

      const img = document.createElement('img');
      img.loading = 'lazy';
      img.width = 480;
      img.height = 360;
      img.src = item.image;
      img.alt = item.title + ' — ' + item.coverage + ' (' + item.attribution + ')';

      const meta = document.createElement('div');
      meta.className = 'portfolio-meta';

      const cat = document.createElement('span');
      cat.className = 'eyebrow';
      cat.textContent = item.category;

      const title = document.createElement('h3');
      title.textContent = item.title;

      const details = document.createElement('p');
      details.className = 'muted';
      details.textContent = item.coverage + ' · ' + item.placement;

      const note = document.createElement('small');
      note.className = 'muted';
      note.textContent = item.attribution;

      const actions = document.createElement('div');
      actions.className = 'portfolio-actions';

      const planBtn = document.createElement('button');
      planBtn.type = 'button';
      planBtn.textContent = 'Plan with this';
      planBtn.onclick = () => {
        if (typeof window.selectStudioDesign === 'function') {
          window.selectStudioDesign(item);
        }
      };

      const tryBtn = document.createElement('button');
      tryBtn.type = 'button';
      tryBtn.className = 'secondary-btn';
      tryBtn.textContent = 'Try on hand';
      tryBtn.onclick = () => {
        if (typeof window.openVirtualTryOn === 'function') {
          window.openVirtualTryOn(item.base === 'bridal' ? 'bridal' : item.base === 'minimal' ? 'minimal' : 'arabic');
        }
      };

      actions.append(planBtn, tryBtn);
      meta.append(cat, title, details, note, actions);
      card.append(img, meta);
      grid.append(card);
    }
  }

  function buildFilters() {
    const cats = ['All', ...new Set(items.map(i => i.category))];
    filterBar.replaceChildren();
    for (const cat of cats) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = cat;
      btn.setAttribute('aria-pressed', String(cat === activeCategory));
      btn.onclick = () => {
        activeCategory = cat;
        for (const child of filterBar.children) {
          child.setAttribute('aria-pressed', String(child === btn));
        }
        render();
      };
      filterBar.append(btn);
    }
  }

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      query = searchInput.value.trim().toLowerCase();
      render();
    });
  }

  fetch('/assets/references.json')
    .then(r => (r.ok ? r.json() : []))
    .then(data => {
      items = Array.isArray(data) ? data : [];
      buildFilters();
      render();
    })
    .catch(() => {
      items = [];
      render();
    });
})();
