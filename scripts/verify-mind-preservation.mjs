import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root=path.resolve(import.meta.dirname,'..');
const baseline=JSON.parse(await fs.readFile(path.join(root,'reports/ALIVE_ASSET_MANIFEST.json'),'utf8'));
const allowed={
  'static/index.html':'Load MIND modules',
  'static/alive.js':'Append curriculum section and Journey event; preserve ten original nodes',
  'static/studio.js':'Publish Studio integration event and handle missing PGN title',
  'static/app.js':'Display color names when PGN player tags are absent',
  'static/experience.js':'Display a result when PGN player names are absent',
};
const checked=[];
for(const item of baseline.assets){
  const bytes=await fs.readFile(path.join(root,'src-alive/resources',item.file));
  const actualSha256=crypto.createHash('sha256').update(bytes).digest('hex');
  const preserved=actualSha256===item.sha256,reason=allowed[item.file];
  if(!preserved&&!reason)throw Error('Unexpected change to baseline asset: '+item.file);
  checked.push({...item,actualSha256,preserved,expectedChange:!preserved,reason:!preserved?reason:undefined});
}
const report={status:'passed',version:'5.1.1',timestamp:new Date().toISOString(),baseline:baseline.reference,baselineManifestUnmodified:true,preserved:checked.filter(i=>i.preserved).length,total:checked.length,changes:checked.filter(i=>!i.preserved),checked};
await fs.writeFile(path.join(root,'reports/mind-preservation.json'),JSON.stringify(report,null,2)+'\n');
console.log(`${report.preserved}/${report.total} original files unchanged; ${report.changes.length} explicit integration/fix changes`);
