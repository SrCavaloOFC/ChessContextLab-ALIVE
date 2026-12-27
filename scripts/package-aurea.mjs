import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {digest,publicReport} from './flow-release-evidence.mjs';
import {runtimeSnapshot} from './flow-harness.mjs';

const root=path.resolve(import.meta.dirname,'..');
assert.equal(execFileSync('git',['status','--porcelain','--','.',':!reports'],{cwd:root,encoding:'utf8',windowsHide:true}).trim(),'','Commit source changes before recording the archive provenance');
const sourceCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',windowsHide:true}).trim();
const read=async file=>JSON.parse((await fs.readFile(file,'utf8')).replace(/^\uFEFF/,''));
const stage=await read(path.join(root,'reports/aurea-stage.json'));
const qualification=await read(path.join(stage.out,'AUREA-QUALIFICATION.json'));
assert.equal(qualification.status,'passed');assert.equal(qualification.version,'6.0.0');
assert.equal(await digest(stage.installer),qualification.installerSha256);
assert.equal(await digest(stage.executable),qualification.executableSha256);
assert.deepEqual(await runtimeSnapshot(),qualification.sourceHashes);
const sourceName='ChessContextLab-6.0-AUREA-Source';
const packageWork=await fs.mkdtemp(path.join(stage.out,'.packages-'));
const source=path.join(packageWork,sourceName);await fs.mkdir(source);
// Enumerate Git sources explicitly. Never recurse through build/profile junctions.
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{cwd:root,encoding:'utf8',windowsHide:true}).split('\0').filter(f=>f&&!f.startsWith('reports/'));
for(const file of files){
  assert.ok(!path.isAbsolute(file)&&!file.split(/[\\/]/).includes('..'));
  const from=path.join(root,file),stat=await fs.lstat(from);
  assert.ok(stat.isFile(),'Unexpected non-file Git source: '+file);
  const to=path.join(source,file);await fs.mkdir(path.dirname(to),{recursive:true});await fs.copyFile(from,to);
}
for(const name of stage.docs){await fs.copyFile(path.join(root,name),path.join(stage.portable,name));await fs.copyFile(path.join(root,name),path.join(stage.out,name));}
for(const folder of [source,stage.portable]){
  await fs.copyFile(path.join(stage.out,'AUREA-QUALIFICATION.json'),path.join(folder,'AUREA-QUALIFICATION.json'));
  await fs.cp(path.join(stage.out,'qualification-reports'),path.join(folder,'qualification-reports'),{recursive:true});
}
for(const name of ['ALIVE_ASSET_MANIFEST.json','syzygy-test-manifest.json','webview2-dependency.json']){
  const target=path.join(source,'reports',name);await fs.mkdir(path.dirname(target),{recursive:true});await fs.copyFile(path.join(root,'reports',name),target);
}
async function entries(folder){
  const result=[];
  async function walk(dir){for(const e of await fs.readdir(dir,{withFileTypes:true})){
    const p=path.join(dir,e.name);assert.ok(!e.isSymbolicLink(),'Package symlink: '+p);
    if(e.isDirectory())await walk(p);else{assert.ok(e.isFile(),'Package special file: '+p);const file=path.relative(folder,p).replaceAll('\\','/');if(file!=='AUREA-MANIFEST.json')result.push({file,bytes:(await fs.stat(p)).size,sha256:await digest(p)});}
  }}await walk(folder);return result.sort((a,b)=>a.file.localeCompare(b.file));
}
async function manifest(folder){await fs.writeFile(path.join(folder,'AUREA-MANIFEST.json'),JSON.stringify({version:'6.0.0',sourceCommit,files:await entries(folder)},null,2)+'\n');}
const tar='C:/Windows/System32/tar.exe',archives=[];
for(const [name,folder]of [[stage.portableName,stage.portable],[sourceName,source]]){
  await manifest(folder);const archive=path.join(stage.out,name+'.zip');
  const zipped=spawnSync(tar,['-a','-c','-f',archive,name],{cwd:path.dirname(folder),encoding:'utf8',windowsHide:true});assert.equal(zipped.status,0,zipped.stderr||String(zipped.error));
  const listing=execFileSync(tar,['-t','-f',archive],{encoding:'utf8',windowsHide:true,maxBuffer:32*1024*1024}).split(/\r?\n/).filter(Boolean);
  assert.ok(listing.length>0);for(const entry of listing){assert.ok(!path.isAbsolute(entry)&&!entry.split(/[\\/]/).includes('..')&&entry.startsWith(name+'/'),'Unsafe archive path: '+entry);}
  const verify=await fs.mkdtemp(path.join(stage.out,'.verify-'));
  const extracted=spawnSync(tar,['-x','-f',archive,'-C',verify],{encoding:'utf8',windowsHide:true});assert.equal(extracted.status,0,extracted.stderr||String(extracted.error));
  const extractedFolder=path.join(verify,name),expected=await read(path.join(extractedFolder,'AUREA-MANIFEST.json'));
  assert.deepEqual(await entries(extractedFolder),expected.files,'Extracted ZIP files differ');
  assert.equal(await digest(path.join(folder,'AUREA-MANIFEST.json')),await digest(path.join(extractedFolder,'AUREA-MANIFEST.json')));
  archives.push({file:path.basename(archive),bytes:(await fs.stat(archive)).size,sha256:await digest(archive),verifiedFiles:expected.files.length,extractedFolder});
}
const portable=archives.find(x=>x.file===stage.portableName+'.zip');
const executable=path.join(portable.extractedFolder,'chess-context-lab-alive.exe');assert.equal(await digest(executable),qualification.executableSha256);
for(const [file,sha]of Object.entries(qualification.staticHashes))assert.equal(await digest(path.join(portable.extractedFolder,'resources/static',file)),sha);
const native=spawnSync(process.execPath,['scripts/test-alive-native.mjs'],{cwd:root,windowsHide:true,encoding:'utf8',env:{...process.env,CCL_ALIVE_APP:executable,CCL_ALIVE_RESOURCES:path.join(portable.extractedFolder,'resources'),CCL_NATIVE_REPORT:'aurea-portable-native.json'}});
await fs.writeFile(path.join(root,'reports/aurea-portable-native.log'),native.stdout+'\n'+native.stderr);assert.equal(native.status,0,native.stderr||String(native.error));
const proof=await read(path.join(root,'reports/aurea-portable-native.json'));assert.equal(proof.status,'passed');assert.equal(proof.executableSha256,qualification.executableSha256);assert.equal(proof.uiErrors.length,0);assert.equal(proof.aurea.primaryNavigation,10);assert.equal(proof.aurea.dailySquares,64);
const publicNative=path.join(stage.out,'qualification-reports/aurea-portable-native.json');await fs.writeFile(publicNative,publicReport(proof));
const artifacts=[{file:path.basename(stage.installer),bytes:(await fs.stat(stage.installer)).size,sha256:await digest(stage.installer)},...archives.map(({extractedFolder,...a})=>a)];
const result={status:'passed',version:'6.0.0',sourceCommit,artifacts,qualificationSha256:await digest(path.join(stage.out,'AUREA-QUALIFICATION.json')),portableNativeReportSha256:await digest(path.join(root,'reports/aurea-portable-native.json')),publicPortableNativeReportSha256:await digest(publicNative),executableSha256:qualification.executableSha256,sourceHashes:qualification.sourceHashes,productionSigned:false,portableRequiresWebView2:true,portableProfile:'Existing %LOCALAPPDATA%/lab.chesscontext.alive',physicalPlaybackAudited:false,displayFpsGuaranteed:false,completedAt:new Date().toISOString()};
await fs.writeFile(path.join(stage.out,'AUREA-PACKAGES.json'),JSON.stringify(result,null,2)+'\n');
await fs.writeFile(path.join(stage.out,'SHA256SUMS.json'),JSON.stringify({version:'6.0.0',artifacts},null,2)+'\n');
await fs.writeFile(path.join(stage.out,'SHA256SUMS.txt'),artifacts.map(a=>a.sha256+'  '+a.file).join('\n')+'\n');
await fs.writeFile(path.join(root,'reports/aurea-package-stage.json'),JSON.stringify({...stage,source,archives,...result},null,2)+'\n');
console.log(JSON.stringify({status:'passed',artifacts},null,2));
