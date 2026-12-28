import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {runtimeSnapshot} from './flow-harness.mjs';
import {runRound} from './run-release-qualification.mjs';
import {read,hash,root,verifyArtifact} from './update-release-lib.mjs';
const directory=path.resolve(process.argv[2]||'');assert.ok(process.argv[2]);
const {build,verified}=await verifyArtifact(directory);assert.deepEqual(await runtimeSnapshot(),build.sourceHashes,'Qualify the exact source used by the build');
async function run(file,args){await new Promise((resolve,reject)=>{const c=spawn(file,args,{cwd:root,windowsHide:true,stdio:'inherit'});c.once('error',reject);c.once('exit',code=>code===0?resolve():reject(Error(file+' failed '+code)));});}
const reports=path.join(directory,'qualification-reports');await fs.mkdir(reports,{recursive:true});
const baseline=path.join(directory,'previous-install');
await run(process.execPath,[path.join(root,'scripts/download-install-baseline.mjs'),build.channel,baseline,path.join(directory,'payload/chess-context-lab-alive.exe')]);
const installedDir=path.join(directory,'installed-check');
// Hosted jobs start in PowerShell 7 and inherit its module path. Keep that
// engine instead of launching Windows PowerShell 5 with incompatible modules.
await run(process.env.GITHUB_ACTIONS==='true'?'pwsh.exe':'powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(root,'scripts/test-channel-install.ps1'),'-Mode','preserve','-BaselineInstaller',path.join(baseline,'baseline-setup.exe'),'-CandidateDirectory',directory,'-OutputDirectory',installedDir]);
const installed=await read(path.join(installedDir,'installed-preservation.json'));assert.equal(installed.status,'passed');
const round=await runRound({app:installed.installedPath,resources:installed.resources,channel:build.channel,directory});
const checks=[...round.checks],file=path.join(reports,'installed-preservation.json');await fs.copyFile(path.join(installedDir,'installed-preservation.json'),file);
checks.push({test:'test-channel-install',status:'passed',file:'qualification-reports/installed-preservation.json',sha256:await hash(file)});
assert.deepEqual(await runtimeSnapshot(),build.sourceHashes,'Runtime changed during qualification');
const report={schemaVersion:2,status:'passed',channel:build.channel,version:build.version,sourceCommit:build.sourceCommit,sourceHashes:build.sourceHashes,installerSha256:build.installerSha256,executableSha256:build.executableSha256,installedExecutableSha256:round.executableSha256,signature:verified,checks,completedAt:new Date().toISOString()};
await fs.writeFile(path.join(directory,'qualification.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({status:'passed',channel:build.channel,version:build.version,tests:checks.length}));
