import {testProfile} from './test-profile.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
const root=path.resolve(import.meta.dirname,'..'),profile=await testProfile(root,'mind-endgame-test-');
const exe=process.env.CCL_ALIVE_APP||path.join(root,'target/debug/ccl-alive-server-test.exe');
const resources=process.env.CCL_ALIVE_RESOURCES||path.join(root,'src-alive/resources');
const child=spawn(exe,['--server-test','--data-dir',profile,'--resources',resources],{windowsHide:true,stdio:['pipe','pipe','pipe']});
child.stderr.on('data',data=>process.stderr.write(data));
const port=await new Promise((resolve,reject)=>{createInterface({input:child.stdout}).once('line',resolve);child.once('exit',code=>reject(Error('Test backend exited: '+code)))});
async function api(route,data){const result=await fetch('http://127.0.0.1:'+port+'/api/'+route,data===undefined?{}:{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify(data)});const body=await result.json();if(!result.ok)throw Error(body.error);return body;}
const mind=(cmd,data={})=>api('mind',{cmd,...data}),cases=JSON.parse(await fs.readFile(path.join(root,'tests/mind-endgames.json'),'utf8')),observations=[];
try{
  await api('prefs',{autoReview:false,syzygy:path.join(root,'reports/mind-endgame-tables')});
  for(const test of cases){
    const game=await mind('import',{pgn:`[FEN "${test.fen}"]\n[SetUp "1"]\n[Result "*"]\n1. ${test.san} *`});
    await mind('start',{id:game.id,profile:'eco'});let review;
    for(let count=0;count<600;count++){const r=await mind('get',{id:game.id});if(r.error)throw Error(r.error);if(r.review?.complete){review=r.review;break;}await new Promise(resolve=>setTimeout(resolve,50));}
    assert.ok(review,'Endgame review timed out');const evidence=review.entries[0].before.endgame_facts||[];
    assert.equal(evidence.some(e=>e.concept==='zugzwang'),test.zugzwang,test.fen);
    assert.equal(evidence.some(e=>e.concept==='fortress'),test.fortress,test.fen);
    const zug=evidence.find(e=>e.concept==='zugzwang');if(zug)assert.equal(zug.proof.pass_is_legal_move,false);
    observations.push({...test,evidence});
  }
  await api('prefs',{syzygy:''});const item=await mind('import',{pgn:'[FEN "8/4k3/8/4K3/4P3/8/8/8 w - - 0 1"]\n[SetUp "1"]\n1. Kd5 *'});await mind('start',{id:item.id,profile:'eco'});
  let absent;for(let i=0;i<600;i++){absent=await mind('get',{id:item.id});if(absent.review?.complete)break;await new Promise(r=>setTimeout(r,50));}
  assert.ok(absent.review?.complete);assert.equal((absent.review.entries[0].before.endgame_facts||[]).length,0,'No exact motif may be fabricated without table coverage');
  const report={status:'passed',cases:observations,missingTables:'passed',timestamp:new Date().toISOString()};await fs.writeFile(path.join(root,'reports/mind-endgame-integration.json'),JSON.stringify(report,null,2)+'\n');
  if(process.env.CCL_PYTHON){const oracle=spawnSync(process.env.CCL_PYTHON,[path.join(root,'scripts/mind-endgame-oracle.py')],{encoding:'utf8',windowsHide:true});process.stdout.write(oracle.stdout);process.stderr.write(oracle.stderr);assert.equal(oracle.status,0);}
  console.log('Six exact/counterexample endgames, both colors and missing-table fallback passed.');
}finally{child.stdin.end('quit\n');await new Promise(resolve=>{child.once('exit',resolve);setTimeout(()=>{child.kill();resolve()},4000).unref()});}
