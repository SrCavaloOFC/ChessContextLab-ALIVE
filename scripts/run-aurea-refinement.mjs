import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
const root=path.resolve(import.meta.dirname,'..');
export const refinementSuites=new Map([
 ['test-piece-skins','piece-skins.json'],
 ['test-review-classifications','review-classifications.json'],
 ['test-analysis-coach','analysis-coach.json'],
 ['test-board-skins','board-skins.json'],
 ['test-entalhe-pilot','entalhe-pilot.json'],['test-table-personalization','table-personalization.json'],
 ['test-table-motion-preview','table-motion-preview.json'],['test-context-exercise','context-exercise.json'],['test-mystery-context','mystery-context.json'],['test-puzzle-retry','puzzle-retry.json'],['test-puzzle-coach','puzzle-coach.json'],['test-sound-packs','sound-packs.json'],['test-audio-rhythm-rating','audio-rhythm-rating.json']
]);
export async function runRefinement({env=process.env,onLog=s=>process.stdout.write(s)}={}){
 const proofs=[];
 for(const [script,name]of refinementSuites){
  const file=path.join(root,'reports',name);let original;
  try{original=await fs.readFile(file);}catch(e){if(e.code!=='ENOENT')throw e;}
  onLog('Running refinement '+script+'\n');
  try{
   await new Promise((resolve,reject)=>{const c=spawn(process.execPath,[path.join(root,'scripts',script+'.mjs')],{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe']});c.stdout.on('data',b=>onLog(String(b)));c.stderr.on('data',b=>onLog(String(b)));c.once('error',reject);c.once('exit',code=>code===0?resolve():reject(Error(script+' failed '+code)));});
   const proof=JSON.parse(await fs.readFile(file,'utf8'));assert.equal(proof.status,'passed');proofs.push({test:script,...proof});
  }finally{if(original)await fs.writeFile(file,original);else await fs.unlink(file).catch(e=>{if(e.code!=='ENOENT')throw e;});}
 }
 return {status:'passed',proofs};
}
