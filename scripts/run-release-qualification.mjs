import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {runtimeSnapshot} from './flow-harness.mjs';
import {requiredProofs} from './release-qualification-schema.mjs';
import {runRefinement} from './run-aurea-refinement.mjs';
const root=path.resolve(import.meta.dirname,'..');
export async function runRound({app,resources,channel,directory}){
  assert.ok(path.isAbsolute(directory)&&path.isAbsolute(app)&&path.isAbsolute(resources));
  const sourceHashes=await runtimeSnapshot(),executableSha256=createHash('sha256').update(await fs.readFile(app)).digest('hex');
  const checks=[],proofs=path.join(directory,'qualification-reports'),debug=path.join(directory,'debug-reports');
  await fs.mkdir(proofs,{recursive:true});await fs.mkdir(debug,{recursive:true});
  const env={...process.env,CCL_ALIVE_APP:app,CCL_ALIVE_RESOURCES:resources,CCL_EXPECTED_CHANNEL:channel,CCL_TEST_PROFILE_ROOT:path.join(directory,'isolated-profiles')};
  for(const [script,name]of requiredProofs(channel)){
    if(script==='test-channel-install')continue;
    const output=path.join(root,'reports',name);let original,log='';
    try{original=await fs.readFile(output);}catch(e){if(e.code!=='ENOENT')throw e;}
    console.log('Running '+script+' ('+channel+')');
    try{
      await new Promise((resolve,reject)=>{
        const child=spawn(process.execPath,[path.join(root,'scripts',script+'.mjs')],{cwd:root,env:{...env,CCL_NATIVE_REPORT:name},windowsHide:true,stdio:['ignore','pipe','pipe']});
        child.stdout.on('data',b=>log+=b);child.stderr.on('data',b=>log+=b);
        child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(Error(script+' failed '+code+'\n'+log.slice(-3000))));
      });
      const proof=script==='test-update-release-policy'?JSON.parse(log.trim().split(/\r?\n/).findLast(s=>s.startsWith('{'))):JSON.parse((await fs.readFile(output,'utf8')).replace(/^\ufeff/,''));
      assert.equal(proof.status,'passed');
      // Keep all eight installed/signature/approval proofs. Bind the additional
      // suites inside the hashed FLOW proof instead of bypassing those gates.
      if(script==='test-flow-motion')proof.refinement=await runRefinement({env,onLog:s=>{log+=s;process.stdout.write(s);}});
      const file=path.join(proofs,name),bytes=JSON.stringify(proof,null,2)+'\n';await fs.writeFile(file,bytes);
      checks.push({test:script,status:'passed',file:'qualification-reports/'+name,sha256:createHash('sha256').update(bytes).digest('hex'),groups:proof.checks?.length??null});
      console.log('PASS '+script);
    }finally{
      await fs.writeFile(path.join(debug,script+'.log'),log);
      if(original)await fs.writeFile(output,original);else if(script!=='test-update-release-policy')await fs.unlink(output).catch(e=>{if(e.code!=='ENOENT')throw e;});
      for(const image of ['drag-recovery-failure.json','drag-recovery-before.png','drag-recovery-rook-after.png','drag-recovery-after.png','update-ui/official.png'])await fs.copyFile(path.join(root,'reports',image),path.join(debug,image.replaceAll('/','-'))).catch(e=>{if(e.code!=='ENOENT')throw e;});
      await fs.writeFile(path.join(directory,'round-progress.json'),JSON.stringify({status:checks.length===7?'passed':'running',checks},null,2)+'\n');
    }
  }
  assert.deepEqual(await runtimeSnapshot(),sourceHashes);assert.equal(createHash('sha256').update(await fs.readFile(app)).digest('hex'),executableSha256);
  const report={status:'passed',channel,executableSha256,sourceHashes,checks,completedAt:new Date().toISOString()};
  await fs.writeFile(path.join(directory,'round.json'),JSON.stringify(report,null,2)+'\n');return report;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const report=await runRound({app:path.resolve(process.env.CCL_ALIVE_APP||'target/release/chess-context-lab-alive.exe'),resources:path.resolve(process.env.CCL_ALIVE_RESOURCES||'src-alive/resources'),channel:process.env.CCL_EXPECTED_CHANNEL||'official',directory:path.resolve(process.argv[2]||'reports/release-round')});
  console.log(JSON.stringify({status:report.status,suites:report.checks.length}));
}
