import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {repository,read,hash,gh,api,releaseForTag,verifyArtifact,requireCI,readFeed,writeFeed,assertPromotion} from './update-release-lib.mjs';
import {spawnSync} from 'node:child_process';
import {assertQualification} from './release-qualification-schema.mjs';
import {assertPinnedPromotion} from './update-approval-policy.mjs';
import {requireTestingUpdate} from './update-workflow-evidence.mjs';

const [operation,input,approvalFile]=process.argv.slice(2),directory=path.resolve(input||'');
assert.ok(['testing','prepare-official','promote-official'].includes(operation)&&input,'Use testing, prepare-official or promote-official and a qualified package directory');
if(operation==='promote-official')assert.ok(approvalFile,'Explicit approval of this candidate is required');
const {build,manifest}=await verifyArtifact(directory),qualification=await read(path.join(directory,'qualification.json'));
assertQualification(build,qualification);
for(const proof of qualification.checks){assert.equal(await hash(path.join(directory,proof.file)),proof.sha256);const value=await read(path.join(directory,proof.file));assert.equal(value.status,'passed');if(proof.test==='test-channel-install'){assert.equal(value.mode,'preserve');assert.equal(value.version,build.version);assert.equal(value.channel,build.channel);assert.equal(value.databasePreservation.status,'passed');assert.equal(value.backupRestored,true);}}
assert.equal(build.channel,operation==='testing'?'testing':'official');const ci=requireCI(build.sourceCommit);
const testing=operation==='testing'?null:readFeed('testing');
let testingQualification=null;
if(testing){assert.equal(testing.source_commit,build.sourceCommit);assert.equal(testing.version,build.version);testingQualification=requireTestingUpdate(testing);}else if(operation!=='testing')throw Error('Publish Testing first');
const approval=operation==='promote-official'?await read(path.resolve(approvalFile||'')):null;if(approval)assertPromotion(build,testing,approval);else if(operation==='promote-official')throw Error('Approval of this exact candidate is required');
const tag=`ccl-v${build.version}-${build.channel}`;
let release=releaseForTag(tag);
if(!release)release=api('POST',`repos/${repository}/releases`,{tag_name:tag,target_commitish:build.sourceCommit,name:`Chess Context Lab ${build.version} · ${build.channel==='testing'?'Testes':'Oficial'}`,body:manifest.notes,draft:true,prerelease:build.channel==='testing',make_latest:'false'});
assert.equal(release.target_commitish,build.sourceCommit,'Release tag belongs to different source');
if(approval)assertPinnedPromotion(approval,build,testing,release);
const publicProof={...qualification,checks:qualification.checks.map(p=>({test:p.test,status:p.status,sha256:p.sha256})),githubCI:ci};
const publicFile=path.join(directory,'PUBLIC-QUALIFICATION.json');
try{const existing=await read(publicFile);assert.equal(existing.sourceCommit,build.sourceCommit);assert.equal(existing.installerSha256,build.installerSha256);}catch(error){if(error.code!=='ENOENT')throw error;await fs.writeFile(publicFile,JSON.stringify(publicProof,null,2)+'\n');}
const kit=path.join(directory,'release-evidence.zip');
try{await fs.access(kit);}catch(error){if(error.code!=='ENOENT')throw error;const staging=path.join(directory,'.evidence');await fs.mkdir(staging);await fs.writeFile(path.join(staging,'build.json'),JSON.stringify({...build,payload:'payload'},null,2)+'\n');await fs.copyFile(path.join(directory,'qualification.json'),path.join(staging,'qualification.json'));await fs.cp(path.join(directory,'qualification-reports'),path.join(staging,'qualification-reports'),{recursive:true});const zipped=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::CreateFromDirectory($env:CCL_EVIDENCE_SOURCE,$env:CCL_EVIDENCE_ZIP,[System.IO.Compression.CompressionLevel]::Optimal,$false)'],{env:{...process.env,CCL_EVIDENCE_SOURCE:staging,CCL_EVIDENCE_ZIP:kit},windowsHide:true,encoding:'utf8'});assert.equal(zipped.status,0,'Could not package release evidence');}
const assets=[build.installer,build.installer+'.sig','latest.json','PUBLIC-QUALIFICATION.json','release-evidence.zip'];
for(const name of assets){const old=release.assets.find(a=>a.name===name);if(old){assert.equal(old.digest,'sha256:'+await hash(path.join(directory,name)),'Release assets are immutable');}else gh(['release','upload',tag,path.join(directory,name),'--repo',repository]);}
if(operation!=='prepare-official'){
  api('PATCH',`repos/${repository}/releases/${release.id}`,{draft:false,prerelease:build.channel==='testing',make_latest:build.channel==='official'?'true':'false'});
  writeFeed(manifest,approval);
}
const result={status:operation==='prepare-official'?'awaiting-user-validation':'published',channel:build.channel,version:build.version,sourceCommit:build.sourceCommit,release:`https://github.com/${repository}/releases/tag/${tag}`,feed:`https://raw.githubusercontent.com/${repository}/update-feeds/channels/${build.channel}.json`,ci,testingQualification,approved:!!approval,completedAt:new Date().toISOString()};
await fs.writeFile(path.join(directory,'publication.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
