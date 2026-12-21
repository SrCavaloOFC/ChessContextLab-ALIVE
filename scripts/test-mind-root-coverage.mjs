import {testProfile} from './test-profile.mjs';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import {spawn} from 'node:child_process';import {createInterface} from 'node:readline';
const root=path.resolve(import.meta.dirname,'..'),profile=await testProfile(root,'mind-root-test-');const child=spawn(path.join(root,'target/debug/ccl-alive-server-test.exe'),['--server-test','--data-dir',profile,'--resources',path.join(root,'src-alive/resources')],{env:{...process.env,CHESS_CONTEXT_PORT:'0',CCL_UCI_COVERAGE_REPORT:path.join(root,'reports/mind-root-coverage-failure.json')},windowsHide:true,stdio:['pipe','pipe','pipe']});child.stderr.on('data',d=>process.stderr.write(d));const port=await new Promise((resolve,reject)=>{createInterface({input:child.stdout}).once('line',resolve);child.once('exit',code=>reject(Error('Backend exited '+code)));});const observations=[];
async function api(route,data){const response=await fetch('http://127.0.0.1:'+port+'/api/'+route,data===undefined?{}:{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify(data)});const body=await response.json();if(!response.ok)throw Error(body.error);return body;}
const mind=(cmd,data={})=>api('mind',{cmd,...data}),pause=ms=>new Promise(r=>setTimeout(r,ms));
try{
  await api('prefs',{autoReview:false});const {id}=await mind('import',{pgn:'1. f3 e5 2. g4 Qh4# 0-1'});await mind('start',{id,profile:'eco'});let review;
  for(let n=0;n<500;n++){review=(await mind('get',{id})).review;if(review?.complete)break;await pause(50);}assert.equal(review.complete,true);
  const original=(await api('state?id='+id)).history,e=review.entries[2],options=[e.before.best,'e2e4','g2g3','a2a3'];
  for(let run=0;run<16;run++){
    const uci=options[run%options.length],task=await mind('investigate',{id,ply:3,uci,hints:0});let result;
    for(let n=0;n<500;n++){const data=await mind('task',{token:task.token});if(data.error){observations.push({run,uci,error:data.error});throw Error(data.error);}if(data.result){result=data.result;break;}await pause(30);}
    assert.ok(result);assert.equal(result.actual.moves[0],uci);assert.equal(result.actual.depth,result.reference.depth);observations.push({run,uci,depth:result.actual.depth,reference:result.reference.moves[0],verdict:result.verdict});
  }
  assert.deepEqual((await api('state?id='+id)).history,original);await fs.writeFile(path.join(root,'reports/mind-root-coverage.json'),JSON.stringify({status:'passed',observations},null,2)+'\n');console.log('OK 16 comparações reais incluem o lance solicitado e a referência em profundidade comum, sem alterar o jogo');
}catch(error){await fs.writeFile(path.join(root,'reports/mind-root-coverage.json'),JSON.stringify({status:'failed',observations,error:error.message},null,2)+'\n');throw error;}
finally{child.stdin.end('quit\n');await new Promise(resolve=>{child.once('exit',resolve);setTimeout(()=>{child.kill();resolve();},4000).unref();});}
