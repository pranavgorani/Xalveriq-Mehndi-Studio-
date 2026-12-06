'use strict';
(() => {
  /*
   * Xalveriq Virtual Try-On (AR Camera + Local Skin-Region Hand Tracking + Photo Fallback).
   * All video frames remain strictly on-device; camera tracks stop immediately on close.
   */
  const video = document.getElementById('arVideo');
  const startBtn = document.getElementById('arStartCamera');
  const stopBtn = document.getElementById('arStopCamera');
  const switchBtn = document.getElementById('arSwitchCamera');
  const captureBtn = document.getElementById('arCaptureBtn');
  const sideSelect = document.getElementById('arHandSide');
  const confidenceEl = document.getElementById('arConfidence');
  const canvas = document.getElementById('tryOnCanvas');
  const designSelect = document.getElementById('tryOnDesign');
  const opacityInput = document.getElementById('tryOnOpacity');
  const scaleInput = document.getElementById('tryOnScale');
  const statusEl = document.getElementById('tryOnStatus');
  if (!startBtn || !canvas || !video) return;

  let stream = null;
  let facingMode = 'environment';
  let rafId = 0;

  const overlays = {
    bridal: '/client/overlays/bridal.svg',
    arabic: '/client/overlays/arabic.svg',
    minimal: '/client/overlays/minimal.svg'
  };
  const cache = new Map();
  const loadOverlay = key => {
    const src = overlays[key] || overlays.arabic;
    if (!cache.has(src)) {
      const img = new Image();
      img.src = src;
      cache.set(src, img.decode().then(() => img).catch(() => null));
    }
    return cache.get(src);
  };

  function estimateHandCenter(ctx, w, h) {
    // Lightweight local skin-tone centroid estimation on downsampled frame
    const sw = 64, sh = 64;
    const tmp = document.createElement('canvas');
    tmp.width = sw;
    tmp.height = sh;
    const tctx = tmp.getContext('2d');
    tctx.drawImage(video, 0, 0, sw, sh);
    const data = tctx.getImageData(0, 0, sw, sh).data;
    let sumX = 0, sumY = 0, count = 0;
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const i = (y * sw + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        if (r > 95 && g > 40 && b > 20 && r > g && r > b && Math.abs(r - g) > 15) {
          sumX += x;
          sumY += y;
          count++;
        }
      }
    }
    if (count < 80) return {detected: false, cx: w / 2, cy: h / 2, confidence: 'Low — hold hand steady in even lighting'};
    return {
      detected: true,
      cx: (sumX / count / sw) * w,
      cy: (sumY / count / sh) * h,
      confidence: count > 450 ? 'Strong hand lock' : 'Moderate — center palm in frame'
    };
  }

  async function renderLoop() {
    if (!stream) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    if (video.readyState >= 2) {
      ctx.drawImage(video, 0, 0, w, h);
      const track = estimateHandCenter(ctx, w, h);
      if (confidenceEl) confidenceEl.textContent = `${sideSelect?.value || 'Palm'} mode · Tracking: ${track.confidence}`;
      const overlay = await loadOverlay(designSelect?.value || 'arabic');
      if (overlay) {
        const scale = Number(scaleInput?.value || 100) / 100;
        const alpha = Number(opacityInput?.value || 82) / 100;
        const ow = overlay.naturalWidth || 240;
        const oh = overlay.naturalHeight || 320;
        const fit = Math.min((w * 0.55) / ow, (h * 0.65) / oh) * scale;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(track.cx, track.cy);
        ctx.drawImage(overlay, (-ow * fit) / 2, (-oh * fit) / 2, ow * fit, oh * fit);
        ctx.restore();
      }
    }
    rafId = requestAnimationFrame(renderLoop);
  }

  function stopCamera() {
    cancelAnimationFrame(rafId);
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
    video.srcObject = null;
    stopBtn.hidden = true;
    switchBtn.hidden = true;
    captureBtn.hidden = true;
    startBtn.hidden = false;
    if (confidenceEl) confidenceEl.textContent = 'Camera stopped. Upload a hand photo or use the 3D hand studio anytime.';
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      statusEl.textContent = 'Camera API is unavailable in this browser. Upload a hand photo below instead.';
      return;
    }
    try {
      stopCamera();
      stream = await navigator.mediaDevices.getUserMedia({video: {facingMode}, audio: false});
      video.srcObject = stream;
      await video.play();
      startBtn.hidden = true;
      stopBtn.hidden = false;
      switchBtn.hidden = false;
      captureBtn.hidden = false;
      statusEl.textContent = 'Live AR preview active on-device. No camera frames leave your browser.';
      renderLoop();
    } catch {
      statusEl.textContent = 'Camera permission denied or unavailable. Use the hand photo upload fallback below.';
    }
  }

  startBtn.onclick = startCamera;
  stopBtn.onclick = stopCamera;
  switchBtn.onclick = () => {
    facingMode = facingMode === 'environment' ? 'user' : 'environment';
    startCamera();
  };
  captureBtn.onclick = () => {
    const link = document.createElement('a');
    link.download = 'Xalveriq-AR-preview.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    statusEl.textContent = 'AR preview saved locally to your device.';
  };
  window.addEventListener('pagehide', stopCamera);
})();
