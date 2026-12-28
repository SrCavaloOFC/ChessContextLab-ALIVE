import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const root=path.resolve(import.meta.dirname,'..');
const destination=process.env.CCL_DRAG_FIX_PACKAGE;
if(!destination||!path.isAbsolute(destination))throw Error('Set CCL_DRAG_FIX_PACKAGE to a new absolute package directory');
await fs.mkdir(destination,{recursive:false});
const base='9e4135c2a5762d1167f21ed4d00bead6d90ea7c8',hash=b=>createHash('sha256').update(b).digest('hex');
const manifest={id:'aurea-6.0-drag-recovery-1',baseCommit:base,createdAt:new Date().toISOString(),executableSha256:'c6256c3cad29cd0ee80cf7ee96a3b881babb13cb8ceea71077513acf4c48262f',files:[]};
for(const name of ['app.js','flow-motion.js','flow-ui.js']){
  const source='src-alive/resources/static/'+name,relative='resources/static/'+name;
  const old=execFileSync('git',['show',base+':'+source],{cwd:root,windowsHide:true}),content=await fs.readFile(path.join(root,source));
  await fs.mkdir(path.dirname(path.join(destination,relative)),{recursive:true});await fs.writeFile(path.join(destination,relative),content);
  manifest.files.push({path:relative,originalSha256:hash(old),sha256:hash(content)});
}
await fs.writeFile(path.join(destination,'APLICAR_CORRECAO.ps1'),'\ufeff'+await fs.readFile(path.join(root,'scripts/apply-drag-fix.ps1'),'utf8'));
await fs.copyFile(path.join(root,'DRAG_FIX_REPORT.md'),path.join(destination,'LEIA-ME.md'));
await fs.writeFile(path.join(destination,'drag-fix-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(destination);
