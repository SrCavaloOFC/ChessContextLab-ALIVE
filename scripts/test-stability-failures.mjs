import assert from 'node:assert/strict';
import {flowHarness,receipt} from './flow-harness.mjs';
const h=await flowHarness('stability-'),checks=[];
async function check(name,run){try{await run();checks.push({name,status:'passed'});console.log('OK',name);}catch(e){checks.push({name,status:'failed',error:e.message});console.log('FAIL',name,e.message);}}
try{
 await h.api('prefs',{autoReview:false});const page=await h.page();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await h.api('settings',{threads:1,hash:32,skill:8,depth:8,search_ms:80});
 for(const action of ['move','peek','resign','start']){
  let g=await h.api('start',{mode:action==='peek'?'blindgame':'local',side:'white'});await page.evaluate(g=>show(g),g);await page.evaluate(()=>mainMotion.wait());
  if(action==='start'){g=await h.api('finish',{id:g.id,revision:g.revision});await page.evaluate(g=>show(g),g);}
  let submitted=0;await page.route('**/api/'+action,async route=>{submitted++;await route.fetch();await route.abort('failed');});
  await page.evaluate(async action=>{if(action==='move')await sendMove('e2e4');else await act(action,action==='start'?{mode:'local',side:'white'}:{});},action);
  await page.unroute('**/api/'+action);
  const actual=action==='start'?(await h.api('dashboard')).active:await h.api('state?id='+g.id);
  const state=await h.api('state?id='+actual.id);
  await check('Resposta perdida após '+action+' não perde o estado confirmado',async()=>{assert.equal(submitted,1,'Never automatically repeat a mutating request');const ui=await page.evaluate(()=>({id:game?.id,revision:game?.revision,count:game?.history.length,aids:game?.aids,finished:game?.finished,busy}));assert.equal(ui.busy,false);assert.equal(ui.id,state.id);assert.equal(ui.revision,state.revision);assert.equal(ui.count,state.history.length);assert.equal(ui.aids,state.aids);assert.equal(ui.finished,state.finished);});
  if(!state.finished)await h.api('finish',{id:state.id,revision:state.revision});
 }
 const g=await h.api('start',{mode:'local',side:'white'});await page.evaluate(g=>show(g),g);
 await page.route('**/api/move',r=>r.fulfill({status:503,contentType:'text/html',body:'<html>Unavailable</html>'}));await page.evaluate(()=>sendMove('e2e4'));await page.unroute('**/api/move');
 await check('Falha HTML apresenta mensagem compreensível e mantém o histórico',async()=>{assert.match(await page.locator('#toast').textContent(),/servidor|comunicação|resposta/i);assert.equal(await page.evaluate(()=>busy),false);assert.equal((await h.api('state?id='+g.id)).history.length,0);});await h.api('finish',{id:g.id,revision:g.revision});
 let g2=await h.api('start',{mode:'local',side:'white'});await page.evaluate(g=>show(g),g2);await page.route('**/api/move',r=>r.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:'Lance recusado no teste'})}));await page.evaluate(()=>sendMove('e2e4'));await page.unroute('**/api/move');
 await check('Rejeição JSON preserva o motivo e não executa o lance',async()=>{assert.match(await page.locator('#toast').textContent(),/Lance recusado no teste/);assert.equal((await h.api('state?id='+g2.id)).history.length,0);assert.equal(await page.evaluate(()=>busy),false);});
 await page.route('**/api/move',async r=>{await r.fetch();await r.abort('failed');});await page.route('**/api/state?*',r=>r.abort('failed'));await page.evaluate(()=>sendMove('e2e4'));await page.unroute('**/api/move');await page.unroute('**/api/state?*');
 await check('Falha também na recuperação libera controles e retorno da conexão não duplica lance',async()=>{assert.equal(await page.evaluate(()=>busy),false);assert.equal((await h.api('state?id='+g2.id)).history.length,1);await page.evaluate(()=>sendMove('e2e4'));assert.equal(await page.evaluate(()=>game.history.length),1);assert.equal((await h.api('state?id='+g2.id)).history.length,1);});g2=await h.api('state?id='+g2.id);await h.api('finish',{id:g2.id,revision:g2.revision});
 g2=await h.api('start',{mode:'bot',bot:0,side:'white'});await page.evaluate(g=>show(g),g2);let botRequests=0;await page.route('**/api/move',async r=>{botRequests++;await r.fetch();await r.abort('failed');});await page.evaluate(()=>sendMove('e2e4'));await page.unroute('**/api/move');await page.waitForFunction(()=>game.history.length===2&&!game.pending&&!busy);
 await check('Resposta perdida contra bot retoma acompanhamento sem repetir lance humano',async()=>{assert.equal(botRequests,1);assert.equal(await page.evaluate(()=>game.history[0].uci),'e2e4');assert.equal((await h.api('state?id='+g2.id)).history.length,2);});g2=await h.api('state?id='+g2.id);await h.api('finish',{id:g2.id,revision:g2.revision});
 await page.evaluate(()=>go('home'));await page.waitForSelector('#spot5 .miniBoard5');await page.evaluate(()=>{document.querySelector('#toast').hidden=true;});
 let release,started;const gate=new Promise(r=>release=r),ready=new Promise(r=>started=r);
 await page.route('**/api/experience',async route=>{if(route.request().postDataJSON()?.cmd!=='spot')return route.continue();started();await gate;await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Destaque indisponível no teste'})});});
 await page.evaluate(()=>{window.pendingSpot=spot5();});await ready;await page.evaluate(()=>go('play'));release();const result=await page.evaluate(()=>pendingSpot.then(()=>({ok:true}),e=>({ok:false,error:e.message})));await page.waitForTimeout(50);await page.unroute('**/api/experience');
 await check('Falha tardia do destaque não interrompe outra página',async()=>{assert.equal(result.ok,true,JSON.stringify(result));assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>scene),'play');assert.equal(await page.locator('#toast').isVisible(),false);});
 await page.route('**/api/experience',async route=>{if(route.request().postDataJSON()?.cmd!=='spot')return route.continue();await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Destaque temporariamente indisponível'})});});await page.evaluate(()=>go('home'));await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Destaque temporariamente'));
 await check('Falha do destaque atual informa o erro e mantém navegação utilizável',async()=>{assert.equal(await page.evaluate(()=>scene),'home');const explore=page.locator(await page.locator('body[data-aurea]').count()?'.aureaArchive [data-go=universe]':'#spot5 [data-go=universe]').first();assert.equal(await explore.isVisible(),true);await explore.click();await page.waitForFunction(()=>scene==='universe');assert.deepEqual(errors,[]);});await page.unroute('**/api/experience');
 const failed=checks.filter(x=>x.status==='failed');await receipt(process.env.CCL_STABILITY_REPORT||'stability-failures.json',{status:failed.length?'failed':'passed',checks});assert.equal(failed.length,0,failed.length+' stability failures');
}finally{await h.close();}
