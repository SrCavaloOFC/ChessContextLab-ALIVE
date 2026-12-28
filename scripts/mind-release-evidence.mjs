import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
export const featureReports=[
 'mind-preservation.json','mind-integration.json','mind-performance.json',
 'alive-api-integration.json','alive-integration.json','alive-native.json','alive-syzygy.json',
 'mind-learning-integration.json','mind-education-integration.json','mind-journey-integration.json',
 'mind-report-integration.json','mind-endgame-integration.json','mind-special-integration.json',
 'mind-hints-integration.json','mind-layout-integration.json','mind-narration-integration.json',
 'mind-studio-integration.json','mind-studio-native-integration.json','mind-expressions.json',
 'mind-local-ai-real.json','mind-root-coverage.json','mind-strategy-proof.json','ui-startup.json','mind-sandbox-speech-diagnostics.json',
];
export const installReports=['alive-install-qualification.json','alive-mind-sandbox-qualification.json','alive-mind-upgrade-qualification.json'];
export const digest=async file=>crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex');
export function publicReport(data){
 const copy=structuredClone(data);
 for(const key of ['profile','app','exe'])if(copy[key])copy[key]=key==='profile'?'Temporary isolated test profile':'Windows x64 MIND executable';
 return JSON.stringify(copy,null,2)+'\n';
}
export async function releaseEvidence(root,version,installer,executable=path.join(root,'target/release/chess-context-lab-alive.exe')){
 const executableSha256=await digest(executable);
 const installerSha256=await digest(installer),reports=[],data={};
 for(const name of [...featureReports,...installReports]){
  const file=path.join(root,'reports',name),r=JSON.parse((await fs.readFile(file,'utf8')).replace(/^\uFEFF/,''));
  assert.equal(r.status,'passed','Missing passing qualification: '+name);
  if(installReports.includes(name)){
   assert.equal(r.installerSha256,installerSha256,'Installer hash does not match: '+name);
   assert.equal(r.native?.version,version,'Installed native test has another version: '+name);
   assert.equal(r.native?.rules,'mind-evidence-7','Installed native test has old evidence rules: '+name);
  }
  reports.push({file:name,sha256:crypto.createHash('sha256').update(publicReport(r)).digest('hex'),sourceReportSha256:await digest(file)});data[name]=r;
 }
 assert.equal(data['mind-performance.json'].executableSha256,executableSha256,'Benchmark used another executable');
 assert.equal(data['mind-performance.json'].version,version);
 assert.equal(data['alive-native.json'].version,version);
 assert.equal(data['mind-studio-native-integration.json'].version,version);
 assert.equal(data['mind-studio-native-integration.json'].actualNativeDownload,true);
 assert.equal(data['mind-hints-integration.json'].independentOraclePassed,true);
 assert.equal(data['mind-integration.json'].review.rules,'mind-evidence-7');
 assert.equal(data['mind-expressions.json'].portraits,108);
 assert.equal(data['ui-startup.json'].measurements.length,30);
 assert.equal(data['alive-mind-upgrade-qualification.json'].previousVersion,'5.1.0');
 assert.equal(data['alive-mind-upgrade-qualification.json'].executableSha256,executableSha256,'Installed payload differs from portable executable');
 const files=spawnSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8',windowsHide:true});
 assert.equal(files.status,0,'Cannot bind source evidence to the repository');
 const sourceHashes={};
 for(const file of files.stdout.split('\0').filter(file=>/\.rs$|(^|\/)Cargo\.(toml|lock)$|src-alive\/src\/desktop-test\.js$|src-alive\/tauri\.conf\.json$|src-alive\/resources\/static\/.*\.(js|css|html)$/.test(file))){sourceHashes[file]=await digest(path.join(root,file));}
 return {version,rules:'mind-evidence-7',executableSha256,installerSha256,sourceHashes,reports,physicalPlaybackAudited:false};
}
