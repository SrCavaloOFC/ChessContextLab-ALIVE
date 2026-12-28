import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {signingKey} from './update-signing.mjs';
import {testProfile} from './test-profile.mjs';
import {root,receipt} from './flow-harness.mjs';

const app=process.env.CCL_ALIVE_APP||path.join(root,'target/debug/chess-context-lab-alive.exe');
const dir=await testProfile(root,'update-signatures-'),file=path.join(dir,'fixture.exe'),manifest=path.join(dir,'latest.json');
await fs.writeFile(file,'CCL update verifier fixture. Never installed.\n');
const checks=[];let sequence=0;
const base={version:'6.1.0',channel:'official',app_id:'lab.chesscontext.alive',source_commit:'a'.repeat(40),platforms:{'windows-x86_64':{url:'https://github.com/SrCavaloOFC/ChessContextLab-ALIVE/releases/download/signature-fixture/fixture.exe',signature:''}}};
async function sign(channel){const result=spawnSync(process.execPath,[path.join(root,'node_modules/@tauri-apps/cli/tauri.js'),'signer','sign','--app-version','6.1.0',file],{env:{...process.env,TAURI_SIGNING_PRIVATE_KEY:signingKey(channel),TAURI_SIGNING_PRIVATE_KEY_PASSWORD:''},windowsHide:true,stdio:'pipe'});assert.equal(result.status,0,'Signing fixture failed');return(await fs.readFile(file+'.sig','utf8')).trim();}
async function verify(data,expected,label){await fs.writeFile(manifest,JSON.stringify(data));const report=path.join(dir,'verification-'+(++sequence)+'.json');const result=spawnSync(app,['--verify-update',manifest,'--update-package',file,'--verification-report',report],{windowsHide:true,timeout:30000,stdio:'ignore'});assert.equal(result.status,expected?0:1,label+': '+String(result.error||''));const value=JSON.parse(await fs.readFile(report,'utf8'));assert.equal(value.status,expected?'passed':'failed');checks.push(label);console.log('OK',label);}
base.platforms['windows-x86_64'].signature=await sign('official');await verify(base,true,'Assinatura válida e versão correta são aceitas pelo verificador do Tauri');
await verify({...base,version:'6.1.1'},false,'Versão anunciada diferente da versão assinada é recusada');
await fs.appendFile(file,'changed');await verify(base,false,'Arquivo alterado é recusado sem instalação');await fs.writeFile(file,'CCL update verifier fixture. Never installed.\n');
const cross=structuredClone(base);cross.platforms['windows-x86_64'].signature=await sign('testing');await verify(cross,false,'Chave de Testes não autoriza pacote Oficial');
await verify({...base,channel:'testing',app_id:'lab.chesscontext.alive.testing'},false,'Manifesto de outro canal é recusado');
const foreign=structuredClone(base);foreign.platforms['windows-x86_64'].url='https://example.com/fixture.exe';await verify(foreign,false,'Origem externa ao repositório é recusada');
await receipt('update-signatures.json',{status:'passed',checks,scope:'Functional validation using the unmodified Tauri signature verifier; no package is installed'});
