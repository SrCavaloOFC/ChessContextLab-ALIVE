import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {root} from './flow-harness.mjs';
import {testProfile} from './test-profile.mjs';

const source=process.env.CCL_DRAG_FIX_PACKAGE,exe=process.env.CCL_ALIVE_APP;
assert.ok(source&&exe,'Set CCL_DRAG_FIX_PACKAGE and CCL_ALIVE_APP');
const temp=await testProfile(root,'drag-package-'),install=path.join(temp,'installed'),pack=path.join(temp,'package');
await fs.cp(source,pack,{recursive:true});await fs.mkdir(install);
const manifest=JSON.parse(await fs.readFile(path.join(pack,'drag-fix-manifest.json'),'utf8'));
const hash=async file=>createHash('sha256').update(await fs.readFile(file)).digest('hex');
const checks=[];const pass=label=>{checks.push(label);console.log('OK',label);};
async function reset(){for(const file of manifest.files){const target=path.join(install,file.path);await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,execFileSync('git',['show',manifest.baseCommit+':src-alive/'+file.path],{cwd:root,windowsHide:true}));}}
function apply(backup){return spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(pack,'APLICAR_CORRECAO.ps1'),'-InstallDirectory',install,'-BackupDirectory',path.join(temp,backup)],{windowsHide:true,encoding:'utf8'});}
await fs.copyFile(exe,path.join(install,'chess-context-lab-alive.exe'));await reset();
const sentinel=path.join(install,'user-data-sentinel.json');await fs.writeFile(sentinel,'{"game":"must remain byte-identical"}\n');const sentinelHash=await hash(sentinel);
let result=apply('backup-valid');assert.equal(result.status,0,result.stderr||result.error?.message);
for(const file of manifest.files){assert.equal(await hash(path.join(install,file.path)),file.sha256);assert.equal(await hash(path.join(temp,'backup-valid',file.path)),file.originalSha256);}
assert.equal(await hash(path.join(install,'chess-context-lab-alive.exe')),manifest.executableSha256);assert.equal(await hash(sentinel),sentinelHash);
pass('Aplicação válida verifica backup e muda somente os três arquivos previstos');
result=apply('backup-valid');assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/aplicada/);pass('Aplicação repetida é idempotente');
await reset();const bad=manifest.files[1];await fs.appendFile(path.join(pack,bad.path),'\n// damaged package\n');result=apply('backup-damaged');assert.notEqual(result.status,0);for(const file of manifest.files)assert.equal(await hash(path.join(install,file.path)),file.originalSha256);await fs.copyFile(path.join(source,bad.path),path.join(pack,bad.path));pass('Pacote corrompido é recusado antes de alterar a instalação');
await fs.appendFile(path.join(install,bad.path),'\n// local difference\n');const before=await Promise.all(manifest.files.map(f=>hash(path.join(install,f.path))));result=apply('backup-divergent');assert.notEqual(result.status,0);assert.deepEqual(await Promise.all(manifest.files.map(f=>hash(path.join(install,f.path)))),before);pass('Interface divergente é recusada sem sobrescrever alterações locais');
await reset();await fs.writeFile(path.join(install,'chess-context-lab-alive.exe'),'different executable');result=apply('backup-version');assert.notEqual(result.status,0);for(const file of manifest.files)assert.equal(await hash(path.join(install,file.path)),file.originalSha256);assert.equal(await hash(sentinel),sentinelHash);pass('Outra versão do executável é recusada sem alterações');
await fs.writeFile(path.join(root,'reports/drag-fix-package.json'),JSON.stringify({status:'passed',checks,manifest,profile:temp,completedAt:new Date().toISOString()},null,2)+'\n');
