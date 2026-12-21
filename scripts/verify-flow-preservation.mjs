import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {receipt,root} from './flow-harness.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const files=execFileSync('git',['ls-tree','-r','--name-only','5c153c6','src-alive/resources'],{cwd:root,encoding:'utf8',windowsHide:true}).trim().split('\n').filter(f=>!/(\/static\/.*\.(js|css|html)$|\/tools\/|\/mind-docs\/)/.test(f));
const checked=[];
for(const file of files){const baseline=execFileSync('git',['show','5c153c6:'+file],{cwd:root,windowsHide:true,maxBuffer:512*1024*1024});const current=await fs.readFile(path.join(root,file));if(hash(current)!==hash(baseline))throw Error('Preserved resource changed: '+file);checked.push({file,bytes:current.length,sha256:hash(current)});}
await receipt('flow-preservation.json',{status:'passed',baseline:'MIND5.1.1@5c153c6',preserved:checked.length,checked,scope:'Binary collections, game data, artwork, vector art, fonts, local references and engines unchanged. Runtime JS/CSS/HTML, documentation and rebuilt Rust tools are intentionally updated.'});
console.log('OK',checked.length,'recursos preservados por SHA-256');
