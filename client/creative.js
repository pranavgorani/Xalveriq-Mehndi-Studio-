'use strict';
(() => {
  const input = document.getElementById('tryOnPhoto');
  const canvas = document.getElementById('tryOnCanvas');
  const designSelect = document.getElementById('tryOnDesign');
  const scaleInput = document.getElementById('tryOnScale');
  const xInput = document.getElementById('tryOnX');
  const yInput = document.getElementById('tryOnY');
  const rotateInput = document.getElementById('tryOnRotate');
  const opacityInput = document.getElementById('tryOnOpacity');
  const downloadBtn = document.getElementById('tryOnDownload');
  const attachBtn = document.getElementById('tryOnAttach');
  const resetBtn = document.getElementById('tryOnReset');
  const statusEl = document.getElementById('tryOnStatus');
  if (!input || !canvas || !designSelect) return;

  const ctx = canvas.getContext('2d');
  const overlays = {
    bridal: '/client/overlays/bridal.svg',
    arabic: '/client/overlays/arabic.svg',
    minimal: '/client/overlays/minimal.svg'
  };
  const loadedOverlays = new Map();
  let handCanvas = null;

  function loadOverlay(key) {
    const src = overlays[key] || overlays.arabic;
    if (!loadedOverlays.has(src)) {
      const img = new Image();
      img.src = src;
      loadedOverlays.set(src, img.decode().then(() => img).catch(() => null));
    }
    return loadedOverlays.get(src);
  }

  async function draw() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (handCanvas) {
      const ratio = Math.min(w / handCanvas.width, h / handCanvas.height);
      const dw = handCanvas.width * ratio;
      const dh = handCanvas.height * ratio;
      ctx.drawImage(handCanvas, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = '#f3ece2';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#69565a';
      ctx.font = '15px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Upload a photo of your hand to preview overlays on-device', w / 2, h / 2);
    }

    const overlay = await loadOverlay(designSelect.value);
    if (!overlay) return;

    const scale = Number(scaleInput.value) / 100;
    const offsetX = Number(xInput.value);
    const offsetY = Number(yInput.value);
    const angle = (Number(rotateInput.value) * Math.PI) / 180;
    const alpha = Number(opacityInput.value) / 100;

    const ow = overlay.naturalWidth || 240;
    const oh = overlay.naturalHeight || 320;
    const fit = Math.min((w * 0.65) / ow, (h * 0.75) / oh) * scale;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(w / 2 + offsetX, h / 2 + offsetY);
    ctx.rotate(angle);
    ctx.drawImage(overlay, (-ow * fit) / 2, (-oh * fit) / 2, ow * fit, oh * fit);
    ctx.restore();
  }

  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    statusEl.textContent = 'Preparing hand photo on your device…';
    try {
      handCanvas = await window.StudioImages.prepare(file, 960);
      statusEl.textContent = 'Preview ready. Drag sliders to align the motif. Approximate preview only.';
      await draw();
    } catch (err) {
      handCanvas = null;
      statusEl.textContent = err.message || 'Could not read that photo.';
      await draw();
    }
  });

  for (const el of [designSelect, scaleInput, xInput, yInput, rotateInput, opacityInput]) {
    el.addEventListener('input', draw);
    el.addEventListener('change', draw);
  }

  if (resetBtn) {
    resetBtn.onclick = () => {
      scaleInput.value = '100';
      xInput.value = '0';
      yInput.value = '0';
      rotateInput.value = '0';
      opacityInput.value = '82';
      draw();
    };
  }

  if (downloadBtn) {
    downloadBtn.onclick = () => {
      const link = document.createElement('a');
      link.download = 'Xalveriq-tryon-preview.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
  }

  if (attachBtn) {
    attachBtn.onclick = () => {
      const key = designSelect.value;
      const styleMap = {bridal: 'traditional', arabic: 'arabic', minimal: 'minimal'};
      const coverageMap = {bridal: 'bridal', arabic: 'half', minimal: 'minimal'};
      const styleEl = document.getElementById('bookingStyle');
      const covEl = document.getElementById('coverage');
      if (styleEl && covEl) {
        styleEl.value = styleMap[key] || 'arabic';
        covEl.value = coverageMap[key] || 'half';
        styleEl.dispatchEvent(new Event('change', {bubbles: true}));
      }
      location.hash = 'booking';
      document.getElementById('bookingOccasion')?.focus();
    };
  }

  window.openVirtualTryOn = key => {
    if (overlays[key]) designSelect.value = key;
    draw();
    location.hash = 'tryon';
    designSelect.focus();
  };

  draw();
})();
