import {testProfile} from './test-profile.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
const root=path.resolve(import.meta.dirname,'..');
const profile=await testProfile(root,'mind-special-test-');
const child=spawn(process.env.CCL_ALIVE_APP||path.join(root,'target/debug/ccl-alive-server-test.exe'),['--server-test','--data-dir',profile,'--resources',path.join(root,'src-alive/resources')],{windowsHide:true,stdio:['pipe','pipe','pipe']});
child.stderr.on('data',data=>process.stderr.write(data));
const port=await new Promise((resolve,reject)=>{createInterface({input:child.stdout}).once('line',resolve);child.once('exit',code=>reject(Error('Test backend exited '+code)));});
async function api(route,data){const response=await fetch('http://127.0.0.1:'+port+'/api/'+route,data===undefined?{}:{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify(data)});const body=await response.json();if(!response.ok)throw Error(body.error);return body;}
const mind=(cmd,data={})=>api('mind',{cmd,...data});
async function review(pgn){const game=await mind('import',{pgn});await mind('start',{id:game.id,profile:'eco'});for(let i=0;i<600;i++){const data=await mind('get',{id:game.id});if(data.error)throw Error(data.error);if(data.review?.complete)return data.review;await new Promise(r=>setTimeout(r,50));}throw Error('Review timed out');}
const observations=[];
try{
  await api('prefs',{autoReview:false});
  for(const item of JSON.parse(await fs.readFile(path.join(root,'tests/mind-special.json'),'utf8'))){
    const r=await review(`[FEN "${item.fen}"]\n[SetUp "1"]\n1${item.fen.split(' ')[1]==='b'?'...':'.'} ${item.san} *`),e=r.entries[0];
    if(item.badge)assert.ok(e.badges.some(b=>b.key===item.badge),JSON.stringify({item,e}));
    else assert.ok(!e.badges.some(b=>b.key==='brilliant'));
    observations.push({id:item.id,classification:e.classification,badges:e.badges});
    console.log('OK',item.id);
  }
  const named=await review('1. e4 c5 2. Nf3 d6 *');
  assert.ok(named.entries[1].opening.name.includes('Sicilian'));
  assert.ok(named.entries[1].badges.some(b=>b.key==='theory'));
  assert.equal(named.entries[1].opening.quality_verdict,false);
  assert.equal(named.entries[1].stability.kind,'same_or_incomparable_budget');
  console.log('OK abertura local com fonte e sem alegação de maior profundidade no perfil eco');
  const repeated=await review('1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8 5. e4 *');
  assert.equal(repeated.entries[7].after.draw_claim_available,true);
  assert.equal(repeated.entries[8].before.draw_claim_available,true);
  assert.equal(repeated.entries[8].after.draw_claim_available,false);
  console.log('OK repetição reclamável antes do lance de peão e sem persistência artificial depois dele');
  const report={status:'passed',version:named.version,rules:named.rules,groups:6,observations,nativeWebView2Tested:false};
  await fs.writeFile(path.join(root,'reports/mind-special-integration.json'),JSON.stringify(report,null,2)+'\n');
  if(process.env.CCL_PYTHON){const oracle=spawnSync(process.env.CCL_PYTHON,[path.join(root,'scripts/mind-special-oracle.py')],{encoding:'utf8',windowsHide:true});process.stdout.write(oracle.stdout);process.stderr.write(oracle.stderr);assert.equal(oracle.status,0);}
}finally{child.stdin.end('quit\n');await new Promise(resolve=>{child.once('exit',resolve);setTimeout(()=>{child.kill();resolve()},4000).unref();});}
