const fs=require('node:fs');
const path=require('node:path');
const {root,publicFiles}=require('./server/public.cjs');
const output=path.join(root,'dist');
// A clean build ensures that removed photos or pages cannot remain in an upload.
if (fs.existsSync(output)) {
  const stat=fs.lstatSync(output);
  if (stat.isSymbolicLink() || fs.realpathSync(output)!==path.join(fs.realpathSync(root),'dist')) throw Error('Unsafe output directory.');
  for(const entry of fs.readdirSync(output,{recursive:true,withFileTypes:true})) {
    if (entry.isSymbolicLink()) throw Error('Unexpected link in build output.');
  }
}
const files=publicFiles();
for(const required of ['index.html','admin.html','policies.html','client/creative.js','assets/photography/hero.webp']) if(!files.includes(required)) throw Error('Missing release file: '+required);
if(fs.existsSync(output)) fs.rmSync(output,{recursive:true});
for(const file of files) {
  const destination=path.join(output,file);
  fs.mkdirSync(path.dirname(destination),{recursive:true});fs.copyFileSync(path.join(root,file),destination);
}
console.log('Prepared '+files.length+' public files in dist.');
