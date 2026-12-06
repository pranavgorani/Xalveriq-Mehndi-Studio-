/* White-label & configuration-driven studio settings for Xalveriq Mehndi Studio. */
(function (root, factory) {
  const cfg = factory();
  if (typeof module === 'object' && module.exports) module.exports = cfg;
  else root.StudioConfig = cfg;
})(globalThis, function () {
  return {
    brand: {
      name: 'Xalveriq Mehndi Studio',
      parentBrand: 'Xalveriq',
      tagline: 'Tradition Reimagined. Art Powered by Intelligence.',
      city: 'Mumbai, India',
      footerAttribution: 'Powered by Xalveriq · Intelligent Business Automation'
    },
    theme: {
      ivory: '#FAF7F0',
      sand: '#EDE3D4',
      gold: '#B89555',
      sage: '#87977E',
      henna: '#613D29',
      charcoal: '#252923',
      porcelain: '#FFFFFF',
      plum: '#412530'
    },
    features: {
      immersive3D: true,
      arTryOn: true,
      aiDesignLab: true,
      motifCreator: true,
      stainVisualizer: true,
      weddingPlanner: true,
      customerPortal: true
    },
    skinTones: [
      {id: 'fair', label: 'Porcelain Ivory', hex: '#f2cfb6'},
      {id: 'wheatish', label: 'Warm Wheatish', hex: '#dca982'},
      {id: 'olive', label: 'Golden Olive', hex: '#c88c62'},
      {id: 'medium', label: 'Rich Caramel', hex: '#a66d46'},
      {id: 'deep', label: 'Deep Umber', hex: '#7a492c'}
    ],
    stainStages: [
      {id: 'fresh', label: 'Freshly applied paste', hours: '0h', hex: '#2f2419', note: 'Dark paste sits on the skin while essential oils release.'},
      {id: 'removed', label: 'After paste removal', hours: '6h', hex: '#d97236', note: 'Initial bright tangerine-orange stain right after gentle scraping.'},
      {id: 'day1', label: 'After 24 hours', hours: '24h', hex: '#9e431f', note: 'Oxidation deepens the stain into warm terracotta-red.'},
      {id: 'day2', label: 'After 48 hours', hours: '48h', hex: '#5b2416', note: 'Peak rich mahogany-brown maturity (varies with skin & aftercare).'}
    ]
  };
});
