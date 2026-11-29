/* Used by the customer calculator, quotation API and owner dashboard. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StudioPricing = api;
})(globalThis, function () {
  const defaults = {
    bases: {minimal: 800, half: 1500, full: 2500, bridal: 8000},
    occasions: {wedding: 1.6, engagement: 1.25, festival: 1.1, party: 1.05, everyday: 1},
    styles: {traditional: 1, arabic: 1.1, 'indo-arabic': 1.15, minimal: 0.9, portrait: 1.35},
    travel: {local: 0, near: 1500, regional: 3500, destination: 6000},
    minutes: null, validDays: null
  };
  function invalid(message) {
    throw Object.assign(new Error(message), {status: 400});
  }
  function validateRules(rules) {
    for (const group of ['bases','occasions','styles','travel']) {
      const fixed = group === 'bases' || group === 'travel';
      for (const key of Object.keys(defaults[group])) {
        const n = rules?.[group]?.[key];
        if (!Number.isFinite(n) || n < (group === 'travel' ? 0 : 0.01) || n > (fixed ? 1000000 : 10) || (fixed && !Number.isInteger(n))) invalid('Invalid pricing value for ' + key + '.');
      }
    }
    if (rules.validDays != null && (!Number.isInteger(rules.validDays) || rules.validDays < 1 || rules.validDays > 365)) invalid('Validity must be 1–365 days.');
    if (rules.minutes != null) for (const key of Object.keys(defaults.bases)) {
      if (!Number.isInteger(rules.minutes[key]) || rules.minutes[key] < 1 || rules.minutes[key] > 1440) invalid('Set a duration for each coverage.');
    }
    return rules;
  }
  function calculate(input, rules = defaults) {
    validateRules(rules);
    if (!input || !Array.isArray(input.items) || input.items.length < 1 || input.items.length > 50 || !Object.hasOwn(defaults.travel,input.travel)) invalid('Choose a travel band and at least one quotation item.');
    let peopleCount = 0;
    const items = input.items.map(item => {
      if (!item || !Object.hasOwn(defaults.bases,item.coverage) || !Object.hasOwn(defaults.occasions,item.occasion) || !Object.hasOwn(defaults.styles,item.style)) invalid('Choose a listed coverage, occasion and style.');
      const {coverage, occasion, style, people} = item;
      if (!Number.isInteger(people) || people < 1 || people > 50) invalid('Each group must have 1–50 people.');
      peopleCount += people;
      const base = rules.bases[coverage], occasionMultiplier = rules.occasions[occasion], styleMultiplier = rules.styles[style];
      return {coverage,occasion,style,people,base,occasionMultiplier,styleMultiplier,
        amount: Math.round(base * occasionMultiplier * styleMultiplier * people + 1e-8),
        minutes: rules.minutes ? rules.minutes[coverage] * people : null};
    });
    if (peopleCount > 50) invalid('A visit can include up to 50 people.');
    const subtotal = items.reduce((sum,item) => sum + item.amount,0);
    const travelFee = rules.travel[input.travel];
    return {items,subtotal,travelFee,total:subtotal + travelFee,minutes:rules.minutes ? items.reduce((sum,item) => sum + item.minutes,0) : null,validDays:rules.validDays ?? null};
  }
  return {calculate,defaults,validateRules};
});
