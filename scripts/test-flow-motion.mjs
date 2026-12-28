import assert from 'node:assert/strict';
import {flowHarness,receipt} from './flow-harness.mjs';
const h=await flowHarness('flow-motion-'),checks=[];const pass=(label,detail)=>{checks.push({label,detail});console.log('OK',label)};
try{
 await h.api('prefs',{autoReview:false});const page=await h.page(),errors=[];page.on('pageerror',e=>errors.push(e.stack));
 await page.evaluate(()=>{window.flowEvents=[];for(const type of ['start','land','cancel'])addEventListener('flow:'+type,e=>flowEvents.push({type,...e.detail,time:performance.now()}));const old=moveSound;moveSound=function(m){flowEvents.push({type:'sound',uci:m?.uci,time:performance.now()});return old(m)};pref.speed=180;});
 let g=await h.api('start',{mode:'local',side:'white'});await page.evaluate(g=>show(g),g);await page.evaluate(()=>mainMotion.wait());
 await page.evaluate(()=>{window.cellIdentity=[...board.querySelectorAll('[data-square]')];window.dragIdentity=prevTokens.e2;flowEvents.length=0;});
 await page.route('**/api/move',async route=>{const response=await route.fetch();await new Promise(r=>setTimeout(r,250));await route.fulfill({response});});
 async function drag(from,to){const a=await page.locator(`[data-square=${from}]`).boundingBox(),b=await page.locator(`[data-square=${to}]`).boundingBox();await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:5});await page.mouse.up();}
 await drag('e2','e4');const held=await page.evaluate(()=>({busy,transform:dragIdentity.style.transform,held:dragIdentity.classList.contains('drag')}));assert.ok(held.busy&&held.transform&&held.held);pass('Arraste válido permanece na posição solta durante resposta HTTP',held);
 await page.waitForFunction(()=>game.history.length===1&&!busy&&!mainMotion.busy);assert.equal(await page.evaluate(()=>prevTokens.e4===dragIdentity),true);await page.unroute('**/api/move');
 pass('Peça arrastada mantém identidade SVG após chegada');
 await drag('e7','e4');await page.waitForTimeout(230);assert.equal(await page.evaluate(()=>game.history.length),1);assert.equal(await page.evaluate(()=>prevTokens.e7.style.transform),'');pass('Arraste ilegal retorna sem alterar histórico');
 g=await page.evaluate(()=>game);await h.api('finish',{id:g.id,revision:g.revision});
 let terminal=await h.api('start',{mode:'local',side:'white'});for(const uci of ['f2f3','e7e5','g2g4'])terminal=await h.api('move',{id:terminal.id,revision:terminal.revision,uci});await page.evaluate(g=>show(g),terminal);await page.evaluate(()=>mainMotion.wait());const mate=await h.api('move',{id:terminal.id,revision:terminal.revision,uci:'d8h4'});assert.equal(mate.finished,true);
 await page.evaluate(g=>{flowEvents.length=0;game=g;ply=g.history.length;render(g.history.at(-1).uci);},mate);await page.evaluate(()=>mainMotion.wait());const terminalSounds=await page.evaluate(()=>flowEvents.filter(e=>e.type==='sound'));assert.equal(terminalSounds.length,1,'A real move ending the game must still emit its landing sound');assert.equal(terminalSounds[0].uci,'d8h4');const duplicateResult=await page.evaluate(async()=>{const prior=tone;let results=0;tone=(name,...args)=>{if(['win','loss','draw'].includes(name))results++;return prior(name,...args);};game.local=false;endSound();await Promise.resolve();tone=prior;return results;});assert.equal(duplicateResult,0);pass('Último lance real mantém som de mate na chegada, sem sobrepor som de resultado');
 const template=g;let serial=0;
 async function present(fen,line,{combine=true,reverse=false}={}){
   const result=await h.api('study',{fen,moves:line});const initial={...template,id:'flow-fixture-'+(++serial),revision:1,initial:fen,history:[],legal:[],finished:false,pending:false,clock:null,mode:'local',side:'white',source:{White:'Brancas',Black:'Negras'},names:{White:'Brancas',Black:'Negras'}};
   await page.evaluate(g=>show(g),initial);await page.evaluate(()=>mainMotion.wait());await page.evaluate(()=>{flowEvents.length=0;pref.speed=180;});
   await page.evaluate(({initial,result})=>{game={...initial,history:result.history,legal:result.legal};ply=game.history.length;render(game.history[0]?.uci);},{initial,result});
   await page.evaluate(()=>mainMotion.wait());const observed=await page.evaluate(()=>({events:flowEvents,layout:prevSet,count:board.querySelectorAll('.piece').length,cells:board.querySelectorAll('[data-square]').length}));
   assert.equal(observed.cells,64);assert.equal(observed.count,Object.keys(observed.layout).length);assert.equal(await page.evaluate(()=>board.querySelectorAll('.ghost5').length),0);
   if(reverse){await page.evaluate(()=>jump(0));await page.evaluate(()=>mainMotion.wait());assert.deepEqual(await page.evaluate(()=>prevSet),await page.evaluate(fen=>parseFen(fen),fen));}
   return {result,observed};
 }
 const start='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
 const combined=await present(start,['e2e4','e7e5']);const events=combined.observed.events;
 assert.deepEqual(events.filter(e=>e.type==='start').map(e=>e.uci),['e2e4','e7e5']);assert.deepEqual(events.filter(e=>e.type==='sound').map(e=>e.uci),['e2e4','e7e5']);
 const firstLand=events.find(e=>e.type==='land'),secondStart=events.filter(e=>e.type==='start')[1];assert.ok(firstLand.time<=secondStart.time);
 for(const sound of events.filter(e=>e.type==='sound')){const land=events.find(e=>e.type==='land'&&e.uci===sound.uci);assert.ok(sound.time>=land.at&&sound.time-land.at<30);}
 pass('Resposta de dois lances: ordem, barreira real de chegada e um som por lance',events);
 for(const [label,fen,line] of [
  ['Captura','4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1',['e4d5']],
  ['Roque curto','r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1',['e1g1']],
  ['Roque longo','r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1',['e1c1']],
  ['En passant','4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',['e5d6']],
  ['Promoção','7k/P7/8/8/8/8/8/7K w - - 0 1',['a7a8q']],
  ['Xeque','4k3/8/8/8/8/8/3R4/4K3 w - - 0 1',['d2e2']],
  ['Xeque-mate',start,['f2f3','e7e5','g2g4','d8h4']],
 ]){const {observed}=await present(fen,line,{reverse:true});assert.equal(observed.events.filter(e=>e.type==='land').length,line.length);pass(label+' legal, sem peças duplicadas, reversão íntegra');}
 await present(start,['e2e4']);await page.evaluate(()=>{pref.speed=450;flowEvents.length=0;jump(0);jump(1);flipped=!flipped;renderBoard();});await page.evaluate(()=>mainMotion.wait());assert.equal(await page.evaluate(()=>mainMotion.animations.size),0);assert.equal(await page.evaluate(()=>Object.keys(prevSet).length),32);pass('Navegação rápida e rotação cancelam animações obsoletas');
 assert.equal(await page.evaluate(()=>cellIdentity.every(c=>surface.get(c.dataset.square)===c)),true);pass('64 casas preservam identidade após todas as posições');
 await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.evaluate(()=>speed()),0);await page.emulateMedia({reducedMotion:'no-preference'});pass('Preferência de movimento reduzido respeitada');
 assert.deepEqual(errors,[]);await receipt('flow-motion-integration.json',{status:'passed',checks,errors,nativeWebView2Tested:false});
}finally{await h.close();}
