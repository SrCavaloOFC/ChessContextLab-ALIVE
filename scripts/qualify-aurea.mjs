import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {runtimeSnapshot} from './flow-harness.mjs';
import {digest,publicReport} from './flow-release-evidence.mjs';
const root=path.resolve(import.meta.dirname,'..'),read=async p=>JSON.parse((await fs.readFile(p,'utf8')).replace(/^\uFEFF/,''));
const stage=await read(path.join(root,'reports/aurea-stage.json'));
assert.equal(stage.version,'6.0.0');assert.deepEqual(stage.sourceHashes,await runtimeSnapshot());assert.equal(await digest(stage.installer),stage.installerSha256);assert.equal(await digest(stage.executable),stage.executableSha256);
const regressFolder=path.join(root,'reports/aurea-release-regression'),regression=await read(path.join(regressFolder,'qualification.json'));
assert.equal(regression.status,'passed');assert.equal(regression.version,stage.version);assert.equal(regression.tests.length,26);assert.equal(regression.releaseExecutableSha256,stage.executableSha256);assert.deepEqual(regression.sourceHashes,stage.sourceHashes);
for(const t of regression.tests){assert.equal(t.status,'passed',t.test);assert.equal(await digest(path.join(regressFolder,t.report)),t.reportSha256);assert.equal(await digest(path.join(regressFolder,t.test+'.log')),t.logSha256);}
const proofs=[];
function checkNative(r){assert.equal(r.status,'passed');assert.equal(r.version,stage.version);assert.equal(r.aurea.primaryNavigation,10);assert.equal(r.aurea.dailySquares,64);assert.equal(r.aurea.metricsAvailable,true);assert.deepEqual(r.aurea.themesSaved,['classic','aurea']);assert.equal(r.uiErrors.length,0);assert.deepEqual([...r.stability.recoveredActions].sort(),['move','peek','resign','start']);assert.equal(r.stability.mutatingRetries,false);assert.equal(r.flow.terminalMate.landingSound,true);assert.equal(r.flow.terminalMate.resultSoundNotDuplicated,true);}
for(const [file,type]of [['alive-aurea-install-qualification.json','standard'],['alive-aurea-sandbox-qualification.json','clean'],['alive-aurea-upgrade-qualification.json','upgrade']]){
 const report=await read(path.join(root,'reports',file));assert.equal(report.status,'passed');checkNative(report.native);assert.equal(report.installerSha256,stage.installerSha256);assert.equal(report.executableSha256,stage.executableSha256);
 for(const [name,sha]of Object.entries(stage.staticHashes))assert.equal(report.frontendSha256[name],sha,'Installed asset differs: '+name);
 if(type==='standard')assert.equal(report.standardUser,true);else{assert.equal(report.offlineNetworkingDisabled,true);if(type==='clean')assert.equal(report.webviewBeforeInstall,null);else{assert.equal(report.previousVersion,'5.2.1');assert.equal(report.previousInstallerSha256,'46e4d9d1f1f5540da9f09f1acfa29b10d9b2725b910bc68dc58a083e70444de6');}}
 assert.equal(report.checks.length,type==='upgrade'?11:9);proofs.push({file,sha256:await digest(path.join(root,'reports',file)),checks:report.checks.length});
}
const native=await read(path.join(root,'reports/aurea-native.json'));checkNative(native);assert.equal(native.executableSha256,stage.executableSha256);
const rustLog=await fs.readFile(path.join(root,'reports/aurea-build.log'),'utf8');
const rustResults=[...rustLog.matchAll(/test result: ok\. (\d+) passed; (\d+) failed;/g)];
assert.equal(rustResults.reduce((sum,m)=>sum+Number(m[1]),0),70);
assert.ok(rustResults.every(m=>Number(m[2])===0));
const speechLog=await fs.readFile(path.join(root,'reports/aurea-native-speech.log'),'utf8');
assert.match(speechLog,/local_voice_produces_pcm_and_native_word_offsets \.\.\. ok/);
assert.match(speechLog,/test result: ok\. 1 passed; 0 failed;/);
const bundleLog=await fs.readFile(path.join(root,'reports/aurea-final-bundle.log'),'utf8');assert.match(bundleLog,/Finished 1 bundle/);
const rustProof={unitAndIntegrationTests:70,nativeSpeechExplicitPassed:true,buildLogSha256:await digest(path.join(root,'reports/aurea-build.log')),speechLogSha256:await digest(path.join(root,'reports/aurea-native-speech.log')),bundleLogSha256:await digest(path.join(root,'reports/aurea-final-bundle.log'))};
const signature=JSON.parse(execFileSync('pwsh.exe',['-NoProfile','-Command',"$ErrorActionPreference='Stop';(Get-AuthenticodeSignature -LiteralPath $env:CCL_AUREA_INSTALLER).Status.ToString() | ConvertTo-Json"],{encoding:'utf8',windowsHide:true,env:{...process.env,CCL_AUREA_INSTALLER:stage.installer}}).trim());assert.equal(signature,'NotSigned');
const result={status:'passed',version:stage.version,installer:path.basename(stage.installer),installerSha256:stage.installerSha256,executableSha256:stage.executableSha256,sourceHashes:stage.sourceHashes,staticHashes:stage.staticHashes,payloadIdentity:stage.payloadIdentity,regressionSuites:26,regressionManifestSha256:await digest(path.join(regressFolder,'qualification.json')),installerProofs:proofs,rust:rustProof,productionSigned:false,signature,physicalPlaybackAudited:false,displayFpsGuaranteed:false,completedAt:new Date().toISOString()};
const destination=path.join(stage.out,'qualification-reports');await fs.mkdir(destination,{recursive:true});
for(const file of [...proofs.map(p=>p.file),'aurea-native.json']){const exported=path.join(destination,file);await fs.writeFile(exported,publicReport(await read(path.join(root,'reports',file))));const p=proofs.find(p=>p.file===file);if(p)p.publicSha256=await digest(exported);}
const publicRegression=path.join(destination,'aurea-release-regression');await fs.mkdir(publicRegression,{recursive:true});
const redact=value=>value.split(root).join('[qualification-workspace]').split(root.replaceAll('\\','/')).join('[qualification-workspace]').split(pathToFileURL(root).href).join('file:///[qualification-workspace]');
const publicManifest=structuredClone(regression);
for(const test of publicManifest.tests){
 await fs.copyFile(path.join(regressFolder,test.report),path.join(publicRegression,test.report));
 const exported=path.join(publicRegression,test.test+'.log');await fs.writeFile(exported,redact(await fs.readFile(path.join(regressFolder,test.test+'.log'),'utf8')));test.publicLogSha256=await digest(exported);
}
for(const failure of publicManifest.previousFailures||[]){
 assert.equal(await digest(path.join(regressFolder,failure.log)),failure.logSha256);
 const exported=path.join(publicRegression,failure.log);await fs.writeFile(exported,redact(await fs.readFile(path.join(regressFolder,failure.log),'utf8')));failure.publicLogSha256=await digest(exported);
}
await fs.writeFile(path.join(publicRegression,'qualification.json'),JSON.stringify(publicManifest,null,2)+'\n');
result.publicRegressionManifestSha256=await digest(path.join(publicRegression,'qualification.json'));
// Keep the raw local build logs intact; distribute a separate copy without the
// station account's absolute checkout path, with its own verifiable digest.
for(const [name,key]of [['aurea-build.log','publicBuildLogSha256'],['aurea-native-speech.log','publicSpeechLogSha256'],['aurea-final-bundle.log','publicBundleLogSha256']]){
 const value=redact(await fs.readFile(path.join(root,'reports',name),'utf8'));
 const exported=path.join(destination,name);await fs.writeFile(exported,value);rustProof[key]=await digest(exported);
}
await fs.writeFile(path.join(root,'reports/aurea-installer-qualification.json'),JSON.stringify(result,null,2)+'\n');await fs.writeFile(path.join(stage.out,'AUREA-QUALIFICATION.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({status:result.status,installer:stage.installer,suites:26}));
