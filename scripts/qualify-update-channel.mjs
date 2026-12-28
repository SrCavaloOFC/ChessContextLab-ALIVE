import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {runtimeSnapshot} from './flow-harness.mjs';
import {read,hash,root,verifyArtifact} from './update-release-lib.mjs';
const directory=path.resolve(process.argv[2]||'');assert.ok(process.argv[2]);
const {build,verified}=await verifyArtifact(directory);assert.deepEqual(await runtimeSnapshot(),build.sourceHashes,'Qualify the exact source used by the build');
const checks=[],reports=path.join(directory,'qualification-reports');await fs.mkdir(reports,{recursive:true});
const env={...process.env,CCL_ALIVE_APP:path.join(directory,'payload/chess-context-lab-alive.exe'),CCL_ALIVE_RESOURCES:path.join(directory,'payload/resources'),CCL_EXPECTED_CHANNEL:build.channel,CCL_NATIVE_REPORT:`updates-${build.channel}-native.json`};
for(const [script,result]of [['test-update-ui','update-ui'],['test-drag-recovery','drag-recovery'],['test-update-native',`updates-${build.channel}-native`]]){
  await new Promise((resolve,reject)=>{const child=spawn(process.execPath,[path.join(root,'scripts',script+'.mjs')],{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe']});child.stdout.on('data',d=>process.stdout.write(d));child.stderr.on('data',d=>process.stderr.write(d));child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(Error(script+' failed '+code)));});
  const proof=await read(path.join(root,'reports',result+'.json'));assert.equal(proof.status,'passed');const file=path.join(reports,result+'.json');await fs.writeFile(file,JSON.stringify(proof,null,2)+'\n');checks.push({test:script,status:'passed',file:'qualification-reports/'+result+'.json',sha256:await hash(file)});
}
assert.deepEqual(await runtimeSnapshot(),build.sourceHashes,'Runtime changed during qualification');
const report={status:'passed',channel:build.channel,version:build.version,sourceCommit:build.sourceCommit,sourceHashes:build.sourceHashes,installerSha256:build.installerSha256,executableSha256:build.executableSha256,signature:verified,checks,completedAt:new Date().toISOString()};
await fs.writeFile(path.join(directory,'qualification.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({status:'passed',channel:build.channel,version:build.version,tests:checks.length}));
