'use strict';
(() => {
  const types=['image/jpeg','image/png','image/webp'];
  const invalid='This photo could not be read. Try a JPG, PNG or WebP image.';
  function dimensions(b,type) {
    const v=new DataView(b.buffer),text=(i,n)=>String.fromCharCode(...b.slice(i,i+n));
    if(type==='image/png' && b[0]===137 && text(1,3)==='PNG' && text(12,4)==='IHDR') return [v.getUint32(16),v.getUint32(20)];
    if(type==='image/webp' && text(0,4)==='RIFF' && text(8,4)==='WEBP') {
      const u24=i=>b[i]+256*b[i+1]+65536*b[i+2];
      if(text(12,4)==='VP8X') return [u24(24)+1,u24(27)+1];
      if(text(12,4)==='VP8 ') return [v.getUint16(26,true)&16383,v.getUint16(28,true)&16383];
      if(text(12,4)==='VP8L' && b[20]===47){const n=v.getUint32(21,true);return [(n&16383)+1,((n>>>14)&16383)+1];}
    }
    if(type==='image/jpeg' && v.getUint16(0)===0xffd8) {
      let i=2;
      while(i+9<b.length && b[i]===255) {
        if([0xc0,0xc1,0xc2].includes(b[i+1]))return [v.getUint16(i+7),v.getUint16(i+5)];
        const n=v.getUint16(i+2);if(n<2 || b[i+1]===0xda)break;i+=n+2;
      }
    }
    throw Error(invalid);
  }
  async function prepare(file,max=1200) {
    if(!file || !types.includes(file.type))throw Error(invalid);
    if(file.size>15_000_000)throw Error('Choose an image smaller than 15 MB.');
    let size;
    try {size=dimensions(new Uint8Array(await file.slice(0,1_000_000).arrayBuffer()),file.type);}
    catch {throw Error(invalid);}
    const [w,h]=size;
    if(!w||!h||w*h>32_000_000||Math.max(w,h)>12000)throw Error('Choose a photo under 32 megapixels and 12,000 pixels per side.');
    const url=URL.createObjectURL(file);
    try {
      const photo=new Image();photo.src=url;await photo.decode();
      const scale=Math.min(1,max/Math.max(photo.naturalWidth,photo.naturalHeight));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(photo.naturalWidth*scale));canvas.height=Math.max(1,Math.round(photo.naturalHeight*scale));
      canvas.getContext('2d').drawImage(photo,0,0,canvas.width,canvas.height);
      return canvas;
    } catch {throw Error(invalid);} finally {URL.revokeObjectURL(url);}
  }
  window.StudioImages={prepare};
  const input=byId('inspiration');
  if(!input)return;
  input.accept=types.join(',');
  const board=byId('board'),keys=byId('moodKeys'),holder=byId('visionTools') || input.parentElement.parentElement;
  let revision=0,controller,prepared,visionEnabled=false;
  function render(items,caption) {
    const p=document.createElement('p');p.textContent=caption;board.replaceChildren(p);
    for(const s of items) {
      const fig=document.createElement('figure'),img=new Image(),cap=document.createElement('figcaption');
      fig.className='boardcard';img.src=s.image;img.alt=s.title+' design reference';cap.textContent=s.title;fig.append(img,cap);
      if(s.reason){const why=document.createElement('small');why.textContent=s.reason;fig.append(why);}board.append(fig);
    }
  }
  const cancel=document.createElement('button'),consent=document.createElement('input'),analyze=document.createElement('button');
  const mode=document.createElement('p'),controls=document.createElement('div'),label=document.createElement('label');
  mode.className='muted';mode.textContent='Colour matching runs on your device.';
  cancel.type='button';cancel.hidden=true;cancel.textContent='Clear photo';
  consent.type='checkbox';label.className='creative-check';label.append(consent,'I agree to send this resized photo to the external AI provider for motif analysis.');
  analyze.type='button';analyze.textContent='Analyse design details';analyze.disabled=true;
  controls.hidden=true;controls.append(label,analyze);holder.append(mode,cancel,controls);
  function clear() {
    revision++;controller?.abort();controller=null;prepared=null;consent.checked=false;analyze.disabled=true;
  }
  cancel.onclick=()=>{clear();input.value='';render([],'Photo cleared.');cancel.hidden=true;input.focus();};
  consent.onchange=()=>{if(!consent.checked && controller){controller.abort();render([],'Analysis cancelled.');}analyze.disabled=!prepared || !consent.checked;};
  function chips() {
    keys.replaceChildren();
    for(const s of styles.filter(d=>d.image)) {
      const b=document.createElement('button');b.type='button';
      b.textContent=({bridal:'Paisley & lace',arabic:'Flowers & vines',minimal:'Fine lines & dots'})[s.key] || s.title;
      b.setAttribute('aria-pressed','false');
      b.onclick=()=>{clear();input.value='';cancel.hidden=true;for(const chip of keys.children)chip.setAttribute('aria-pressed',String(chip===b));render([s],'Reference for '+b.textContent.toLowerCase());};
      keys.append(b);
    }
  }
  function palette(src) {
    const c=document.createElement('canvas');c.width=c.height=40;
    const ctx=c.getContext('2d');ctx.drawImage(src,0,0,40,40);
    const pixels=ctx.getImageData(0,0,40,40).data,bins=Array(64).fill(0);
    for(let i=0;i<pixels.length;i+=4)bins[(pixels[i]>>6)*16+(pixels[i+1]>>6)*4+(pixels[i+2]>>6)]++;
    return bins;
  }
  const palettes=new Map();
  function designPalette(src) {
    if(!palettes.has(src)) {
      const img=new Image();img.crossOrigin='anonymous';img.src=src;
      palettes.set(src,img.decode().then(()=>palette(img)).catch(()=>{palettes.delete(src);return null;}));
    }
    return palettes.get(src);
  }
  input.onchange=async()=>{
    clear();const ticket=revision,file=input.files[0];cancel.hidden=!file;
    for(const b of keys.children)b.setAttribute('aria-pressed','false');
    if(!file){render([],'Photo cleared.');return;}
    render([],'Reading the photo on your device…');
    try {
      const canvas=await prepare(file);
      if(ticket!==revision)return;
      prepared=canvas;const target=palette(canvas);
      const scores=await Promise.all(styles.filter(d=>d.image).map(async s=>{
        const bins=await designPalette(s.image);return bins?{s,score:bins.reduce((a,v,i)=>a+Math.abs(v-target[i]),0)}:null;
      }));
      if(ticket!==revision)return;
      const best=scores.filter(Boolean).sort((a,b)=>a.score-b.score).slice(0,2);
      render(best.map(x=>x.s),best.length?'Closest colour palettes, best match first.':'Catalogue photos are unavailable for local colour matching.');
      analyze.disabled=!consent.checked;
    }catch(e){if(ticket===revision)render([],e.message);}
  };
  analyze.onclick=async()=>{
    if(!visionEnabled || !prepared || !consent.checked)return;
    controller?.abort();const request=new AbortController();controller=request;
    const ticket=revision;analyze.disabled=true;render([],'Analysing visible design details…');
    try {
      let data;
      for(const q of [.72,.52,.35]){data=prepared.toDataURL('image/jpeg',q).split(',')[1];if(data.length<=524288)break;}
      if(data.length>524288)throw Error('Choose a smaller photo for AI analysis.');
      const response=await fetch('/api/ai/analyze-image',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({consent:true,image:data}),signal:request.signal});
      if(!response.ok)throw Error('AI analysis is unavailable. Re-select your photo for local colour matching.');
      const result=await response.json();
      if(ticket!==revision || request.signal.aborted)return;
      const a=result.analysis,description=[a.motifs.join(', '),a.placement,'coverage '+a.coverage,'density '+a.density,'complexity '+a.complexity].filter(Boolean).join(' · ');
      render(result.matches.map(m=>({...m,reason:[...m.shared,m.coverage?'similar coverage':'',m.placement?'similar placement':''].filter(Boolean).join(', ') || 'No verified motif overlap.'})),(result.uncertain?'AI is uncertain. Compare these references with your artist. ':'AI design observations. ')+description);
    }catch(e){if(ticket===revision && !request.signal.aborted)render([],e.message);}
    finally{if(ticket===revision && request===controller){controller=null;analyze.disabled=!prepared || !consent.checked;}}
  };
  function configure(c){visionEnabled=Boolean(c?.vision);controls.hidden=!visionEnabled;mode.textContent=visionEnabled?'Optional AI analysis can identify motifs and coverage.':'AI motif analysis is offline. Colour matching runs on your device.';}
  Promise.resolve(window.studioReady).then(configure).catch(()=>configure({}));
  chips();document.addEventListener('xalveriq:catalogue',chips);
})();
