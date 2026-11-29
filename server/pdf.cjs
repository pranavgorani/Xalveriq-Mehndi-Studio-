// Build a small, searchable PDF using the standard PDF Helvetica font.
function quotationPdf(quote) {
  const {reference, items, subtotal, travelFee, total, validDays, minutes} = quote;
  const rupees = n => 'INR ' + n.toLocaleString('en-IN');
  const lines = ['XALVERIQ MEHNDI STUDIO', 'Quotation estimate', reference, '',
    ...items.map(i => [i.people + ' x ' + i.coverage, i.occasion, i.style, rupees(i.amount)].join('  |  ')),
    '', 'Services: ' + rupees(subtotal), 'Travel (once per visit): ' + rupees(travelFee), 'Estimated total: ' + rupees(total),
    minutes ? 'Estimated artist time: ' + minutes + ' minutes' : 'Artist time to be confirmed.',
    validDays ? 'Validity: ' + validDays + ' days from issue.' : '', 'Issued: ' + new Date().toISOString().slice(0,10),
    'The studio confirms the final price and appointment separately.'];
  const pages = [];
  for (let i = 0; i < lines.length; i += 42) pages.push(lines.slice(i,i+42));
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids ['+pages.map((_,i)=>(4+i*2)+' 0 R').join(' ')+'] /Count '+pages.length+' >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  for (const [i, page] of pages.entries()) {
    const safe = s => String(s).replace(/[^\x20-\x7E]/g,' ').replace(/[()\\]/g,'\\$&');
    const stream = 'BT /F1 12 Tf 50 785 Td 16 TL '+page.map(s=>'('+safe(s)+') Tj T*').join('\n')+' ET';
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents '+(5+i*2)+' 0 R >>',
      '<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream');
  }
  let output='%PDF-1.4\n'; const offsets=[0];
  objects.forEach((s,i)=>{ offsets.push(output.length); output+=(i+1)+' 0 obj\n'+s+'\nendobj\n'; });
  const xref=output.length;
  output+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
  return Buffer.from(output,'ascii');
}
module.exports = {quotationPdf};
