const crypto = require('node:crypto');
const data = require('./data.cjs');
const ai = require('./ai.cjs');
const catalogue = require('../shared/catalogue.js');
const {calculate,defaults} = require('../shared/pricing.js');
const {quotationPdf} = require('./pdf.cjs');
const messaging = require('./messaging.cjs');
const fail=(status,message)=>Object.assign(new Error(message),{status});
const configured=()=>Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
const buckets=new Map();
async function limit(req,path) {
  const ip=process.env.VERCEL ? String(req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||'unknown').split(',')[0] : req.socket?.remoteAddress || 'local';
  const key=crypto.createHash('sha256').update(ip+'|'+path).digest('hex'), now=Date.now();
  const max=path.includes('/ai/') || path.endsWith('/login') ? 12 : 120;
  if(configured()) {
    const permitted=await data.rateLimit(key,max,60);
    if (permitted===false) throw fail(429,'Please wait a minute and try again.');
    return;
  }
  if(buckets.size>4096) for(const [k,b] of buckets) if(b.end<=now) buckets.delete(k);
  let b=buckets.get(key);
  if (!b || now>=b.end) {b={count:0,end:now+60000};buckets.set(key,b);}
  if(++b.count>max) throw fail(429,'Please wait a minute and try again.');
}
async function readBody(req,size) {
  if (Number(req.headers['content-length'])>size) throw fail(413,'Request exceeds the size limit.');
  let length=0;const chunks=[];
  for await(const chunk of req) {length+=chunk.length;if(length>size) throw fail(413,'Request exceeds the size limit.');chunks.push(chunk);}
  return Buffer.concat(chunks);
}
async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  try {
    const url=new URL(req.url,'http://localhost');
    const mapped=url.searchParams.get('__route');
    const path=url.pathname==='/api/index' && mapped ? '/api/'+mapped : url.pathname;
    const method=req.method;
    let result;
    if (path==='/api/webhooks/whatsapp') result=await messaging.webhook(req,url,await readBody(req,256000),data);
    else if(path==='/api/jobs/notifications' && ['POST','GET'].includes(method)) result=await messaging.dispatchQueue(req,data);
    else {
      const write=!['GET','HEAD'].includes(method);
      let body={};
      if (write) {
        const origin=req.headers.origin;
        if (origin && (new URL(origin).host!==req.headers.host && origin!==process.env.APP_URL)) throw fail(403,'Request origin refused.');
        if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||'')) throw fail(415,'Use application/json.');
        await limit(req,path.startsWith('/api/admin/') && !path.endsWith('/login') ? 'admin-write' : path.slice(0,100));
        const raw=await readBody(req,path==='/api/ai/analyze-image'?560000:path==='/api/admin/images'?1800000:32000);
        try {body=JSON.parse(raw);} catch {throw fail(400,'Invalid JSON.');}
        if (!body || Array.isArray(body) || typeof body!=='object') throw fail(400,'Supply a JSON object.');
      }
      const rules=async()=>configured() ? await data.pricing() || defaults : defaults;
      const designs=async()=>catalogue.concat(configured()?await data.publicDesigns():[]);
      if (path==='/api/config' && method==='GET') result={...ai.flags(),database:configured(),admin:configured()&&Boolean(process.env.SUPABASE_ANON_KEY),whatsappNumber:/^\d{7,15}$/.test(process.env.STUDIO_WHATSAPP_NUMBER||'')?process.env.STUDIO_WHATSAPP_NUMBER:'',...configured() && typeof data.aiFlags==='function' ? await data.aiFlags(ai.flags()) : {}};
      else if (path==='/api/designs' && method==='GET') result={designs:await designs()};
      else if (path==='/api/pricing' && method==='GET') result={pricing:await rules()};
      else if (['/api/quotes','/api/quotes/pdf'].includes(path) && method==='POST') {
        const quote=calculate(body,await rules());
        const reference= /^XM-[A-F0-9]{12}$/.test(body.reference||'') ? body.reference : 'XM-'+crypto.randomBytes(6).toString('hex').toUpperCase();
        result={...quote,reference,status:'Estimate'};
        if(path.endsWith('/pdf')) {
          if (body.expectedTotal!==undefined && body.expectedTotal!==result.total) throw fail(409,'Pricing changed. Recalculate the estimate before downloading.');
          res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition','attachment; filename="'+reference+'.pdf"');res.end(quotationPdf(result));return;
        }
      } else if (path.startsWith('/api/ai/') && method==='POST') {
        const flags=typeof data.aiFlags==='function' && configured()? await data.aiFlags(ai.flags()) : ai.flags();
        result=await ai.dispatch(path,method,body,req,{pricing:await rules(),designs:await designs(),knowledge:configured()?await data.knowledge():[],flags,
          recordUsage:configured() && data.recordUsage ? data.recordUsage : undefined,
          availability:configured()? date=>data.dispatch('/api/availability?date='+encodeURIComponent(date),'GET',{},req) : undefined});
      } else result=await data.dispatch(path+url.search,method,body,req,res);
      if(result===undefined) throw fail(404,'Endpoint unavailable.');
    }
    if(typeof result==='string') {res.setHeader('Content-Type','text/plain');res.end(result);}
    else {res.setHeader('Content-Type','application/json');res.end(JSON.stringify(result));}
  } catch(e) {
    const status=Number.isInteger(e.status)&&e.status>=400&&e.status<=599?e.status:500;
    res.statusCode=status;res.setHeader('Content-Type','application/json');
    if(status===429) res.setHeader('Retry-After','60');
    res.end(JSON.stringify({error:{code:'studio_'+status,message:status===500?'The studio could not complete this request.':e.message}}));
  }
}
module.exports={handler};
