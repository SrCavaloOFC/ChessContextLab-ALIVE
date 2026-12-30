import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {flowHarness,root,receipt} from './flow-harness.mjs';
const h=await flowHarness('mystery-context-'),checks=[],errors=[];
const pass=s=>{checks.push(s);console.log('OK',s);};
const bank=new DatabaseSync(path.join(root,'src-alive/resources/collections/library.sqlite3'),{readOnly:true});
const profileDb=fn=>{const d=new DatabaseSync(path.join(h.profile,'data/training.sqlite3'),{readOnly:true});try{return fn(d);}finally{d.close();}};
const raw=id=>JSON.parse(profileDb(d=>d.prepare('SELECT body FROM sessions WHERE id=?').get(id).body));
const mind=(cmd,data={})=>h.api('mind',{cmd,...data});
async function reviewed(id){await mind('start',{id,profile:'eco'});for(let n=0;n<800;n++){const r=await mind('get',{id});if(r.error)throw Error(r.error);if(r.review?.complete)return r.review;await new Promise(r=>setTimeout(r,100));}throw Error('MIND review timeout');}
try{
 await h.api('prefs',{autoReview:false,pack:'silent',pieces:'entalhe',flowMotion:'off'});await h.api('settings',{threads:1,hash:32,skill:20,depth:10,multipv:2,search_ms:80});
 const catalogue=JSON.parse(await fs.readFile(path.join(root,'src-alive/resources/collections/mystery.json'),'utf8'));
 assert.equal(catalogue.schema,1);assert.equal(catalogue.cases.length,7);assert.deepEqual(new Set(catalogue.cases.map(c=>c.category)),new Set(['tactics','development','defense','coordination','advantage','patience','quiet']));
 for(const c of catalogue.cases){
  const record=bank.prepare('SELECT moves FROM records WHERE digest=?').get(c.digest);assert.ok(record);const moves=record.moves.split(/\s+/);
  const before=await h.api('study',{moves:moves.slice(0,c.decision_ply-1)});assert.equal(before.fen,c.fen);assert.equal(before.side,c.white?'white':'black');assert.ok(before.legal.length>1);
  const initial=await h.api('study',{moves:moves.slice(0,c.start_ply-1)});assert.equal(initial.side,before.side);
  await h.api('study',{fen:initial.fen,moves:moves.slice(c.start_ply-1)});
  assert.ok(c.validation.lines.every(l=>l.depth>=12));assert.equal(c.validation.engine,'Stockfish 17.1');
  if(c.category==='tactics')assert.ok(c.validation.lines.some(l=>l.mate));
  if(c.category==='defense')assert.ok(before.check);
  if(['development','quiet','patience'].includes(c.category))assert.ok(c.validation.lines.every(l=>l.mate===null));
 }
 pass('Sete referências do banco atual: FEN fixada, ambos os lados, continuação completa legal e evidência de seleção Stockfish com orçamento declarado');
 const rating=(await h.api('dashboard')).stats.rate,attempts=profileDb(d=>d.prepare('SELECT count(*) n FROM attempts').get().n),seen=new Set();let alternative;
 for(let n=0;n<160&&seen.size<7;n++){
  let g=await h.api('start',{mode:'mystery',side:n%2?'white':'black'});const stored=raw(g.id),sample=stored.source.sample;
  assert.ok(!('evidence'in g));for(const key of ['source','reveal5','category','sample','decision_ply','target_ply'])assert.equal(g[key],undefined);
  if(seen.has(sample.id)){await h.api('finish',{id:g.id,revision:g.revision});continue;}
  seen.add(sample.id);const goal=sample.ply;
  while(g.history.length<goal-1){const u=stored.source.moves[g.history.length];g=await h.api('move',{id:g.id,revision:g.revision,uci:u});}
  if(sample.category==='development'){
   const best=sample.validation.lines[0].moves[0];assert.notEqual(best,stored.source.moves[goal-1]);assert.ok(g.legal.includes(best));
   g=await h.api('move',{id:g.id,revision:g.revision,uci:best});assert.equal(raw(g.id).history[goal].origin,'stockfish');
   alternative=await h.api('finish',{id:g.id,revision:g.revision});g=alternative;assert.equal(alternative.evidence.reached,true);assert.equal(alternative.evidence.played,true);
  }else{
   g=await h.api('move',{id:g.id,revision:g.revision,uci:stored.source.moves[goal-1]});
   g=g.finished?g:await h.api('finish',{id:g.id,revision:g.revision});assert.equal(g.evidence.reached,true);
  }
  assert.equal(g.evidence.mode,'mystery');assert.match(g.evidence.why,/inconclusivo/);
 }
 assert.equal(seen.size,7);assert.ok(alternative);pass('Sorteio cobre os sete contextos sem anunciar objetivos; desvio legal passa ao motor e ainda reconhece a posição anterior à decisão');
 const review=await reviewed(alternative.id),ply=alternative.evidence.ply,entry=review.entries.find(e=>e.ply===ply);assert.ok(entry);
 const request=await mind('investigate',{id:alternative.id,ply,uci:alternative.history[ply-1].uci,hints:0});let comparison;
 for(let n=0;n<800;n++){const task=await mind('task',{token:request.token});if(task.error)throw Error(task.error);if(task.result){comparison=task.result;break;}await new Promise(r=>setTimeout(r,100));}
 assert.ok(comparison);assert.equal(comparison.verdict,'accepted');assert.ok(comparison.actual.depth>0);assert.ok(comparison.why);assert.equal(comparison.context_session,undefined);
 pass('Uma alternativa diferente da partida histórica é aceita pelos critérios MIND existentes; nenhuma tolerância universal ou nota nova é criada');
 const page=await h.page({setup:p=>p.on('pageerror',e=>errors.push(e.message))});await page.evaluate(g=>show(g),alternative);
 const analyse=page.getByRole('button',{name:'Analisar minha decisão no MIND',exact:true,includeHidden:true});await analyse.locator('xpath=..').evaluate(e=>e.open=true);await analyse.click();
 await page.waitForFunction(ply=>MindReview.state.index===ply&&MindReview.state.r?.complete,ply);
 assert.equal(await page.evaluate(()=>MindReview.state.g.id),alternative.id);assert.ok(await page.locator('#mindRetry').isEnabled());
 const game=await h.api('start',{mode:'mystery',side:'white'}),stored=raw(game.id),different=game.legal.find(u=>u!==stored.source.moves[0]);assert.ok(different);
 let diverged=await h.api('move',{id:game.id,revision:game.revision,uci:different});assert.equal(raw(game.id).history[1].origin,'stockfish');diverged=await h.api('finish',{id:diverged.id,revision:diverged.revision});assert.equal(diverged.evidence.reached,false);
 assert.equal((await h.api('dashboard')).stats.rate,rating);assert.equal(profileDb(d=>d.prepare('SELECT count(*) n FROM attempts').get().n),attempts);assert.deepEqual(errors,[]);
 pass('Resultado abre a revisão da decisão real; desvio anterior não recebe crédito histórico, sem novo rating competitivo ou tentativas de puzzle');
 await receipt('mystery-context.json',{status:'passed',checks,errors,selectionBudget:'Stockfish 17.1 depth14/700ms/MultiPV3: bounded evidence, not proof of a unique goal',alternativeVerdict:comparison.verdict});
}finally{bank.close();await h.close();}
