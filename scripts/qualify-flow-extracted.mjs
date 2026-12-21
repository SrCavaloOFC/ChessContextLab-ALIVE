import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {buildEnv} from './local-env.mjs';
import {digest,publicReport} from './flow-release-evidence.mjs';
const root=path.resolve(import.meta.dirname,'..'),dist=await fs.realpath(path.join(root,'dist'));
const validation=JSON.parse(await fs.readFile(path.join(dist,'FLOW-PACKAGE-VALIDATION.json'),'utf8'));
assert.equal(validation.status,'passed');
const portable=validation.extractedPortable,source=validation.extractedSource;
const exe=path.join(portable,'chess-context-lab-alive.exe');
const qualification=JSON.parse(await fs.readFile(path.join(dist,'FLOW-QUALIFICATION.json'),'utf8'));
assert.equal(await digest(exe),qualification.executableSha256);
const folder=path.join(dist,'.flow-extracted-reports');await fs.mkdir(folder,{recursive:true});
const env={...process.env,CCL_ALIVE_APP:exe,CCL_ALIVE_RESOURCES:path.join(portable,'resources'),CCL_SYZYGY_PYTHON:process.env.CCL_PYTHON,CCL_NATIVE_REPORT:'flow-extracted-native.json'};
assert.ok(env.CCL_SYZYGY_PYTHON,'Set CCL_PYTHON for independent Syzygy oracle');
const result={status:'running',version:'5.2.0',artifacts:validation.artifacts,executableSha256:await digest(exe),tests:[],startedAt:new Date().toISOString()};
async function run(file,args,options,logName){
 const chunks=[];const code=await new Promise((resolve,reject)=>{const child=spawn(file,args,{windowsHide:true,stdio:['ignore','pipe','pipe'],...options});for(const stream of [child.stdout,child.stderr])stream.on('data',d=>{chunks.push(d);process.stdout.write(d);});child.once('error',reject);child.once('exit',resolve);});
 let log=Buffer.concat(chunks).toString();for(const prefix of [root,root.replaceAll('\\','/'),source,source.replaceAll('\\','/')])log=log.replaceAll(prefix,'<qualification-source>');
 await fs.writeFile(path.join(folder,logName),log);assert.equal(code,0,logName);return log;
}
const canonical=['alive-api-integration.json','alive-integration.json','alive-syzygy.json'];const originals=new Map();for(const name of canonical)originals.set(name,await fs.readFile(path.join(root,'reports',name)));
try{
 for(const [test,report]of [['test-alive-api','alive-api-integration'],['test-alive','alive-integration'],['test-alive-syzygy','alive-syzygy'],['test-alive-native','flow-extracted-native']]){
  const log=test+'.log';await run(process.execPath,[path.join(root,'scripts',test+'.mjs')],{cwd:root,env},log);
  const r=JSON.parse(await fs.readFile(path.join(root,'reports',report+'.json'),'utf8'));assert.equal(r.status,'passed');
  if(test==='test-alive-native'){assert.equal(r.executableSha256,result.executableSha256);assert.equal(r.flow.terminalMate.landingSound,true);assert.equal(r.flow.terminalMate.resultSoundNotDuplicated,true);}
  await fs.writeFile(path.join(folder,report+'.json'),publicReport(r));
  result.tests.push({test,status:'passed',report:report+'.json',reportSha256:await digest(path.join(folder,report+'.json')),log,logSha256:await digest(path.join(folder,log))});
 }
 const rustEnv=buildEnv(root);rustEnv.CARGO_TARGET_DIR=path.join(root,'target');rustEnv.CCL_TEST_ENGINE=path.join(portable,'resources/engine/stockfish/stockfish-windows-x86-64.exe');
 const runner=path.join(root,'target/debug/ccl-alive-server-test.exe'),savedRunner=await fs.readFile(runner);
 try{
  const metadata=await run('cargo',['metadata','--no-deps','--format-version','1','--locked','--offline'],{cwd:source,env:rustEnv},'source-metadata.log');assert.equal(JSON.parse(metadata).packages.length,3);
  const log=await run('cargo',['test','-p','ccl-core','-p','ccl-alive','--locked','--offline'],{cwd:source,env:rustEnv},'source-rust-tests.log');
  const passed=[...log.matchAll(/test result: ok\. (\d+) passed;/g)].reduce((n,m)=>n+Number(m[1]),0);assert.equal(passed,70);
  await run('cargo',['test','-p','ccl-alive','local_voice_produces_pcm_and_native_word_offsets','--locked','--offline','--','--ignored'],{cwd:source,env:rustEnv},'source-native-speech.log');
  result.source={status:'passed',cargoMetadataLockedOffline:true,rustTests:passed,nativeSpeechExplicitPassed:true,scope:'Extracted source crates compiled and tested using shared cached Cargo dependencies and target; no clean-machine NSIS rebuild',logs:['source-metadata.log','source-rust-tests.log','source-native-speech.log']};
 }finally{await fs.writeFile(runner,savedRunner);}
 assert.equal(await digest(exe),result.executableSha256);result.status='passed';result.completedAt=new Date().toISOString();
}catch(e){result.status='failed';result.error=e.message;throw e;}
finally{for(const [name,bytes]of originals)await fs.writeFile(path.join(root,'reports',name),bytes);await fs.writeFile(path.join(dist,'FLOW-EXTRACTED-QUALIFICATION.json'),JSON.stringify(result,null,2)+'\n');}
console.log(JSON.stringify({status:result.status,portableTests:result.tests.length,source:result.source}));
