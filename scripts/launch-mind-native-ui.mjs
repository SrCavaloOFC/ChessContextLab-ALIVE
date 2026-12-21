import {testProfile} from './test-profile.mjs';
import {spawn,spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

// Visible manual qualification uses its own database and WebView2 directory.
const root=path.resolve(import.meta.dirname,'..');
const profile=await testProfile(root,'mind-native-ui-');
const app=process.env.CCL_ALIVE_APP||path.join(root,'target/debug/chess-context-lab-alive.exe');
const resources=process.env.CCL_ALIVE_RESOURCES||path.join(root,'src-alive/resources');
for(const args of [['--desktop-ui-test'],['--desktop-test','--data-dir','relative','--resources',resources]]){
  const result=spawnSync(app,args,{windowsHide:true,encoding:'utf8',timeout:10000});
  assert.equal(result.status,2,'Test mode must refuse missing/relative profile paths');
}
const seed=spawn(path.join(root,'target/debug/ccl-alive-server-test.exe'),['--server-test','--data-dir',profile,'--resources',resources],{windowsHide:true,env:{...process.env,CHESS_CONTEXT_PORT:'0'},stdio:['pipe','pipe','pipe']});
seed.stderr.on('data',b=>process.stderr.write(b));
const port=await new Promise((resolve,reject)=>{createInterface({input:seed.stdout}).once('line',resolve);seed.once('exit',code=>reject(Error('Seed exited '+code)));});
async function api(route,data){const r=await fetch('http://127.0.0.1:'+port+'/api/'+route,{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify(data)});const body=await r.json();if(!r.ok)throw Error(body.error);return body;}
let id;
try{
  await api('prefs',{name:'Homologação MIND',autoReview:false,sound:false,mind:{profile:'eco',volume:.8,rate:1}});
  ({id}=await api('mind',{cmd:'import',pgn:'[Event "Homologação nativa MIND"]\n1. f3 e5 2. g4 Qh4# 0-1'}));
  await api('mind',{cmd:'start',id,profile:'eco'});
  let ready=false;
  for(let i=0;i<600;i++){const data=await api('mind',{cmd:'get',id});if(data.error)throw Error(data.error);if(data.review?.complete){ready=true;break;}await new Promise(r=>setTimeout(r,100));}
  assert.equal(ready,true,'Native UI review seed must complete');
}finally{
  seed.stdin.end('quit\n');
  await new Promise(resolve=>{seed.once('exit',resolve);setTimeout(()=>{seed.kill();resolve();},4000).unref();});
}
const child=spawn(app,['--desktop-ui-test','--data-dir',profile,'--resources',resources],{windowsHide:true,detached:true,env:{...process.env,CHESS_CONTEXT_PORT:'0'},stdio:'ignore'});
child.unref();
let nativePort;
for(let i=0;i<150;i++){try{nativePort=Number(await fs.readFile(path.join(profile,'desktop-test-port'),'utf8'));if(nativePort)break;}catch{}await new Promise(r=>setTimeout(r,100));}
assert.ok(nativePort,'Visible native application did not start');
const session={pid:child.pid,app,profile,id,port:nativePort,version:JSON.parse(await fs.readFile(path.join(root,'src-alive/tauri.conf.json'),'utf8')).version,rules:'mind-evidence-7',pathGuardsPassed:true,timestamp:new Date().toISOString()};
const report=process.env.CCL_NATIVE_UI_REPORT||'mind-native-ui-session.json';if(!/^[a-z0-9-]+\.json$/.test(report))throw Error('Invalid UI report filename');
await fs.writeFile(path.join(root,'reports',report),JSON.stringify(session,null,2));
console.log(JSON.stringify(session,null,2));
