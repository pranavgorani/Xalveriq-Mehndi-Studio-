/* Licensed photographic references. Credits appear in ASSET_LICENSES.md and in the gallery. */
(function (root) {
  const records = [
    {key:'bridal',title:'Bridal Heirloom',short:'Floral arches, fine bands and personal lettering.',motifs:'Floral arches, intricate bands and personalised lettering',placement:'Palms and wrists',coverage:'Dense bridal detailing',base:'bridal',rate:'traditional',terms:'bridal traditional rajasthani heavy dense intricate mandala paisley symmetrical peacock lattice lacework heirloom lotus lettering initials'},
    {key:'arabic',title:'Arabic Florals',short:'Sweeping paisleys and trailing dots across open palms.',motifs:'Leafy paisleys, flowers and dotted trails',placement:'Palms and fingers',coverage:'Half-hand floral trails',base:'half',rate:'arabic',terms:'arabic airy floral florals flowers flower rose roses blossom vine vines leaves leaf botanical diagonal flowing trailing'},
    {key:'minimal',title:'Modern Minimal',short:'A small hand ornament framed by dots and wrist bands.',motifs:'Fine bands, tiny dots and a central ornament',placement:'Wrist and back of the hand',coverage:'A single small motif',base:'minimal',rate:'minimal',terms:'minimal minimalist modern geometric tiny fine sparse understated small subtle delicate simple single dainty bracelet dots'}
  ].map(record => ({...record,image:'/assets/photography/'+record.key+'.webp'}));
  if (typeof module === 'object' && module.exports) module.exports = records;
  else root.StudioCatalogue = records;
})(globalThis);
