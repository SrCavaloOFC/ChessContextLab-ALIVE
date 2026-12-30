import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createInterface} from 'node:readline';
import {chromium} from 'playwright-core';
import {testProfile} from './test-profile.mjs';

export const root=path.resolve(import.meta.dirname,'..');
export async function runtimeSnapshot(){const names=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{cwd:root,encoding:'utf8',windowsHide:true}).split('\0').filter(f=>/\.rs$|(^|\/)Cargo\.(toml|lock)$|src-alive\/src\/(desktop-test|updates-test)\.js$|src-alive\/(tauri(\.testing)?\.conf|update-keys)\.json$|src-alive\/resources\/collections\/mystery\.json$|src-alive\/resources\/static\/.*\.(js|css|html|svg|png|webp|jpg|jpeg|mp3|wav|json)$/.test(f)).sort();const files={};for(const f of names)files[f]=createHash('sha256').update(await fs.readFile(path.join(root,f))).digest('hex');return files;}
const sourceHashes=await runtimeSnapshot(),startedAt=new Date().toISOString();
const executedBackends=[];
export async function flowHarness(label='flow-test-') {
  const profile=await testProfile(root,label);
  const executable=process.env.CCL_ALIVE_APP||path.join(root,'target/debug/ccl-alive-server-test.exe');
  executedBackends.push({file:path.basename(executable),sha256:createHash('sha256').update(await fs.readFile(executable)).digest('hex')});
  const child=spawn(executable,
    ['--server-test','--data-dir',profile,'--resources',process.env.CCL_ALIVE_RESOURCES||path.join(root,'src-alive/resources')],
    {windowsHide:true,env:{...process.env,CHESS_CONTEXT_PORT:'0'},stdio:['pipe','pipe','pipe']});
  child.stderr.on('data',d=>process.stderr.write(d));
  const port=await new Promise((resolve,reject)=>{createInterface({input:child.stdout}).once('line',resolve);child.once('exit',code=>reject(Error('Backend exited '+code)));});
  const base='http://127.0.0.1:'+port;
  let browser;
  async function api(route,data){const r=await fetch(base+'/api/'+route,data===undefined?{}:{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify(data)});const v=await r.json();if(!r.ok)throw Error(route+': '+v.error);return v;}
  return {profile,base,api,pid:child.pid,async page({setup}={}){browser??=await chromium.launch({executablePath:process.env.CCL_TEST_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});const page=await browser.newPage({viewport:{width:1440,height:960}});if(setup)await setup(page);await page.goto(base);await page.waitForFunction(()=>!!dash&&(dash.active||document.querySelector('#spot5 .miniBoard5')));return page;},async close(){await browser?.close();child.stdin.end('quit\n');await new Promise(resolve=>{child.once('exit',resolve);setTimeout(()=>{child.kill();resolve();},4000).unref();});}};
}
// Follow the same explicit Next/Return actions as a player before asserting the
// restored training board. Never skip the guide by mutating its internal state.
export async function finishCoach(page){
 await page.waitForFunction(()=>!busy&&!drag&&(typeof PuzzleCoach==='undefined'||PuzzleCoach.active||!PuzzleCoach.pending));
 while(await page.evaluate(()=>typeof PuzzleCoach!=='undefined'&&PuzzleCoach.active)){
  await page.waitForFunction(()=>!PuzzleCoach.demonstration.advancing&&!document.querySelector('#puzzleCoachBoard').classList.contains('flowPresenting'));
  const at=await page.evaluate(()=>PuzzleCoach.demonstration.index);
  await page.click('[data-coach-exit]');
  await page.waitForFunction(n=>!PuzzleCoach.active||PuzzleCoach.demonstration.index===n+1&&!PuzzleCoach.demonstration.advancing&&!document.querySelector('#puzzleCoachBoard').classList.contains('flowPresenting'),at);
 }
 await page.evaluate(()=>typeof PuzzleCoach==='undefined'?Promise.resolve():PuzzleCoach.wait());
}
export async function receipt(file,value){const latest=await runtimeSnapshot();if(JSON.stringify(sourceHashes)!==JSON.stringify(latest))throw Error('Runtime source changed during qualification; repeat the test after edits stop');await fs.mkdir(path.join(root,'reports'),{recursive:true});await fs.writeFile(path.join(root,'reports',file),JSON.stringify({...value,startedAt,completedAt:new Date().toISOString(),sourceHashes,executedBackends},null,2)+'\n');}
