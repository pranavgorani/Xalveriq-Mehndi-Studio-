const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const top=['index.html','admin.html','policies.html','studio.css','studio.js','gallery.js','mood.js','config.js','sitemap.xml','robots.txt','assets/icons.svg','assets/brand-mark.svg','assets/references.json','ASSET_LICENSES.md'];
function publicFiles() {
  const files=top.filter(file=>fs.existsSync(path.join(root,file)));
  for(const dir of ['client','client/overlays','shared','assets/photography','assets/overlays']) {
    const folder=path.join(root,dir);
    if(fs.existsSync(folder)) for(const file of fs.readdirSync(folder,{withFileTypes:true})) {
      if (file.isFile() && /\.(?:js|css|webp|avif|svg|png|json)$/.test(file.name)) files.push(dir+'/'+file.name);
    }
  }
  return files;
}
const csp="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: data: https://*.supabase.co; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; font-src 'self'; worker-src 'self' blob:";
const headers={'Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Permissions-Policy':'geolocation=(), camera=(), microphone=()','X-Frame-Options':'DENY'};
module.exports={root,publicFiles,headers};
