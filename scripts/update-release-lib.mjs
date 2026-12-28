import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {runtimeSnapshot} from './flow-harness.mjs';

export const root=path.resolve(import.meta.dirname,'..'),repository='SrCavaloOFC/ChessContextLab-ALIVE';
export const read=async file=>JSON.parse((await fs.readFile(file,'utf8')).replace(/^\ufeff/,''));
export const hash=async file=>createHash('sha256').update(await fs.readFile(file)).digest('hex');
export function gh(args,{input,optional=false}={}){
  const local=path.join(root,'.tools/github-cli/bin/gh.exe');const file=process.env.CCL_GH||(existsSync(local)?local:'gh');
  const result=spawnSync(file,args,{input,encoding:'utf8',windowsHide:true,maxBuffer:16*1024*1024,env:{...process.env,GH_PROMPT_DISABLED:'1'}});
  if(result.status!==0){if(optional&&/404|Not Found|not found|no release/i.test(result.stderr||''))return null;throw Error('GitHub: '+String(result.stderr||result.error||'request failed').slice(0,1000));}
  return result.stdout.trim();
}
export function api(method,route,data,{optional=false}={}){const args=['api',route,'--method',method];if(data!==undefined)args.push('--input','-');const out=gh(args,{input:data===undefined?undefined:JSON.stringify(data),optional});return out?JSON.parse(out):null;}
export function releaseForTag(tag,request=api){
  const published=request('GET',`repos/${repository}/releases/tags/${encodeURIComponent(tag)}`,undefined,{optional:true});
  if(published)return published;
  // GitHub does not resolve an unpublished tag through the tag endpoint.
  // Reuse its existing draft rather than creating a second candidate.
  for(let page=1;;page++){
    const releases=request('GET',`repos/${repository}/releases?per_page=100&page=${page}`);
    const draft=releases.find(r=>r.tag_name===tag);if(draft)return draft;
    if(releases.length<100)return null;
  }
}
export function assertAdvance(current,next){
  assert.ok(['official','testing'].includes(next.channel));assert.match(next.version,/^\d+\.\d+\.\d+$/);assert.match(next.source_commit,/^[a-f0-9]{40}$/);
  if(!current)return;
  assert.equal(current.channel,next.channel,'A feed cannot change channels');
  const a=current.version.split('.').map(Number),b=next.version.split('.').map(Number);let order=0;for(let i=0;i<3;i++){if(a[i]!==b[i]){order=b[i]>a[i]?1:-1;break;}}
  assert.ok(order>=0,'A feed cannot move backwards');if(order===0)assert.deepEqual(next,current,'Published versions are immutable; use a new version');
}
export function assertPromotion(build,testing,approval){
  assert.equal(build.channel,'official');assert.ok(testing,'Publish and validate Testing before Official');assert.equal(testing.channel,'testing');
  assert.equal(testing.version,build.version,'Official must use the version validated in Testing');assert.equal(testing.source_commit,build.sourceCommit,'Official must use the exact source commit from Testing');
  assert.ok(approval&&approval.scope==='official','Explicit approval of this candidate is required');assert.equal(approval.version,build.version);assert.equal(approval.sourceCommit,build.sourceCommit);
  assert.ok(['explicit-user-approval','github-environment-review'].includes(approval.method));assert.ok(typeof approval.approvedAt==='string'&&Number.isFinite(Date.parse(approval.approvedAt)),'Approval timestamp is required');
  assert.match(approval.testingInstallerSha256||'',/^[a-f0-9]{64}$/,'Approval must name the tested installer');assert.equal(approval.testingInstallerSha256,testing.platforms?.['windows-x86_64']?.sha256,'Approval must name the tested installer');
  if(build.installerSha256)assert.equal(approval.officialInstallerSha256,build.installerSha256,'Approval must pin the prepared Official installer');
}
export async function verifyArtifact(directory){
  const build=await read(path.join(directory,'build.json')),manifest=await read(path.join(directory,'latest.json'));
  assert.ok(['official','testing'].includes(build.channel));assert.match(build.version,/^\d+\.\d+\.\d+$/);assert.match(build.sourceCommit,/^[a-f0-9]{40}$/);
  assert.equal(build.installer,`ChessContextLab-${build.version}-${build.channel}-setup.exe`,'Unexpected installer filename');
  assert.equal(build.uncommitted,false,'Do not publish a build from uncommitted source');assert.equal(manifest.version,build.version);assert.equal(manifest.channel,build.channel);assert.equal(manifest.source_commit,build.sourceCommit);
  const installer=path.join(directory,build.installer),app=process.env.CCL_RELEASE_VERIFIER||path.join(directory,'payload/chess-context-lab-alive.exe');
  assert.equal(await hash(installer),build.installerSha256);
  if(process.env.CCL_RELEASE_VERIFIER){assert.deepEqual(await runtimeSnapshot(),build.sourceHashes,'Rebuild the verifier from the exact qualified source');}else assert.equal(await hash(app),build.executableSha256);
  assert.equal(manifest.platforms['windows-x86_64'].signature,(await fs.readFile(installer+'.sig','utf8')).trim());
  const proof=path.join(directory,'signature-verification.json');
  const result=spawnSync(app,['--verify-update',path.join(directory,'latest.json'),'--update-package',installer,'--verification-report',proof],{windowsHide:true,stdio:'ignore',timeout:60000});
  assert.equal(result.status,0,'The Tauri verifier rejected this release package');const verified=await read(proof);assert.equal(verified.status,'passed');assert.equal(verified.channel,build.channel);assert.equal(verified.version,build.version);return{build,manifest,verified};
}
export function requireCI(commit){const runs=JSON.parse(gh(['run','list','--repo',repository,'--commit',commit,'--workflow','Windows release','--limit','30','--json','databaseId,headSha,status,conclusion,url']));const passed=runs.find(r=>r.headSha===commit&&r.status==='completed'&&r.conclusion==='success');assert.ok(passed,'Windows release CI must pass for this exact source commit');return passed;}
export function readFeed(channel){const file=api('GET',`repos/${repository}/contents/channels/${channel}.json?ref=update-feeds`,undefined,{optional:true});return file?JSON.parse(Buffer.from(file.content,'base64').toString('utf8')):null;}
export function writeFeed(manifest,approval){
  const previous=readFeed(manifest.channel);assertAdvance(previous,manifest);if(previous&&JSON.stringify(previous)===JSON.stringify(manifest))return;
  const ref=api('GET',`repos/${repository}/git/ref/heads/update-feeds`,undefined,{optional:true});
  const parent=ref?.object.sha,commit=parent?api('GET',`repos/${repository}/git/commits/${parent}`):null;
  const tree=[{path:`channels/${manifest.channel}.json`,mode:'100644',type:'blob',content:JSON.stringify(manifest,null,2)+'\n'},{path:`history/${manifest.channel}/${manifest.version}.json`,mode:'100644',type:'blob',content:JSON.stringify(manifest,null,2)+'\n'}];
  if(approval)tree.push({path:`approvals/${manifest.version}.json`,mode:'100644',type:'blob',content:JSON.stringify(approval,null,2)+'\n'});
  const created=api('POST',`repos/${repository}/git/trees`,{...(commit?{base_tree:commit.tree.sha}:{}),tree});
  const next=api('POST',`repos/${repository}/git/commits`,{message:`Publish ${manifest.channel} ${manifest.version}`,tree:created.sha,...(parent?{parents:[parent]}:{})});
  if(parent)api('PATCH',`repos/${repository}/git/refs/heads/update-feeds`,{sha:next.sha,force:false});else api('POST',`repos/${repository}/git/refs`,{ref:'refs/heads/update-feeds',sha:next.sha});
}
