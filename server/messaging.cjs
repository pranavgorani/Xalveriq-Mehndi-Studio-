const {createHmac,timingSafeEqual} = require('node:crypto');
const error = (status,message) => Object.assign(new Error(message),{status});
const equal = (a,b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const l=Buffer.from(a),r=Buffer.from(b); return l.length===r.length && timingSafeEqual(l,r);
};
function verify(raw,signature,secret) {
  return Boolean(secret) && equal('sha256='+createHmac('sha256',secret).update(raw).digest('hex'),signature);
}
async function webhook(req,url,raw,data) {
  if (req.method==='GET') {
    if (url.searchParams.get('hub.mode')!=='subscribe' || !equal(url.searchParams.get('hub.verify_token'),process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN)) throw error(403,'Verification failed.');
    return url.searchParams.get('hub.challenge') || '';
  }
  if (req.method!=='POST') throw error(405,'Method unavailable.');
  if (!verify(raw,req.headers['x-hub-signature-256'],process.env.WHATSAPP_APP_SECRET)) throw error(403,'Signature verification failed.');
  let event; try {event=JSON.parse(raw);} catch {throw error(400,'Invalid event.');}
  const s=data.studioId(),rpc=(name,body)=>data.db('rpc/'+name,{method:'POST',body:{s,...body}});
  for (const entry of event.entry || []) for (const change of entry.changes || []) {
    const value=change.value;
    if (!process.env.WHATSAPP_PHONE_NUMBER_ID || value?.metadata?.phone_number_id!==process.env.WHATSAPP_PHONE_NUMBER_ID) continue;
    for (const message of value.messages || []) if (/^(stop|unsubscribe|opt out)$/i.test(message.text?.body?.trim()) && /^\d{7,15}$/.test(message.from)) await rpc('studio_opt_out',{contact_phone:message.from});
    for (const update of value.statuses || []) if (['sent','delivered','read','failed'].includes(update.status) && typeof update.id==='string') await rpc('studio_notification_status',{provider_ref:update.id,delivery:update.status});
  }
  return {received:true};
}
async function dispatchQueue(req,data) {
  if (!process.env.CRON_SECRET || !equal(req.headers.authorization,'Bearer '+process.env.CRON_SECRET)) throw error(401,'Scheduler authorization required.');
  const {WHATSAPP_ACCESS_TOKEN:token,WHATSAPP_GRAPH_VERSION:version,WHATSAPP_PHONE_NUMBER_ID:phoneId} = process.env;
  let templates; try {templates=JSON.parse(process.env.WHATSAPP_TEMPLATES || '{}');} catch {throw error(503,'Configure approved WhatsApp templates.');}
  if (!token || !/^v\d+\.\d+$/.test(version||'') || !/^\d+$/.test(phoneId||'') || !Object.keys(templates).length) throw error(503,'Automated messaging is unavailable.');
  const s=data.studioId();
  const jobs=await data.db('rpc/studio_claim_notifications',{method:'POST',body:{s,max_rows:5}});
  for (const job of jobs) {
    const template=templates[job.kind];
    const patch=body=>data.db('notifications?id=eq.'+job.id+'&studio_id=eq.'+s+'&status=eq.sending',{method:'PATCH',body});
    if (!template || !/^[a-z0-9_]+$/.test(template.name) || !/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(template.language)) {await patch({status:'skipped',last_error:'No approved template configured'});continue;}
    const keys=template.parameters || [];
    if (!Array.isArray(keys) || keys.some(key=>!Object.hasOwn(job.payload || {},key) || typeof job.payload[key]==='object')) {await patch({status:'skipped',last_error:'Template parameter unavailable'});continue;}
    const parameters=keys.map(key=>({type:'text',text:String(job.payload[key]).slice(0,256)}));
    const message={messaging_product:'whatsapp',to:job.phone,type:'template',template:{name:template.name,language:{code:template.language},...(parameters.length?{components:[{type:'body',parameters}]}:{})}};
    let response;
    try {response=await fetch('https://graph.facebook.com/'+version+'/'+phoneId+'/messages',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(message),signal:AbortSignal.timeout(6500)});}
    catch {await patch({status:'uncertain',last_error:'Delivery outcome requires manual review'});continue;}
    const result=await response.json().catch(()=>({}));
    if (response.ok && result.messages?.[0]?.id) await patch({status:'sent',provider_id:result.messages[0].id});
    else if (response.status===429 && job.attempts<4) await patch({status:'pending',next_attempt_at:new Date(Date.now()+60000*2**job.attempts).toISOString(),last_error:'Provider throttled'});
    else await patch({status:response.status>=500 || response.ok?'uncertain':'failed',last_error:'Provider HTTP '+response.status});
  }
  return {processed:jobs.length};
}
module.exports={webhook,verify,dispatchQueue};
