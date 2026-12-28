import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {testProfile} from './test-profile.mjs';
const root=path.resolve(import.meta.dirname,'..'),app=process.env.CCL_ALIVE_APP||path.join(root,'target/debug/chess-context-lab-alive.exe'),resources=process.env.CCL_ALIVE_RESOURCES||path.join(root,'src-alive/resources');
const profile=await testProfile(root,'native-updates-'),hash=createHash('sha256').update(await fs.readFile(app)).digest('hex');
const child=spawn(app,['--desktop-updates-test','--data-dir',profile,'--resources',resources],{windowsHide:true,stdio:['ignore','ignore','pipe']});child.stderr.on('data',d=>process.stderr.write(d));let exited=false;child.on('exit',()=>exited=true);
try{
  let result;const end=Date.now()+60000;
  while(Date.now()<end&&!exited){try{const db=new DatabaseSync(path.join(profile,'data/training.sqlite3'),{readOnly:true});try{const row=db.prepare("SELECT payload FROM kv WHERE key='prefs'").get();result=JSON.parse(row?.payload||'{}').__native_update_test;}finally{db.close();}if(result)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  assert.equal(result?.status,'passed',JSON.stringify(result));if(process.env.CCL_EXPECTED_CHANNEL)assert.equal(result.channel,process.env.CCL_EXPECTED_CHANNEL);
  const filename=process.env.CCL_NATIVE_REPORT||'updates-native.json';assert.match(filename,/^[a-z0-9-]+\.json$/);
  await fs.writeFile(path.join(root,'reports',filename),JSON.stringify({...result,executableSha256:hash,profile,app},null,2)+'\n');console.log(JSON.stringify(result));
}finally{if(!exited){child.kill();await new Promise(resolve=>{child.once('exit',resolve);setTimeout(resolve,4000).unref();});}}
