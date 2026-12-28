import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
execFileSync('git',['diff','--quiet','5c153c6','--','src-alive/resources/static','crates/alive-core/src'],{stdio:'inherit'});
import {flowHarness,receipt} from './flow-harness.mjs';
const h=await flowHarness('flow-audit-'),evidence={baseline:'5c153c6',observedAt:new Date().toISOString(),findings:[]};
const add=(id,priority,description,observed)=>{evidence.findings.push({id,priority,description,observed});console.log(id,JSON.stringify(observed));};
try {
  await h.api('prefs',{autoReview:false});await h.api('settings',{threads:1,hash:32,depth:8,skill:1,search_ms:80});
  const page=await h.page();
  await page.evaluate(()=>{window.audit=[];const original=Element.prototype.animate;Element.prototype.animate=function(frames,options){const e={kind:'animation',square:this.closest('[data-square]')?.dataset.square,start:performance.now(),duration:options?.duration};audit.push(e);const a=original.call(this,frames,options);a.finished.then(()=>e.finish=performance.now(),()=>e.cancel=performance.now());return a;};const sound=moveSound;moveSound=function(m){audit.push({kind:'sound',uci:m?.uci,at:performance.now()});return sound(m)};});
  const g=await h.api('start',{mode:'local',side:'white'});await page.evaluate(g=>show(g),g);
  const from=await page.locator('[data-square=e2]').boundingBox(),to=await page.locator('[data-square=e4]').boundingBox();
  await page.route('**/api/move',async route=>{const result=await route.fetch();await new Promise(r=>setTimeout(r,250));await route.fulfill({response:result});});
  await page.mouse.move(from.x+from.width/2,from.y+from.height/2);await page.mouse.down();await page.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:5});await page.mouse.up();
  const held=await page.evaluate(()=>{const p=document.querySelector('[data-square=e2] .piece');return {busy,history:game.history.length,transform:p?.style.transform,drag:p?.classList.contains('drag')};});
  assert.equal(held.busy,true);assert.equal(held.history,0);
  add('B','P1','Arraste legal retorna à origem enquanto aguarda o backend',held);
  await page.waitForFunction(()=>game.history.length===1&&!busy);await page.unroute('**/api/move');
  const dragged=await page.evaluate(()=>({id:game.id,revision:game.revision}));await h.api('finish',dragged);
  const a=await h.api('start',{mode:'local',side:'white'}),one=await h.api('move',{id:a.id,revision:a.revision,uci:'e2e4'}),two=await h.api('move',{id:one.id,revision:one.revision,uci:'e7e5'});
  await page.evaluate(a=>show(a),a);await page.evaluate(g=>{audit.length=0;game=g;ply=g.history.length;render('e2e4');moveSound(g.history.at(-1));},two);
  const combined=await page.evaluate(()=>({events:audit,fen:position(ply),pieces:[...board.querySelectorAll('.piece')].length}));
  add('C/F','P1','Resposta com dois meios-lances apresenta só uma animação e som do último lance antes da chegada',combined);
  await page.waitForTimeout(250);
  const replaced=await page.evaluate(()=>{const p=document.querySelector('#bottomPlayer .identity'),m=document.querySelector('#moveList button');renderPlayers();renderMoves();return {playerReplaced:p!==document.querySelector('#bottomPlayer .identity'),moveReplaced:m!==document.querySelector('#moveList button')};});
  add('D','P2','Renderização repetida substitui jogadores e histórico sem alteração de estado',replaced);
  await h.api('finish',{id:two.id,revision:two.revision});
  const overlaps=[];
  for(let i=0;i<5;i++){
    await page.evaluate(i=>pref.speed=i===4?450:180,i);
    const g=await h.api('start',{mode:'context',game_id:2,side:'white'});await page.evaluate(g=>{show(g);audit.length=0;},g);
    await page.evaluate(()=>sendMove('e2e4'));await page.waitForFunction(()=>game.history.length>=2&&!game.pending&&!busy);
    await page.waitForTimeout(520);const events=await page.evaluate(()=>audit);overlaps.push(events);
    const played=await page.evaluate(()=>({id:game.id,revision:game.revision}));await h.api('finish',played);
  }
  const cancelled=overlaps.flat().filter(e=>e.cancel);
  const simultaneous=overlaps.map(es=>{const a=es.filter(e=>e.kind==='animation');return a.length>1&&a[1].start<(a[0].finish??a[0].cancel??Infinity);});
  assert.equal(simultaneous.at(-1),true);
  add('A','P1','Resposta inicia outra apresentação sem aguardar o fim da primeira',{samples:overlaps,simultaneous,cancelled:cancelled.length,default180:'Four samples did not overlap; controlled450ms preference reproduced overlap'});
  add('E','P2','Motores de movimento separados na partida e no MIND',{source:['surface.js:animateBoard','mind.js:draw'],durations:{main:180,mind:150},runtimeMainObserved:combined.events.filter(x=>x.kind==='animation').map(x=>x.duration),mindRuntimeReproduction:'pending; source establishes separate code paths, not visual failure'});
  add('G','P2','Ritmo configurável ausente; hipótese de estilos apenas decorativos foi descartada',{source:'crates/alive-core/src/chess.rs:397 bot_reply already selects legal MultiPV candidates with style weights, level loss budgets and clock-aware engine budget',dialogue:'experience.js:updateGameTools has opening greeting, persisted duel count, check and capture observations; frequency control absent',runtime:'No strength or repetition conclusion from these context games; style validation still required'});
  evidence.status='audit-recorded';await receipt('flow-baseline-audit.json',evidence);
}finally{await h.close();}
