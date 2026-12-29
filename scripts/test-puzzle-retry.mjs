import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import path from 'node:path';import {randomUUID} from 'node:crypto';import {DatabaseSync} from 'node:sqlite';
import {flowHarness,root,receipt} from './flow-harness.mjs';
const h=await flowHarness('puzzle-retry-'),checks=[],errors=[],timings={};
const pass=s=>{checks.push(s);console.log('OK',s);};
const db=fn=>{const c=new DatabaseSync(path.join(h.profile,'data/training.sqlite3'));c.exec('PRAGMA busy_timeout=5000');try{return fn(c);}finally{c.close();}};
const bank=new DatabaseSync(path.join(h.profile,'data/tactics.sqlite3'),{readOnly:true});
const puzzle=id=>bank.prepare('SELECT * FROM puzzles WHERE id=?').get(id);
const raw=()=>db(c=>JSON.parse(c.prepare("SELECT payload FROM kv WHERE key='attempt'").get().payload));
const rows=()=>db(c=>c.prepare('SELECT * FROM attempts ORDER BY id').all());
const cmd=(action,a,more={})=>h.api('tactic/'+action,{token:a.token,revision:a.revision||0,...more});
async function seed(pid,mode='free'){
 const p=puzzle(pid);assert.ok(p);const a={pid,token:randomUUID().replaceAll('-','').slice(0,16),revision:0,mode,day:'',line:p.line.split(' '),done:[],hints:0,eligible:mode==='rated',result:null,start:Date.now()/1000,deadline:null,series:null,session:null};
 db(c=>c.prepare("INSERT INTO kv(key,payload) VALUES('attempt',?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload").run(JSON.stringify(a)));return h.api('tactic/state',{});
}
async function nonMate(a){for(const u of [...a.legal].sort((x,y)=>y.length-x.length)){const r=await h.api('study',{fen:a.current,moves:[u]});if(!r.history[0].san.endsWith('#'))return u;}throw Error('Fixture has no legal non-mating move');}
let page;
async function clickMove(u){
 await page.waitForFunction(()=>canPlay());const revision=await page.evaluate(()=>attempt.revision||0);
 for(const sq of [u.slice(0,2),u.slice(2,4)])await page.locator('#chessboard [data-square='+sq+']').click();
 if(u.length===5){await page.waitForFunction(()=>document.querySelector('#promotionModal').open);await page.getByRole('button',{name:await page.evaluate(t=>names[t],u[4]),exact:true}).click();}
 await page.waitForFunction(rev=>!busy&&(attempt.revision||0)>rev,revision);await page.evaluate(async()=>{await mainMotion.wait();if(typeof PuzzleCoach!=='undefined')await PuzzleCoach.wait();});
}
try{
 await h.api('prefs',{autoReview:false,pack:'silent',pieces:'entalhe',autoqueen:false,spaced:true});await h.api('settings',{threads:1,hash:32,skill:20,depth:16,multipv:2,search_ms:400});
 let a=await seed('02GOZ','rated'),first=a;const bad=await nonMate(a),before=rows().length;
 let t=performance.now();a=await cmd('move',a,{uci:bad});timings.exactMateRuleMs=performance.now()-t;
 assert.equal(a.result,null);assert.equal(a.gradedResult,'wrong');assert.equal(a.token,first.token);assert.equal(a.current,first.current);assert.deepEqual(a.done,[]);assert.ok(a.legal.length);assert.equal(a.feedback.verdict,'inferior');assert.match(a.feedback.why,/mate|empate|resposta/);assert.equal(a.feedback.source,'legal_board');assert.equal(rows().length,before+1);assert.ok(a.delta<0);assert.equal(a.assisted,true);
 const graded=rows().at(-1),rating=a.ratingAfter;t=performance.now();a=await cmd('move',a,{uci:bad});timings.cachedFeedbackMs=performance.now()-t;assert.equal(a.feedback.cached,true);assert.deepEqual(rows().at(-1),graded);assert.equal(rows().length,before+1);
 a=await cmd('move',a,{uci:puzzle('02GOZ').line.split(' ')[0]});assert.equal(a.result,'solved');assert.equal(a.gradedResult,'wrong');assert.equal(a.ratingAfter,rating);assert.equal(rows().length,before+1);assert.equal(rows().at(-1).result,'wrong');
 pass('Mate em um tem explicação verificável sem busca; erro mantém o problema aberto, repetições usam cache e a primeira pontuação é preservada uma única vez');
 a=await seed('03IcO');const solution=puzzle(a.pid).line.split(' ');a=await cmd('move',a,{uci:solution[0]});assert.deepEqual(a.done,solution.slice(0,2));const progress=structuredClone(a),wrong=await nonMate(a),count=rows().length;
 a=await cmd('move',a,{uci:wrong});assert.equal(a.result,null);assert.deepEqual(a.done,progress.done);assert.equal(a.current,progress.current);assert.equal(a.token,progress.token);assert.equal(rows().length,count+1);assert.equal(a.feedback.reference?.moves,undefined);
 await assert.rejects(()=>cmd('move',progress,{uci:wrong}),/posição mudou/);const restored=await h.api('tactic/state',{});assert.deepEqual(restored.done,progress.done);assert.equal(restored.current,progress.current);
 a=await cmd('move',restored,{uci:solution[2]});assert.equal(a.result,'solved');assert.deepEqual(a.done,solution);assert.equal(rows().length,count+1);
 pass('Primeiro lance e resposta aceitos sobrevivem ao erro no segundo; estado salvo e revisão rejeitam respostas antigas sem voltar ao início');
 // Simulate a saved 6.1.1 wrong attempt: its original scoring row already exists.
 const legacy=raw();legacy.result='wrong';legacy.done=solution.slice(0,2);delete legacy.gradedResult;delete legacy.revision;delete legacy.feedback;delete legacy.feedbackKey;
 db(c=>c.prepare("UPDATE kv SET payload=? WHERE key='attempt'").run(JSON.stringify(legacy)));
 page=await h.page({setup:p=>p.on('pageerror',e=>errors.push(e.message))});await page.evaluate(()=>go('puzzles'));await page.getByRole('button',{name:'Continuar problema',exact:true}).click();
 assert.equal(await page.locator('#advance').count(),0);assert.match(await page.locator('#retryPuzzle').textContent(),/Continuar desta posição/);const recorded=rows().length;await page.click('#retryPuzzle');await page.waitForFunction(()=>!busy&&attempt.result===null);
 assert.deepEqual(await page.evaluate(()=>attempt.done),progress.done);assert.equal(await page.evaluate(()=>game.initial),progress.current);assert.equal(rows().length,recorded);await clickMove(solution[2]);assert.equal(await page.evaluate(()=>attempt.result),'solved');
 pass('Tentativa antiga encerrada como errada pode continuar da posição salva, preservando o prefixo e sem registrar nova penalidade');
 a=await seed('08hQ1');await page.evaluate(a=>{displayAttempt(a);puzzleRequest={mode:'free',auto:true};},a);const promotionLine=puzzle(a.pid).line.split(' ');await clickMove(promotionLine[0]);const partial=await page.evaluate(()=>({token:attempt.token,done:attempt.done,fen:game.initial}));assert.equal(partial.done.length,2);
 const wrongPromotion=promotionLine[2].slice(0,4)+'b';await page.waitForFunction(()=>canPlay());const from=wrongPromotion.slice(0,2),to=wrongPromotion.slice(2,4);await page.locator('#chessboard [data-square='+from+']').hover();await page.mouse.down();await page.waitForFunction(s=>drag?.from===s,from);const rect=await page.locator('#chessboard [data-square='+to+']').boundingBox();await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2,{steps:5});await page.mouse.up();await page.waitForFunction(()=>document.querySelector('#promotionModal').open);await page.getByRole('button',{name:'Bispo',exact:true}).click();
 await page.waitForFunction(s=>{const el=mainMotion.tokens[s],c=surface.get(s);if(!el||busy||el.classList.contains('drag')||el.style.transform)return false;const x=el.getBoundingClientRect(),r=c.getBoundingClientRect();return Math.abs(x.x+x.width/2-r.x-r.width/2)<1&&Math.abs(x.y+x.height/2-r.y-r.height/2)<1;},from);
 await page.evaluate(()=>PuzzleCoach.wait());assert.equal(await page.evaluate(()=>attempt.token),partial.token);assert.deepEqual(await page.evaluate(()=>attempt.done),partial.done);assert.equal(await page.evaluate(()=>game.initial),partial.fen);assert.equal(await page.locator('#advance').count(),0);assert.equal(await page.locator('#chessboard [data-square=f7] .piece').count(),0);assert.match(await page.locator('#puzzleNote').textContent(),/mate|resposta/);
 await page.waitForTimeout(1400);assert.equal(await page.evaluate(()=>attempt.token),partial.token);assert.equal(await page.locator('#advance').count(),0);assert.equal(await page.evaluate(()=>canPlay()),true);
 await fs.mkdir(path.join(root,'reports/puzzle-retry'),{recursive:true});await page.screenshot({path:path.join(root,'reports/puzzle-retry/partial-promotion-feedback.png'),fullPage:true});await page.click('#hint');await page.waitForFunction(()=>!busy&&document.querySelector('#puzzleNote').textContent.includes('Dica'));assert.deepEqual(await page.evaluate(()=>attempt.done),partial.done);assert.equal(await page.locator('#advance').count(),0);
 await page.evaluate(()=>{puzzleRequest.auto=false;});const rookMate=promotionLine[2].slice(0,4)+'r';assert.match((await h.api('study',{fen:partial.fen,moves:[rookMate]})).history[0].san,/#$/);await clickMove(rookMate);assert.equal(await page.evaluate(()=>attempt.result),'solved');assert.deepEqual((await page.evaluate(()=>attempt.done)).slice(0,2),partial.done);
 pass('Promoção inadequada no segundo lance retorna o mesmo peão, mantém a primeira combinação e não avança mesmo com automático ligado; mate equivalente por torre é aceito');
 a=await seed('03IcO');await page.evaluate(a=>displayAttempt(a),a);let submissions=0;
 await page.route('**/api/tactic/move',async route=>{submissions++;await route.fetch();await route.fulfill({status:503,contentType:'application/json',body:'{"error":"Resposta perdida depois da confirmação"}'});});
 await clickMove(solution[0]);await page.unroute('**/api/tactic/move');assert.equal(submissions,1);assert.deepEqual(await page.evaluate(()=>attempt.done),solution.slice(0,2));assert.equal(await page.locator('#advance').count(),0);await clickMove(solution[2]);
 pass('Resposta HTTP perdida recupera os dois meios-lances confirmados sem repetir a requisição de jogada');
 const imported=await h.api('mind',{cmd:'import',pgn:'[Event "Decision retry fixture"]\n1. f3 e5 2. g4 Qh4# 0-1'});const original=await h.api('state?id='+imported.id),fen=original.history[2].fen;
 const drill=db(c=>Number(c.prepare('INSERT INTO drills(game,ply,fen,best,depth,engine) VALUES(?,?,?,?,?,?)').run(imported.id,4,fen,'d8h4',16,'Fixture reference').lastInsertRowid));
 await page.evaluate(id=>decisionPage(id),drill);await page.waitForFunction(()=>game?.aux==='task'&&canPlay());const context=await page.evaluate(()=>({token:task.token,fen:game.initial,legal:game.legal}));
 let contextPosts=0;await page.route('**/api/experience',async route=>{if(route.request().postDataJSON().cmd!=='judge')return route.continue();contextPosts++;await route.fetch();await route.fulfill({status:503,contentType:'application/json',body:'{"error":"Resposta contextual perdida após a confirmação"}'});});
 await page.evaluate(()=>sendMove('b8c6'));await page.unroute('**/api/experience');assert.equal(contextPosts,1);assert.equal(await page.evaluate(()=>game.initial),context.fen);assert.equal(await page.evaluate(()=>canPlay()),true);
 t=performance.now();await page.evaluate(()=>sendMove('b8c6'));timings.contextFeedbackMs=performance.now()-t;
 assert.equal(await page.evaluate(()=>task.token),context.token);assert.equal(await page.evaluate(()=>game.initial),context.fen);assert.ok(await page.evaluate(()=>game.legal.length));assert.match(await page.locator('#taskNote').textContent(),/mate|adversário/);assert.equal(await page.getByRole('button',{name:'Outra decisão',exact:true}).count(),0);assert.equal(await page.evaluate(()=>canPlay()),true);
 const logged=db(c=>c.prepare('SELECT count(*) n FROM decisions WHERE item=?').get('drill-'+drill).n);await page.evaluate(()=>sendMove('b8c6'));assert.equal(db(c=>c.prepare('SELECT count(*) n FROM decisions WHERE item=?').get('drill-'+drill).n),logged);
 await page.screenshot({path:path.join(root,'reports/puzzle-retry/context-feedback.png'),fullPage:true});await page.evaluate(()=>sendMove('d8h4'));assert.match(await page.locator('#taskNote').textContent(),/Decisão aceita/);assert.equal(await page.evaluate(()=>game.legal.length),0);assert.equal(db(c=>c.prepare('SELECT step FROM study_review WHERE drill=?').get(drill).step),0);assert.deepEqual((await h.api('state?id='+imported.id)).history,original.history);
 pass('Decisão contextualizada recupera resposta perdida por retentativa manual, explica o lance e mantém token/FEN/jogadas; cache evita registro duplicado e acerto assistido não avança como reconhecimento independente');

 await page.evaluate(id=>decisionPage(id),drill);await page.waitForFunction(()=>canPlay());const unknownFen=await page.evaluate(()=>game.initial);let deeperRequested=false;
 await page.route('**/api/experience',async route=>{const d=route.request().postDataJSON();if(d.cmd!=='judge')return route.continue();if(d.deeper){deeperRequested=true;return route.continue();}await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({verdict:'uncertain',why:'Evidência curta; sem confirmação de inferioridade.',revision:0})});});
 await page.evaluate(()=>sendMove('b8c6'));assert.equal(await page.evaluate(()=>game.initial),unknownFen);assert.equal(await page.evaluate(()=>canPlay()),true);assert.equal(await page.getByRole('button',{name:'Outra decisão',exact:true}).count(),0);
 await page.getByRole('button',{name:'Analisar mais esta jogada',exact:true}).click();await page.waitForFunction(()=>!busy&&document.querySelector('#taskNote').textContent.includes('Alternativa inferior'));await page.unroute('**/api/experience');assert.equal(deeperRequested,true);assert.equal(await page.evaluate(()=>game.initial),unknownFen);
 pass('Resposta inconclusiva controlada mantém a decisão aberta e permite análise mais longa real, sem impor o próximo exercício');
 a=await seed('03IcO','survival');a=await cmd('move',a,{uci:solution[0]});const timed=raw(),deadline=Date.now()/1000+60;timed.deadline=deadline;timed.series={id:randomUUID(),start:deadline-60,limit:60,lives:2,errors:0,solved:0,ended:false};db(c=>c.prepare("UPDATE kv SET payload=? WHERE key='attempt'").run(JSON.stringify(timed)));a=await h.api('tactic/state',{});const timedBad=await nonMate(a),timedRows=rows().length;
 a=await cmd('move',a,{uci:timedBad});assert.equal(a.deadline,deadline);assert.equal(a.series.errors,1);assert.deepEqual(a.done,solution.slice(0,2));a=await cmd('move',a,{uci:timedBad});assert.equal(a.series.errors,1);assert.equal(a.deadline,deadline);assert.equal(rows().length,timedRows+1);a=await cmd('abandon',a);assert.equal(a.series.ended,true);assert.equal(rows().length,timedRows+1);
 pass('Repetir o lance mantém o prazo e os lances corretos, conta o erro da série uma vez e encerrar o treino não gera nova penalidade');
 a=await seed('0I9Ik');const materialLine=puzzle(a.pid).line.split(' ');a=await cmd('move',a,{uci:materialLine[0]});const materialPrefix=structuredClone(a),materialRows=rows().length;
 assert.equal(a.mate,0);assert.ok(a.legal.includes('c7a6'));a=await cmd('move',a,{uci:'c7a6'});
 assert.equal(a.result,null);assert.equal(a.gradedResult,'wrong');assert.equal(a.feedback.source,'stockfish');assert.equal(a.feedback.actual.moves[0],'c7a6');assert.equal(a.feedback.reference.moves,undefined);assert.deepEqual(a.done,materialPrefix.done);assert.equal(a.current,materialPrefix.current);assert.equal(a.token,materialPrefix.token);assert.ok(a.feedback.actual.depth>=10);assert.match(a.feedback.why,/adversário|material|referência/);
 await page.evaluate(a=>displayAttempt(a),a);assert.equal(await page.locator('#advance').count(),0);assert.equal(await page.evaluate(()=>canPlay()),true);await clickMove(materialLine[2]);assert.equal(await page.evaluate(()=>attempt.result),'solved');assert.equal(rows().length,materialRows+1);
 pass('Problema de ganho material usa Stockfish para explicar a alternativa inferior e mantém o primeiro lance correto até a conclusão assistida');
 assert.deepEqual(errors,[]);await receipt('puzzle-retry.json',{status:'passed',checks,errors,timings,profiles:'Temporary fixtures from the existing puzzle bank; no player profile used',scoring:'First scored outcome preserved once; learning continues on the same prefix'});
}finally{bank.close();await h.close();}
