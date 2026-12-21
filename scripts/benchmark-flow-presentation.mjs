import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {flowHarness,receipt,root} from './flow-harness.mjs';
const h=await flowHarness('flow-pacing-'),results=[];
const cache=new Map();function baselineFile(name){if(!cache.has(name))cache.set(name,execFileSync('git',['show','5c153c6:src-alive/resources/static/'+name],{cwd:root,maxBuffer:8*1024*1024}));return cache.get(name);}
try{
 await h.api('prefs',{autoReview:false});let g=await h.api('start',{mode:'local',side:'white'});g=await h.api('finish',{id:g.id,revision:g.revision});
 const line=Array.from({length:100},()=>['g1f3','g8f6','f3g1','f6g8']).flat(),data=await h.api('study',{moves:line});assert.equal(data.history.length,400);
 for(const baseline of [true,false]){
   const page=await h.page({setup:baseline?async p=>{await p.route(h.base+'/**',async route=>{const url=new URL(route.request().url()),name=url.pathname==='/'?'index.html':url.pathname.startsWith('/static/')?url.pathname.slice(8):'';if(name&&/\.(html|js|css)$/.test(name)){await route.fulfill({status:200,contentType:name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html',body:baselineFile(name)});}else await route.continue();});}:undefined});
   const errors=[];page.on('pageerror',e=>errors.push(e.stack));const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');
   await page.evaluate(({g,data})=>{pref.mute=true;pref.motion=true;pref.speed=110;pref.flowMotion='custom';show({...g,history:data.history,review:null,progress:null});jump(0);},{g,data});
   await page.waitForTimeout(250);const before=(await cdp.send('Performance.getMetrics')).metrics;
   const measured=await page.evaluate(async()=>{
     const pending=new Set(),original=Element.prototype.animate;let animationCount=0,added=0,removed=0;
     Element.prototype.animate=function(...args){const a=original.apply(this,args);pending.add(a);animationCount++;a.finished.catch(()=>{}).finally(()=>pending.delete(a));return a;};
     const observer=new MutationObserver(ms=>{for(const m of ms){added+=m.addedNodes.length;removed+=m.removedNodes.length;}});observer.observe(document.querySelector('main'),{childList:true,subtree:true});
     const identities=[...board.querySelectorAll('[data-square]')],frames=[],renders=[];let running=true,last;
     const sample=t=>{if(last!==undefined)frames.push(t-last);last=t;if(running)requestAnimationFrame(sample);};requestAnimationFrame(sample);
     const started=performance.now();
     for(let i=1;i<=400;i++){
       if(i===121){running=false;pref.motion=false;}
       const at=performance.now();ply=i;render(moves()[i-1].uci);renders.push(performance.now()-at);
       if(typeof mainMotion!=='undefined')await mainMotion.wait();
       await Promise.allSettled([...pending].map(a=>a.finished));
     }
     running=false;observer.disconnect();Element.prototype.animate=original;
     const percentile=(a,n)=>[...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*n))]||0;
     return {elapsedMs:performance.now()-started,moves:400,animatedMoves:120,animationCount,domAdded:added,domRemoved:removed,renderMeanMs:renders.reduce((a,b)=>a+b,0)/renders.length,renderP95Ms:percentile(renders,.95),frameIntervals:{samples:frames.length,meanMs:frames.reduce((a,b)=>a+b,0)/frames.length,p95Ms:percentile(frames,.95),over25ms:frames.filter(x=>x>25).length},stableCells:identities.every(c=>c===board.querySelector('[data-square="'+c.dataset.square+'"]')),pieces:board.querySelectorAll('.piece').length,cells:board.querySelectorAll('[data-square]').length,pendingAnimations:pending.size};
   });
   const after=(await cdp.send('Performance.getMetrics')).metrics,metrics={};for(const name of ['JSHeapUsedSize','Nodes','LayoutCount','RecalcStyleCount','TaskDuration'])metrics[name]={before:before.find(x=>x.name===name)?.value,after:after.find(x=>x.name===name)?.value};
   assert.equal(measured.stableCells,true);assert.equal(measured.pieces,32);assert.equal(measured.cells,64);assert.equal(measured.pendingAnimations,0);assert.deepEqual(errors,[]);results.push({frontend:baseline?'MIND5.1.1@5c153c6':'FLOW working tree',measured,metrics});console.log(JSON.stringify(results.at(-1)));await page.close();
 }
 assert.ok(results[1].measured.domAdded<results[0].measured.domAdded);
 await receipt('flow-presentation-benchmark.json',{status:'passed',results,scope:'Frontend snapshots on identical current Rust backend, Chrome headless Windows, 120 animated + 280 instant legal plies. RAF intervals are measured callback pacing, not a display refresh guarantee. JS heap is browser metric without forced GC. GPU use and full native RSS not measured here.'});
}finally{await h.close();}
