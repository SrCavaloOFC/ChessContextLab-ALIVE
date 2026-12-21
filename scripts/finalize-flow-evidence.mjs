import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {runtimeSnapshot} from './flow-harness.mjs';
import {digest} from './flow-release-evidence.mjs';
const root=path.resolve(import.meta.dirname,'..');
const stage=JSON.parse(await fs.readFile(path.join(root,'reports/flow-stage.json'),'utf8'));
const sourceHashes=await runtimeSnapshot();
const ui=JSON.parse(await fs.readFile(path.join(root,'reports/flow-native-ui-qualification.json'),'utf8'));
// Never rebind an older passing receipt to new code or a new executable.
assert.equal(ui.status,'passed');assert.equal(ui.executableSha256,await digest(stage.executable));assert.deepEqual(ui.sourceHashes,sourceHashes);
const rust=JSON.parse(await fs.readFile(path.join(root,'reports/flow-rust-qualification.json'),'utf8'));
assert.equal(rust.status,'passed');assert.deepEqual(rust.sourceHashes,sourceHashes);
const folder=path.join(root,'reports/flow-regression'),file=path.join(folder,'qualification.json');
const regression=JSON.parse(await fs.readFile(file,'utf8'));
const privateLogs=path.join(root,'dist/.qualification-private-logs');await fs.mkdir(privateLogs,{recursive:true});
for(const name of await fs.readdir(folder))if(name.endsWith('.log')){
 const from=path.join(folder,name),raw=await fs.readFile(from,'utf8');
 let clean=raw;for(const prefix of [pathToFileURL(root).href,root,root.replaceAll('\\','/')])clean=clean.replaceAll(prefix,'<repository>');
 if(clean!==raw){await fs.copyFile(from,path.join(privateLogs,name));await fs.writeFile(from,clean);}
}
for(const test of regression.tests){const newHash=await digest(path.join(folder,test.test+'.log'));if(newHash!==test.logSha256){test.originalLogSha256=test.logSha256;test.logSha256=newHash;test.localPathsRedacted=true;}}
for(const failure of regression.previousFailures||[]){if(failure.log&&await fs.stat(path.join(folder,failure.log)).catch(()=>null))failure.logSha256=await digest(path.join(folder,failure.log));}
await fs.writeFile(file,JSON.stringify(regression,null,2)+'\n');
console.log('Native UI and Rust source bindings verified; regression logs prepared for publication');
