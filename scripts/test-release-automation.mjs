import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {spawnSync} from 'node:child_process';
import {profileSnapshot,assertPreserved} from './profile-preservation.mjs';
import {requiredProofs,assertQualification} from './release-qualification-schema.mjs';
import {pinPromotion,assertPinnedPromotion,assertOwnerReview} from './update-approval-policy.mjs';
import {updateEvidenceName,requireTestingUpdate} from './update-workflow-evidence.mjs';
const checks=[],pass=s=>{checks.push(s);console.log('OK '+s);};
const source='a'.repeat(40),sha='b'.repeat(64),testing={channel:'testing',version:'6.2.0',source_commit:source,platforms:{'windows-x86_64':{sha256:sha}}};
const build={channel:'official',version:'6.2.0',sourceCommit:source,installer:'ChessContextLab-6.2.0-official-setup.exe',installerSha256:'c'.repeat(64),executableSha256:'d'.repeat(64),sourceHashes:{a:'test'}};
const release={id:123,target_commitish:source,assets:[{name:build.installer,digest:'sha256:'+build.installerSha256}]},pin=pinPromotion(testing,release);
assertPinnedPromotion(pin,build,testing,release);
for(const change of [{version:'6.2.1'},{sourceCommit:'e'.repeat(40)},{testingInstallerSha256:'e'.repeat(64)},{officialInstallerSha256:'e'.repeat(64)},{officialReleaseId:124}])assert.throws(()=>assertPinnedPromotion({...pin,...change},build,testing,release));
assert.throws(()=>assertPinnedPromotion(pin,build,{...testing,version:'6.2.1'},release));
pass('Approval rejects a changed version, source, Testing installer, Official installer or release');
const environment={id:55,protection_rules:[{type:'required_reviewers',reviewers:[{reviewer:{login:'owner'}}]}]},review={state:'approved',user:{login:'owner'},environments:[{id:55,name:'official'}]};
assert.equal(assertOwnerReview([review],environment,'owner'),review);
for(const reviews of [[],[{...review,state:'rejected'}],[{...review,user:{login:'another'}}],[{...review,environments:[{id:55,name:'testing'}]}]])assert.throws(()=>assertOwnerReview(reviews,environment,'owner'));
assert.throws(()=>assertOwnerReview([review],{id:55,protection_rules:[]},'owner'));pass('A missing, rejected or unrelated environment review cannot approve Official');
const qualification={schemaVersion:2,status:'passed',sourceCommit:source,sourceHashes:build.sourceHashes,installerSha256:build.installerSha256,executableSha256:build.executableSha256,installedExecutableSha256:'e'.repeat(64),checks:[...requiredProofs('official')].map(([test,file])=>({test,status:'passed',file:'qualification-reports/'+file,sha256:sha}))};
assertQualification(build,qualification);assert.throws(()=>assertQualification(build,{...qualification,checks:qualification.checks.slice(0,-1)}));assert.throws(()=>assertQualification(build,{...qualification,schemaVersion:1}));
const altered=structuredClone(qualification);altered.checks[0].file='../elsewhere.json';assert.throws(()=>assertQualification(build,altered));pass('Missing installed/native checks and foreign evidence paths block publication');
const evidence=updateEvidenceName('testing',testing.version,source,sha),run={id:9,path:'.github/workflows/update-channels.yml',conclusion:'success',actor:{login:'SrCavaloOFC'},html_url:'https://example.test/9'};
function mock({artifact=evidence,expired=false,job='success',actor='SrCavaloOFC'}={}){return(_method,route)=>route.includes('/artifacts?')?{artifacts:[{id:11,name:artifact,expired}]}:route.includes('/jobs?')?{jobs:[{name:'Verify published Testing update',conclusion:job}]}:{workflow_runs:[{...run,actor:{login:actor}}]};}
assert.equal(requireTestingUpdate(testing,mock()).artifactId,11);
for(const options of [{artifact:'other'},{expired:true},{job:'failure'},{actor:'another'}])assert.throws(()=>requireTestingUpdate(testing,mock(options)));
pass('Official requires successful live Testing update evidence for the exact installer');
const parent=path.resolve(process.env.CCL_TEST_PROFILE_ROOT||'target/automation-tests');await fs.mkdir(parent,{recursive:true});const root=await fs.mkdtemp(path.join(parent,'preservation-'));await fs.mkdir(path.join(root,'data'));await fs.mkdir(path.join(root,'games'));
for(const name of ['training','library','tactics']){const db=new DatabaseSync(path.join(root,'data',name+'.sqlite3'));try{db.exec("CREATE TABLE notes(id TEXT PRIMARY KEY,body TEXT);INSERT INTO notes VALUES('one','preserve me');");if(name==='library')db.exec("CREATE TABLE files(path TEXT PRIMARY KEY,stamp TEXT);INSERT INTO files VALUES('games/a.pgn','old');");}finally{db.close();}}
await fs.writeFile(path.join(root,'games','a.pgn'),'[Event "Preservation fixture"]\n');
const before=await profileSnapshot(root);let db=new DatabaseSync(path.join(root,'data/library.sqlite3'));db.exec("UPDATE files SET stamp='new'");db.close();
db=new DatabaseSync(path.join(root,'data/training.sqlite3'));db.exec("INSERT INTO notes VALUES('two','new row')");db.close();assertPreserved(before,await profileSnapshot(root,before));pass('Added data and derived file timestamps preserve all original player rows');
db=new DatabaseSync(path.join(root,'data/training.sqlite3'));db.exec("UPDATE notes SET body='lost' WHERE id='one'");db.close();
const changed=await profileSnapshot(root,before);assert.throws(()=>assertPreserved(before,changed));
db=new DatabaseSync(path.join(root,'data/training.sqlite3'));db.exec("UPDATE notes SET body='preserve me' WHERE id='one';DELETE FROM notes WHERE id='two'");db.close();
await fs.writeFile(path.join(root,'games','a.pgn'),'changed');const changedPgn=await profileSnapshot(root,before);assert.throws(()=>assertPreserved(before,changedPgn));
pass('Changed player rows or saved PGNs fail the preservation gate');
if(process.platform==='win32'){
  const text=await fs.readFile('scripts/test-channel-install.ps1','utf8'),fn=text.match(/^function Run-Node \{[\s\S]*?^\}/m)?.[0];assert.ok(fn);
  const q=s=>"'"+s.replaceAll("'","''")+"'",probe=path.join(root,'argv-probe.mjs'),answer=path.join(root,'argv.json'),ps=path.join(root,'legacy-probe.ps1');
  await fs.writeFile(probe,"import fs from 'node:fs';fs.writeFileSync(process.argv[2],JSON.stringify(process.argv.slice(3)));console.log('Probe passed');\n");
  const argumentsToKeep=['one argument','C:/profile with spaces/data','last'];
  await fs.writeFile(ps,'\ufeff$ErrorActionPreference=\'Stop\';$NodeExe=\'node\';$OutputDirectory='+q(root)+'\nfunction Require([bool]$Condition,[string]$Message){if(!$Condition){throw $Message}}\n'+fn+'\nRun-Node -Arguments @('+[probe,answer,...argumentsToKeep].map(q).join(',')+')\n');
  const result=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',ps],{windowsHide:true,encoding:'utf8'});assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(await fs.readFile(answer,'utf8')),argumentsToKeep);pass('Windows PowerShell preserves the Node argument array, including paths with spaces');
}
const result={status:'passed',checks};await fs.mkdir('reports',{recursive:true});await fs.writeFile('reports/release-automation.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
