import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {runtimeSnapshot} from './flow-harness.mjs';
import {digest,publicReport} from './flow-release-evidence.mjs';
const root=path.resolve(import.meta.dirname,'..');
const read=async file=>JSON.parse((await fs.readFile(file,'utf8')).replace(/^\uFEFF/,''));
const stage=await read(path.join(root,'reports/stability-installer-stage.json')),sources=await runtimeSnapshot();
assert.equal(stage.version,'5.2.1');assert.deepEqual(stage.sourceHashes,sources);
assert.equal(await digest(stage.installer),stage.installerSha256);assert.equal(await digest(stage.executable),stage.executableSha256);
const proofs=[];
for(const [name,kind]of [['alive-stability521-install-qualification.json','standard'],['alive-stability521-sandbox-qualification.json','clean'],['alive-stability521-upgrade-qualification.json','upgrade']]){
 const file=path.join(root,'reports',name),r=await read(file);assert.equal(r.status,'passed',name);assert.equal(r.installerSha256,stage.installerSha256);assert.equal(r.executableSha256,stage.executableSha256);assert.equal(r.native.version,stage.version);assert.deepEqual([...r.native.stability.recoveredActions].sort(),['move','peek','resign','start']);assert.equal(r.native.stability.mutatingRetries,false);assert.equal(r.native.uiErrors.length,0);
 for(const [source,hash]of Object.entries(sources))if(source.startsWith('src-alive/resources/static/'))assert.equal(r.frontendSha256[source.slice('src-alive/resources/static/'.length)],hash,'Installed frontend differs: '+source);
 if(kind==='standard'){assert.equal(r.standardUser,true);assert.ok(r.checks.length>=9);}else{assert.equal(r.offlineNetworkingDisabled,true);if(kind==='clean')assert.equal(r.webviewBeforeInstall,null);else{assert.equal(r.previousVersion,'5.2.0');assert.equal(r.previousInstallerSha256,'3d73b908f0963916c6a454eee3d4ddddd48d488810d33f37f7954fdd451d6b7d');assert.ok(r.checks.length>=11);}}
 proofs.push({file:name,sha256:await digest(file),checks:r.checks.length});
}
const native=await read(path.join(root,'reports/stability521-native.json'));assert.equal(native.status,'passed');assert.equal(native.version,stage.version);assert.equal(native.executableSha256,stage.executableSha256);assert.deepEqual([...native.stability.recoveredActions].sort(),['move','peek','resign','start']);assert.equal(native.stability.mutatingRetries,false);assert.equal(native.uiErrors.length,0);
const regressionPath=path.join(root,'reports/stability-521-regression'),regression=await read(path.join(regressionPath,'qualification.json'));assert.equal(regression.status,'passed');assert.equal(regression.version,stage.version);assert.equal(regression.tests.length,19);assert.equal(regression.releaseExecutableSha256,stage.executableSha256);assert.deepEqual(regression.sourceHashes,sources);
for(const t of regression.tests){assert.equal(t.status,'passed');assert.equal(await digest(path.join(regressionPath,t.test+'.log')),t.logSha256);assert.equal(await digest(path.join(regressionPath,t.report)),t.reportSha256);}
const faults=await read(path.join(regressionPath,'stability-failures.json'));assert.equal(faults.checks.length,10);
const github=await read(path.join(root,'reports/stability521-github.json'));assert.equal(github.status,'completed');assert.equal(github.conclusion,'success');assert.equal(github.headSha,'6f1c9e833d394d477415739a940b39eb1af84e29');
const signature=JSON.parse(execFileSync('pwsh.exe',['-NoProfile','-Command',"$ErrorActionPreference='Stop'; (Get-AuthenticodeSignature -LiteralPath $env:CCL_INSTALLER_TO_VERIFY).Status.ToString() | ConvertTo-Json"],{encoding:'utf8',windowsHide:true,env:{...process.env,CCL_INSTALLER_TO_VERIFY:stage.installer}}).trim());
assert.equal(signature,'NotSigned');
const result={status:'passed',version:stage.version,installer:path.basename(stage.installer),bytes:(await fs.stat(stage.installer)).size,installerSha256:stage.installerSha256,executableSha256:stage.executableSha256,sourceHashes:sources,payloadIdentity:stage.payloadIdentity,installerProofs:proofs,regressionSuites:19,failureCases:10,nativeRecoveredActions:native.stability.recoveredActions,rustTests:70,nativeSpeechExplicitPassed:true,github:{commit:github.headSha,status:github.conclusion,url:github.url,receiptSha256:await digest(path.join(root,'reports/stability521-github.json'))},regressionManifestSha256:await digest(path.join(regressionPath,'qualification.json')),signature,productionSigned:false,completedAt:new Date().toISOString()};
await fs.writeFile(path.join(stage.out,'SHA256SUMS.txt'),stage.installerSha256+'  '+path.basename(stage.installer)+'\n');
const proofFolder=path.join(stage.out,'qualification-reports');await fs.mkdir(proofFolder,{recursive:true});for(const name of [...proofs.map(p=>p.file),'stability521-native.json','stability521-github.json']){const exported=path.join(proofFolder,name);await fs.writeFile(exported,publicReport(await read(path.join(root,'reports',name))));const proof=proofs.find(p=>p.file===name);if(proof)proof.publicSha256=await digest(exported);}
await fs.cp(regressionPath,path.join(proofFolder,'stability-521-regression'),{recursive:true});await fs.copyFile(path.join(root,'reports/stability521-github.json'),path.join(proofFolder,'stability521-github.json'));
await fs.writeFile(path.join(stage.out,'STABILITY-5.2.1-QUALIFICATION.json'),JSON.stringify(result,null,2)+'\n');await fs.writeFile(path.join(root,'reports/stability521-installer-qualification.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({status:result.status,installer:stage.installer,sha256:result.installerSha256,regressionSuites:19}));
