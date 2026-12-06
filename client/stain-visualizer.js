'use strict';
(() => {
  /*
   * Henna Stain Visualizer — Approximate oxidation timeline across skin tones.
   */
  const slider = document.getElementById('stainStageSlider');
  const skinSelect = document.getElementById('stainSkinSelect');
  const swatch = document.getElementById('stainSwatch');
  const labelEl = document.getElementById('stainStageLabel');
  const noteEl = document.getElementById('stainStageNote');
  if (!slider || !swatch || !window.StudioConfig) return;

  const stages = window.StudioConfig.stainStages;
  const skins = window.StudioConfig.skinTones;

  function render() {
    const stage = stages[Number(slider.value)] || stages[3];
    const skin = skins.find(s => s.id === skinSelect?.value) || skins[1];
    swatch.style.backgroundColor = skin.hex;
    const motif = swatch.querySelector('svg');
    if (motif) motif.style.color = stage.hex;
    if (labelEl) labelEl.textContent = `${stage.label} (${stage.hours})`;
    if (noteEl) noteEl.textContent = stage.note + ' Actual stain depth depends on paste formulation, body heat, and aftercare.';
  }

  slider.addEventListener('input', render);
  if (skinSelect) skinSelect.addEventListener('change', render);
  render();
})();
