window.studioReady = fetch('/api/config', {cache:'no-store'}).then(async response => {
  if (!response.ok) throw new Error('Studio connection unavailable.');
  return response.json();
}).catch(() => ({database:false,consult:false,vision:false,concierge:false,offline:true}));
async function studioRequest(path, options={}) {
  const response = await fetch('/api/'+path, {cache:'no-store', ...options, headers:{...(options.body ? {'Content-Type':'application/json'} : {}),...options.headers}});
  if (!response.ok) {
    const data = await response.json().catch(()=>({}));
    throw Object.assign(new Error(data.error?.message || 'The studio could not complete this request.'),{status:response.status});
  }
  return response.json();
}
