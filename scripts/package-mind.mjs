import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
const root=path.resolve(import.meta.dirname,'..'),dist=path.join(root,'dist');await fs.mkdir(dist,{recursive:true});
function run(file,args,cwd=root){const r=spawnSync(file,args,{cwd,windowsHide:true,stdio:'pipe',encoding:'utf8'});if(r.status!==0)throw Error(r.stderr||r.stdout||String(r.error));return r.stdout}
const cfg=JSON.parse(await fs.readFile(path.join(root,'src-alive/tauri.conf.json'),'utf8')),version=cfg.version;
const stage=await fs.mkdtemp(path.join(dist,'.mind-package-'));const portableName=`ChessContextLab-MIND-${version}-Windows-x64`,sourceName=`ChessContextLab-MIND-${version}-source`;const portable=path.join(stage,portableName),source=path.join(stage,sourceName);
await fs.mkdir(portable,{recursive:true});await fs.mkdir(source,{recursive:true});
const hash=async file=>crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex');
const installer=path.join(root,'target/release/bundle/nsis',`${cfg.productName}_${version}_x64-setup.exe`);
const installerHash=await hash(installer);
for(const name of ['alive-install-qualification.json','alive-mind-sandbox-qualification.json','alive-mind-upgrade-qualification.json']){
 const qualification=JSON.parse((await fs.readFile(path.join(root,'reports',name),'utf8')).replace(/^\uFEFF/,''));
 if(qualification.status!=='passed'||qualification.installerSha256!==installerHash)throw Error('The current installer has not passed matching qualification: '+name);
}
for(const name of ['mind-integration.json','mind-performance.json','alive-api-integration.json','alive-integration.json','alive-native.json','alive-syzygy.json']){const r=JSON.parse((await fs.readFile(path.join(root,'reports',name),'utf8')).replace(/^\uFEFF/,''));if(r.status!=='passed')throw Error('Missing passing report: '+name)}
await fs.copyFile(path.join(root,'target/release/chess-context-lab-alive.exe'),path.join(portable,'chess-context-lab-alive.exe'));await fs.cp(path.join(root,'src-alive/resources'),path.join(portable,'resources'),{recursive:true});
for(const name of ['README.md','LICENSE','LICENSE-NOTICES.md','PRIVACY.md','CODE_SIGNING.md','REVIEW_USER_GUIDE.md','FEATURE_MATRIX.md','KNOWN_ISSUES.md','TEST_REPORT.md','PERFORMANCE_REPORT.md','MIND_DELIVERY_REPORT.md'])await fs.copyFile(path.join(root,name),path.join(portable,name));
await fs.writeFile(path.join(portable,'iniciar.bat'),'@echo off\r\nstart "" "%~dp0chess-context-lab-alive.exe"\r\n');
const files=run('git',['ls-files','--cached','--others','--exclude-standard','-z']).split('\0').filter(Boolean);
for(const relative of files){if(relative.startsWith('reports/'))continue;const from=path.join(root,relative);if(!(await fs.stat(from)).isFile())continue;const to=path.join(source,relative);await fs.mkdir(path.dirname(to),{recursive:true});await fs.copyFile(from,to)}
const proof=path.join(source,'reports');await fs.mkdir(proof,{recursive:true});for(const name of ['ALIVE_ASSET_MANIFEST.json','syzygy-test-manifest.json','mind-preservation.json','mind-integration.json','mind-performance.json','alive-api-integration.json','alive-integration.json','alive-native.json','alive-syzygy.json','alive-install-qualification.json','alive-mind-sandbox-qualification.json','alive-mind-upgrade-qualification.json','alive-mind-bootstrap-timeout.json','webview2-dependency.json']){
 const data=JSON.parse((await fs.readFile(path.join(root,'reports',name),'utf8')).replace(/^\uFEFF/,''));for(const key of ['profile','app','exe'])if(data[key])data[key]=key==='profile'?'Temporary isolated test profile':'Windows x64 MIND executable';await fs.writeFile(path.join(proof,name),JSON.stringify(data,null,2)+'\n');
}
async function manifest(folder){const result=[];async function walk(dir){for(const e of await fs.readdir(dir,{withFileTypes:true})){const file=path.join(dir,e.name);if(e.isDirectory())await walk(file);else if(e.isFile())result.push({file:path.relative(folder,file).replaceAll('\\','/'),bytes:(await fs.stat(file)).size,sha256:await hash(file)})}}await walk(folder);await fs.writeFile(path.join(folder,'MIND-MANIFEST.json'),JSON.stringify({version,files:result},null,2)+'\n')}
await manifest(portable);await manifest(source);
run('C:/Windows/System32/tar.exe',['-a','-c','-f',path.join(dist,portableName+'.zip'),portableName],stage);run('C:/Windows/System32/tar.exe',['-a','-c','-f',path.join(dist,sourceName+'.zip'),sourceName],stage);
const installerName=`ChessContextLab-MIND-${version}-Windows-x64-setup.exe`;await fs.copyFile(installer,path.join(dist,installerName));
const artifacts=[];for(const name of [installerName,portableName+'.zip',sourceName+'.zip'])artifacts.push({file:name,bytes:(await fs.stat(path.join(dist,name))).size,sha256:await hash(path.join(dist,name))});
await fs.writeFile(path.join(dist,'MIND-SHA256SUMS.json'),JSON.stringify({version,productionSigned:false,artifacts},null,2)+'\n');await fs.writeFile(path.join(dist,'SHA256SUMS.txt'),artifacts.map(a=>a.sha256+'  '+a.file).join('\n')+'\n');console.log(JSON.stringify({stage,portable,source,artifacts},null,2));
// Keep staging for read-only package execution tests. No recursive removal is performed here.
