'use strict';
(() => {
  /*
   * Deterministic AI Wedding Mehndi Planner — Schedule, artist allocation & printable plan.
   */
  const form = document.getElementById('weddingPlannerForm');
  const output = document.getElementById('weddingPlanOutput');
  const printBtn = document.getElementById('weddingPlanPrint');
  if (!form || !output) return;

  let lastPlanText = '';

  form.onsubmit = e => {
    e.preventDefault();
    const date = document.getElementById('wpDate').value;
    const guests = Math.max(1, Math.min(200, Number(document.getElementById('wpGuests').value || 1)));
    const bridal = document.getElementById('wpBridal').value;
    const guestCov = document.getElementById('wpGuestCoverage').value;
    const artists = Math.max(1, Math.min(12, Number(document.getElementById('wpArtists').value || 1)));
    const startTime = document.getElementById('wpStartTime').value || '10:00';
    const venue = document.getElementById('wpVenue').value.trim() || 'Mumbai venue';

    const bridalMins = bridal === 'bridal' ? 240 : bridal === 'full' ? 120 : 0;
    const perGuestMins = guestCov === 'full' ? 45 : guestCov === 'half' ? 25 : 15;
    const totalGuestMins = guests * perGuestMins;
    const parallelArtists = Math.max(1, artists - (bridalMins ? 1 : 0));
    const guestBatchMins = Math.ceil(totalGuestMins / parallelArtists);
    const totalHours = (Math.max(bridalMins, guestBatchMins) / 60).toFixed(1);
    const recommendedArtists = Math.max(artists, (bridalMins ? 1 : 0) + Math.ceil(totalGuestMins / 240));

    const calc = window.StudioPricing ? window.StudioPricing.calculate({
      items: [
        ...(bridalMins ? [{coverage: bridal, occasion: 'wedding', style: 'traditional', people: 1}] : []),
        ...(guests ? [{coverage: guestCov, occasion: 'wedding', style: 'arabic', people: Math.min(50, guests)}] : [])
      ],
      travel: 'local'
    }) : null;

    const lines = [
      `XALVERIQ WEDDING MEHNDI PLAN (PROPOSED SCHEDULE — SUBJECT TO STUDIO APPROVAL)`,
      `Date: ${date || 'TBD'} · Start: ${startTime} IST · Venue: ${venue}`,
      `Artists planned: ${artists} (Recommended for 4h window: ${recommendedArtists})`,
      bridalMins ? `Bridal sitting: 1 dedicated lead artist · ~${bridalMins} minutes` : 'Bridal sitting: Not included',
      `Guest mehndi: ${guests} guests × ${perGuestMins} min avg across ${parallelArtists} artist(s) · ~${guestBatchMins} minutes`,
      `Estimated total event window: ~${totalHours} hours`,
      calc ? `Estimated Mumbai service budget (up to 50 guests shown, excl. travel): ₹${calc.total.toLocaleString('en-IN')}` : '',
      `Preparation checklist: Confirm well-lit seating, fans for drying, staggered guest arrival slots, and clean dry hands without lotion.`
    ].filter(Boolean);

    lastPlanText = lines.join('\n');
    output.replaceChildren();
    const pre = document.createElement('p');
    pre.className = 'brief';
    pre.textContent = lastPlanText;
    output.append(pre);
    if (printBtn) printBtn.hidden = false;
  };

  if (printBtn) {
    printBtn.onclick = () => {
      if (!lastPlanText) return;
      const blob = new Blob([lastPlanText], {type: 'text/plain;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Xalveriq-wedding-plan.txt';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
  }
})();
