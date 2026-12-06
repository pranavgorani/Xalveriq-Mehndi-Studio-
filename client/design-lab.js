'use strict';
(() => {
  /*
   * Xalveriq AI Design Lab — Imagine it. Personalize it. Experience it.
   * Calls /api/ai/generate-design when configured; otherwise runs a deterministic
   * procedural SVG henna concept generator and labels it clearly as procedural.
   */
  const form = document.getElementById('designLabForm');
  const preview = document.getElementById('labPreview');
  const info = document.getElementById('labInfo');
  const saveBtn = document.getElementById('labSaveBtn');
  const apply3dBtn = document.getElementById('labApply3dBtn');
  const downloadBtn = document.getElementById('labDownloadBtn');
  const bookBtn = document.getElementById('labBookBtn');
  const compareGrid = document.getElementById('labSavedGrid');
  if (!form || !preview || !info) return;

  let currentConcept = null;

  function buildProceduralSvg(opts) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 400 400');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `${opts.style} ${opts.coverage} mehndi concept`);

    const bg = document.createElementNS(ns, 'rect');
    bg.setAttribute('width', '400');
    bg.setAttribute('height', '400');
    bg.setAttribute('fill', '#FAF7F0');
    svg.append(bg);

    const g = document.createElementNS(ns, 'g');
    g.setAttribute('stroke', '#613D29');
    g.setAttribute('fill', 'none');
    g.setAttribute('stroke-linecap', 'round');

    const rings = opts.complexity === 'intricate' ? 5 : opts.complexity === 'moderate' ? 3 : 2;
    const petals = opts.density === 'dense' ? 16 : opts.density === 'balanced' ? 12 : 8;
    const cx = 200, cy = 190;

    for (let r = 1; r <= rings; r++) {
      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', String(cx));
      c.setAttribute('cy', String(cy));
      c.setAttribute('r', String(r * 24));
      c.setAttribute('stroke-width', r === 1 ? '2.4' : '1.5');
      g.append(c);
    }

    for (let i = 0; i < petals; i++) {
      const angle = (i / petals) * Math.PI * 2;
      const x2 = cx + Math.cos(angle) * (rings * 26 + 22);
      const y2 = cy + Math.sin(angle) * (rings * 26 + 22);
      const p = document.createElementNS(ns, 'path');
      const mx = cx + Math.cos(angle + 0.18) * (rings * 20);
      const my = cy + Math.sin(angle + 0.18) * (rings * 20);
      p.setAttribute('d', `M ${cx} ${cy} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      p.setAttribute('stroke-width', '1.8');
      g.append(p);

      const dot = document.createElementNS(ns, 'circle');
      dot.setAttribute('cx', x2.toFixed(1));
      dot.setAttribute('cy', y2.toFixed(1));
      dot.setAttribute('r', '2.8');
      dot.setAttribute('fill', '#613D29');
      g.append(dot);
    }

    if (opts.symmetry === 'mirror') {
      const border = document.createElementNS(ns, 'rect');
      border.setAttribute('x', '28');
      border.setAttribute('y', '28');
      border.setAttribute('width', '344');
      border.setAttribute('height', '344');
      border.setAttribute('rx', '12');
      border.setAttribute('stroke-dasharray', '6 4');
      border.setAttribute('stroke-width', '1.4');
      g.append(border);
    }

    if (opts.initials) {
      const txt = document.createElementNS(ns, 'text');
      txt.setAttribute('x', String(cx));
      txt.setAttribute('y', String(cy + 6));
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('fill', '#412530');
      txt.setAttribute('stroke', 'none');
      txt.setAttribute('font-family', 'Georgia, serif');
      txt.setAttribute('font-size', '22');
      txt.textContent = opts.initials;
      g.append(txt);
    }

    svg.append(g);
    return svg;
  }

  function renderSaved() {
    if (!compareGrid) return;
    const saved = JSON.parse(localStorage.getItem('xalveriq_saved_concepts') || '[]');
    compareGrid.replaceChildren();
    if (!saved.length) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = 'No saved Design Lab concepts yet.';
      compareGrid.append(p);
      return;
    }
    for (const item of saved.slice(0, 6)) {
      const card = document.createElement('div');
      card.className = 'service-item';
      const title = document.createElement('strong');
      title.textContent = `${item.style} · ${item.coverage}`;
      const desc = document.createElement('p');
      desc.className = 'muted';
      desc.textContent = item.prompt || item.motifs;
      card.append(title, desc);
      compareGrid.append(card);
    }
  }

  form.onsubmit = async e => {
    e.preventDefault();
    const opts = {
      prompt: document.getElementById('labPrompt').value.trim(),
      occasion: document.getElementById('labOccasion').value,
      style: document.getElementById('labStyle').value,
      coverage: document.getElementById('labCoverage').value,
      complexity: document.getElementById('labComplexity').value,
      symmetry: document.getElementById('labSymmetry').value,
      density: document.getElementById('labDensity').value,
      initials: document.getElementById('labInitials').value.trim().slice(0, 6),
      budget: Number(document.getElementById('labBudget').value || 0)
    };

    let sourceLabel = 'Procedural SVG concept (AI image generator offline)';
    let notes = 'Complex bespoke concepts require artist approval and may be adapted for natural hand placement.';

    try {
      const cfg = await Promise.resolve(window.studioReady);
      if (cfg?.consult) {
        const res = await studioRequest('ai/generate-design', {
          method: 'POST',
          body: JSON.stringify({consent: true, ...opts})
        });
        if (res?.concept) {
          sourceLabel = res.source || 'AI-assisted concept specification';
          notes = res.concept.artistNote || notes;
        }
      }
    } catch {
      // Clean procedural fallback
    }

    const svg = buildProceduralSvg(opts);
    preview.replaceChildren(svg);
    currentConcept = {...opts, sourceLabel, svgMarkup: new XMLSerializer().serializeToString(svg)};

    info.replaceChildren();
    const badge = document.createElement('span');
    badge.className = 'eyebrow';
    badge.textContent = sourceLabel;
    const summary = document.createElement('p');
    summary.textContent = `Style: ${opts.style} · Coverage: ${opts.coverage} · Complexity: ${opts.complexity} · Symmetry: ${opts.symmetry}${opts.initials ? ' · Initials: ' + opts.initials : ''}`;
    const noteEl = document.createElement('p');
    noteEl.className = 'muted';
    noteEl.textContent = notes;
    info.append(badge, summary, noteEl);
  };

  if (saveBtn) {
    saveBtn.onclick = () => {
      if (!currentConcept) return;
      const saved = JSON.parse(localStorage.getItem('xalveriq_saved_concepts') || '[]');
      saved.unshift({...currentConcept, savedAt: new Date().toISOString()});
      localStorage.setItem('xalveriq_saved_concepts', JSON.stringify(saved.slice(0, 12)));
      renderSaved();
      document.dispatchEvent(new CustomEvent('xalveriq:portal-update'));
    };
  }

  if (apply3dBtn) {
    apply3dBtn.onclick = () => {
      if (!currentConcept || !window.Studio3DEngine) return;
      const map = {traditional: 'bridal', arabic: 'arabic', 'indo-arabic': 'indo-arabic', minimal: 'minimal', portrait: 'bridal'};
      window.Studio3DEngine.update({
        design: map[currentConcept.style] || 'bridal',
        initials: currentConcept.initials || ''
      });
      location.hash = 'studio3d';
    };
  }

  if (downloadBtn) {
    downloadBtn.onclick = () => {
      if (!currentConcept) return;
      const blob = new Blob([currentConcept.svgMarkup], {type: 'image/svg+xml;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Xalveriq-design-lab-concept.svg';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
  }

  if (bookBtn) {
    bookBtn.onclick = () => {
      if (!currentConcept) return;
      const occ = document.getElementById('bookingOccasion');
      const cov = document.getElementById('coverage');
      const sty = document.getElementById('bookingStyle');
      if (occ) occ.value = currentConcept.occasion;
      if (cov) cov.value = currentConcept.coverage;
      if (sty) sty.value = currentConcept.style;
      sty?.dispatchEvent(new Event('change', {bubbles: true}));
      location.hash = 'booking';
      occ?.focus();
    };
  }

  renderSaved();
})();
