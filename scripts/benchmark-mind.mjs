import crypto from 'node:crypto';
import {testProfile} from './test-profile.mjs';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import fs from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');const python=process.env.CCL_PYTHON||'python';
const fixture=spawnSync(python,[path.join(root,'scripts/mind-benchmark-fixtures.py')],{encoding:'utf8',windowsHide:true});assert.equal(fixture.status,0,fixture.stderr);const games=JSON.parse(fixture.stdout);
const profile=await testProfile(root,'mind-benchmark-');const exe=process.env.CCL_ALIVE_APP||path.join(root,'target/release/chess-context-lab-alive.exe');const child=spawn(exe,['--server-test','--data-dir',profile,'--resources',path.join(root,'src-alive/resources')],{windowsHide:true,stdio:['pipe','pipe','pipe']});child.stderr.on('data',b=>process.stderr.write(b));
const port=await new Promise((resolve,reject)=>{createInterface({input:child.stdout}).once('line',resolve);child.once('exit',v=>reject(Error('Exited '+v)))});const base=`http://127.0.0.1:${port}`;
async function api(cmd,data={}){const r=await fetch(base+'/api/mind',{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify({cmd,...data})});const d=await r.json();if(!r.ok)throw Error(d.error);return d}
function processUsage(){const r=spawnSync('powershell',['-NoProfile','-Command',`Get-Process -Id ${child.pid} | Select-Object CPU,WorkingSet64,PeakWorkingSet64 | ConvertTo-Json -Compress`],{encoding:'utf8',windowsHide:true});return r.status?null:JSON.parse(r.stdout)}
const version=JSON.parse(await fs.readFile(path.join(root,'src-alive/tauri.conf.json'),'utf8')).version;
const executableSha256=crypto.createHash('sha256').update(await fs.readFile(exe)).digest('hex');
const samples=[];
try{for(const game of games.games){const {id}=await api('import',{pgn:game.pgn});const before=processUsage(),start=performance.now();await api('start',{id,profile:'eco',force:true});let first=null,last;let maxResponse=0;while(performance.now()-start<180000){const t=performance.now();const d=await api('get',{id});maxResponse=Math.max(maxResponse,performance.now()-t);if(d.error)throw Error(d.error);if(d.review?.entries.length&&first===null)first=performance.now()-start;if(d.review?.complete){last=d.review;break}await new Promise(r=>setTimeout(r,100))}assert.ok(last?.complete);assert.equal(last.entries.length,game.plies);const after=processUsage();const sample={plies:game.plies,firstEvidenceMs:first,totalMs:performance.now()-start,maxPollingResponseMs:maxResponse,cpuSeconds:after&&before?after.CPU-before.CPU:null,workingSetBytes:after?.WorkingSet64,peakWorkingSetBytes:after?.PeakWorkingSet64,profile:'eco',forcedReanalysis:true};samples.push(sample);console.log(JSON.stringify(sample));await fs.writeFile(path.join(root,'reports','mind-performance.json'),JSON.stringify({status:'running',source:games.source,seed:games.seed,samples},null,2));}
 await fs.writeFile(path.join(root,'reports','mind-performance.json'),JSON.stringify({status:'passed',version,executableSha256,rules:'mind-evidence-7',source:games.source,seed:games.seed,samples,profileVolume:path.parse(await fs.realpath(profile)).root,concurrentWork:process.env.CCL_BENCHMARK_CONTEXT||'not recorded',notes:'One run per size, synthetic game, local CPU only. CPU time is backend process time; Stockfish child CPU and GPU/FPS/TTS are not measured. Other concurrent work must be recorded separately.',timestamp:new Date().toISOString()},null,2));
}finally{child.stdin.end('quit\n');await new Promise(r=>{child.once('exit',r);setTimeout(()=>{child.kill();r()},4000).unref()})}
