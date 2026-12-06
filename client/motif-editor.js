'use strict';
(() => {
  /*
   * Personalized Motif Creator — Interactive accessible SVG editor with undo/redo,
   * mirror symmetry, sanitized SVG export, and PNG export.
   */
  const svg = document.getElementById('motifCanvas');
  const typeSelect = document.getElementById('motifType');
  const textInput = document.getElementById('motifCustomText');
  const addBtn = document.getElementById('motifAddBtn');
  const undoBtn = document.getElementById('motifUndoBtn');
  const redoBtn = document.getElementById('motifRedoBtn');
  const dupBtn = document.getElementById('motifDupBtn');
  const delBtn = document.getElementById('motifDelBtn');
  const symCheck = document.getElementById('motifSymmetry');
  const rotInput = document.getElementById('motifRotate');
  const scaleInput = document.getElementById('motifScale');
  const exportSvgBtn = document.getElementById('motifExportSvg');
  const exportPngBtn = document.getElementById('motifExportPng');
  const statusEl = document.getElementById('motifStatus');
  if (!svg || !addBtn) return;

  const ns = 'http://www.w3.org/2000/svg';
  let elements = [];
  let selectedId = null;
  let history = [];
  let future = [];
  let seq = 1;

  const paths = {
    lotus: 'M0,-26 C12,-14 14,8 0,20 C-14,8 -12,-14 0,-26 Z M-18,4 C-8,-6 -2,8 0,20 M18,4 C8,-6 2,8 0,20',
    peacock: 'M-10,20 C-16,4 -8,-18 6,-22 C14,-24 18,-14 10,-6 C4,0 16,12 6,22 Z M4,-14 A2,2 0 1,0 4.1,-14',
    mandala: 'M0,-24 A24,24 0 1,0 0,24 A24,24 0 1,0 0,-24 M0,-12 A12,12 0 1,0 0,12 A12,12 0 1,0 0,-12 M-24,0 L24,0 M0,-24 L0,24',
    elephant: 'M-18,16 L-18,-6 C-18,-18 10,-18 14,-6 L18,10 L12,10 L10,-2 L4,16 L-2,16 L-4,4 L-10,16 Z',
    vine: 'M-24,20 Q-6,0 24,-20 M-8,4 C-14,-4 -4,-12 0,-2 M8,-6 C14,-14 18,-4 10,2',
    border: 'M-30,-8 L30,-8 M-30,8 L30,8 M-20,-8 L-10,8 L0,-8 L10,8 L20,-8'
  };

  function snapshot() {
    history.push(JSON.stringify(elements));
    if (history.length > 30) history.shift();
    future = [];
  }

  function render() {
    svg.replaceChildren();
    const bg = document.createElementNS(ns, 'rect');
    bg.setAttribute('width', '400');
    bg.setAttribute('height', '400');
    bg.setAttribute('fill', '#FAF7F0');
    svg.append(bg);

    const drawItem = (item, mirrorX = false) => {
      const g = document.createElementNS(ns, 'g');
      const x = mirrorX ? 400 - item.x : item.x;
      const r = mirrorX ? -item.rot : item.rot;
      g.setAttribute('transform', `translate(${x} ${item.y}) rotate(${r}) scale(${item.scale})`);
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', `${item.type} motif`);
      g.style.cursor = 'grab';

      if (item.type === 'text') {
        const t = document.createElementNS(ns, 'text');
        t.setAttribute('text-anchor', 'middle');
        t.setAttribute('dominant-baseline', 'middle');
        t.setAttribute('fill', '#412530');
        t.setAttribute('font-family', 'Georgia, serif');
        t.setAttribute('font-size', '24');
        t.textContent = item.text;
        g.append(t);
      } else {
        const p = document.createElementNS(ns, 'path');
        p.setAttribute('d', paths[item.type] || paths.lotus);
        p.setAttribute('fill', 'none');
        p.setAttribute('stroke', item.id === selectedId ? '#B89555' : '#613D29');
        p.setAttribute('stroke-width', item.id === selectedId ? '2.6' : '2');
        p.setAttribute('stroke-linecap', 'round');
        g.append(p);
      }

      if (!mirrorX) {
        g.addEventListener('pointerdown', e => {
          selectedId = item.id;
          syncControls();
          render();
          const startX = e.clientX, startY = e.clientY;
          const origX = item.x, origY = item.y;
          const move = ev => {
            item.x = Math.max(20, Math.min(380, Math.round(origX + (ev.clientX - startX))));
            item.y = Math.max(20, Math.min(380, Math.round(origY + (ev.clientY - startY))));
            render();
          };
          const up = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
          };
          window.addEventListener('pointermove', move);
          window.addEventListener('pointerup', up);
        });
        g.addEventListener('keydown', e => {
          selectedId = item.id;
          const step = e.shiftKey ? 15 : 5;
          if (e.key === 'ArrowLeft') { item.x = Math.max(20, item.x - step); e.preventDefault(); }
          if (e.key === 'ArrowRight') { item.x = Math.min(380, item.x + step); e.preventDefault(); }
          if (e.key === 'ArrowUp') { item.y = Math.max(20, item.y - step); e.preventDefault(); }
          if (e.key === 'ArrowDown') { item.y = Math.min(380, item.y + step); e.preventDefault(); }
          render();
        });
      }
      svg.append(g);
    };

    for (const item of elements) {
      drawItem(item, false);
      if (symCheck?.checked) drawItem(item, true);
    }
  }

  function syncControls() {
    const sel = elements.find(e => e.id === selectedId);
    if (!sel) return;
    if (rotInput) rotInput.value = String(sel.rot);
    if (scaleInput) scaleInput.value = String(Math.round(sel.scale * 100));
  }

  addBtn.onclick = () => {
    snapshot();
    const type = typeSelect.value;
    const text = (textInput?.value || '').replace(/[<>]/g, '').trim().slice(0, 20) || 'A & V';
    const item = {id: seq++, type, text, x: 140 + ((seq * 23) % 120), y: 140 + ((seq * 19) % 120), rot: 0, scale: 1};
    elements.push(item);
    selectedId = item.id;
    syncControls();
    render();
    if (statusEl) statusEl.textContent = `Added ${type} motif. Drag or use arrow keys to position.`;
  };

  if (rotInput) rotInput.oninput = () => {
    const sel = elements.find(e => e.id === selectedId);
    if (sel) { sel.rot = Number(rotInput.value); render(); }
  };
  if (scaleInput) scaleInput.oninput = () => {
    const sel = elements.find(e => e.id === selectedId);
    if (sel) { sel.scale = Number(scaleInput.value) / 100; render(); }
  };
  if (symCheck) symCheck.onchange = render;

  if (undoBtn) undoBtn.onclick = () => {
    if (!history.length) return;
    future.push(JSON.stringify(elements));
    elements = JSON.parse(history.pop());
    render();
  };
  if (redoBtn) redoBtn.onclick = () => {
    if (!future.length) return;
    history.push(JSON.stringify(elements));
    elements = JSON.parse(future.pop());
    render();
  };
  if (dupBtn) dupBtn.onclick = () => {
    const sel = elements.find(e => e.id === selectedId);
    if (!sel) return;
    snapshot();
    const copy = {...sel, id: seq++, x: Math.min(370, sel.x + 24), y: Math.min(370, sel.y + 24)};
    elements.push(copy);
    selectedId = copy.id;
    render();
  };
  if (delBtn) delBtn.onclick = () => {
    if (!selectedId) return;
    snapshot();
    elements = elements.filter(e => e.id !== selectedId);
    selectedId = elements[0]?.id || null;
    render();
  };

  function sanitizedSvgString() {
    const raw = new XMLSerializer().serializeToString(svg);
    return raw.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '').replace(/\son\w+="[^"]*"/gi, '');
  }

  if (exportSvgBtn) exportSvgBtn.onclick = () => {
    const blob = new Blob([sanitizedSvgString()], {type: 'image/svg+xml;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Xalveriq-custom-motif.svg';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (exportPngBtn) exportPngBtn.onclick = async () => {
    const url = URL.createObjectURL(new Blob([sanitizedSvgString()], {type: 'image/svg+xml;charset=utf-8'}));
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 800; c.height = 800;
    c.getContext('2d').drawImage(img, 0, 0, 800, 800);
    URL.revokeObjectURL(url);
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = 'Xalveriq-custom-motif.png';
    a.click();
  };

  // Seed initial lotus motif
  elements.push({id: seq++, type: 'lotus', text: '', x: 200, y: 180, rot: 0, scale: 1.2});
  selectedId = 1;
  render();
})();
