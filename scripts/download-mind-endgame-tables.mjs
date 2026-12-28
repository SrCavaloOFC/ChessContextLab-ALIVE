import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
const root=path.resolve(import.meta.dirname,'..'),folder=path.join(root,'reports/mind-endgame-tables');
const manifest=JSON.parse(await fs.readFile(path.join(root,'tests/mind-endgame-manifest.json'),'utf8'));
await fs.mkdir(folder,{recursive:true});
for(const [name,record] of Object.entries(manifest)){
  const file=path.join(folder,name),digest=data=>crypto.createHash('sha256').update(data).digest('hex');
  const existing=await fs.readFile(file).catch(error=>{if(error.code!=='ENOENT')throw error;return null});
  if(existing){if(existing.length!==record.bytes||digest(existing)!==record.sha256)throw Error('Fixture mismatch; existing file preserved: '+name);continue;}
  const response=await fetch(record.url,{signal:AbortSignal.timeout(60000)});if(!response.ok)throw Error('Download failed: '+name);
  const data=Buffer.from(await response.arrayBuffer());if(data.length!==record.bytes||digest(data)!==record.sha256)throw Error('Downloaded fixture failed integrity: '+name);
  await fs.writeFile(file,data,{flag:'wx'});
}
console.log('Six isolated Syzygy WDL fixtures verified by SHA-256.');
