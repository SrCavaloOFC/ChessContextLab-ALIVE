import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
const root=path.resolve(import.meta.dirname,'..'),context=vm.createContext({document:{querySelectorAll:()=>[]}});
vm.runInContext(await fs.readFile(path.join(root,'src-alive/resources/static/piece-skins.js'),'utf8'),context);
vm.runInContext(await fs.readFile(path.join(root,'src-alive/resources/static/art.js'),'utf8'),context);
const directory=path.join(root,'src-alive/resources/static/pieces/entalhe');
await fs.mkdir(directory,{recursive:true});
for(const p of 'PNBRQKpnbrqk')await fs.writeFile(path.join(directory,(p===p.toUpperCase()?'white-':'black-')+p.toLowerCase()+'.svg'),vm.runInContext(`piece('${p}','entalhe')`,context)+'\n');
