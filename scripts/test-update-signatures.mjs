import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {testProfile} from './test-profile.mjs';
import {root,receipt} from './flow-harness.mjs';

const app=process.env.CCL_ALIVE_APP||path.join(root,'target/debug/chess-context-lab-alive.exe');
const dir=await testProfile(root,'update-signatures-'),file=path.join(dir,'fixture.exe'),manifest=path.join(dir,'latest.json');
const fixtures=path.join(root,'tests/fixtures/update-signatures');
const original=await fs.readFile(path.join(fixtures,'fixture.txt'));await fs.writeFile(file,original);
const checks=[];let sequence=0;
const channel=process.env.CCL_EXPECTED_CHANNEL||'official';assert.ok(['official','testing'].includes(channel));
const other=channel==='official'?'testing':'official',id=c=>'lab.chesscontext.alive'+(c==='testing'?'.testing':'');
const base={version:'6.1.0',channel,app_id:id(channel),source_commit:'a'.repeat(40),platforms:{'windows-x86_64':{url:'https://github.com/SrCavaloOFC/ChessContextLab-ALIVE/releases/download/signature-fixture/fixture.exe',signature:''}}};
async function sign(c){return(await fs.readFile(path.join(fixtures,c+'.sig'),'utf8')).trim();}
async function verify(data,expected,label){await fs.writeFile(manifest,JSON.stringify(data));const report=path.join(dir,'verification-'+(++sequence)+'.json');const result=spawnSync(app,['--verify-update',manifest,'--update-package',file,'--verification-report',report],{windowsHide:true,timeout:30000,stdio:'ignore'});assert.equal(result.status,expected?0:1,label+': '+String(result.error||''));const value=JSON.parse(await fs.readFile(report,'utf8'));assert.equal(value.status,expected?'passed':'failed');checks.push(label);console.log('OK',label);}
base.platforms['windows-x86_64'].signature=await sign(channel);await verify(base,true,'Assinatura válida e versão correta são aceitas pelo verificador do Tauri');
await verify({...base,version:'6.1.1'},false,'Versão anunciada diferente da versão assinada é recusada');
await fs.appendFile(file,'changed');await verify(base,false,'Arquivo alterado é recusado sem instalação');await fs.writeFile(file,original);
const cross=structuredClone(base);cross.platforms['windows-x86_64'].signature=await sign(other);await verify(cross,false,'Chave do outro canal não autoriza este pacote');
await verify({...base,channel:other,app_id:id(other)},false,'Manifesto de outro canal é recusado');
const foreign=structuredClone(base);foreign.platforms['windows-x86_64'].url='https://example.com/fixture.exe';await verify(foreign,false,'Origem externa ao repositório é recusada');
await receipt('update-signatures.json',{status:'passed',checks,scope:'Functional validation using the unmodified Tauri signature verifier; no package is installed'});
