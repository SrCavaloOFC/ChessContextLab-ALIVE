import {testProfile} from './test-profile.mjs';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';import {createInterface} from 'node:readline';import {DatabaseSync} from 'node:sqlite';import {chromium} from 'playwright-core';
const root=path.resolve(import.meta.dirname,'..'),profile=await testProfile(root,'mind-hints-test-');let child,browser,base;const checks=[],observations=[];
function db(fn){const database=new DatabaseSync(path.join(profile,'data/training.sqlite3'));try{return fn(database)}finally{database.close();}}
async function open(){child=spawn(path.join(root,'target/debug/ccl-alive-server-test.exe'),['--server-test','--data-dir',profile,'--resources',path.join(root,'src-alive/resources')],{env:{...process.env,CHESS_CONTEXT_PORT:'0'},windowsHide:true,stdio:['pipe','pipe','pipe']});child.stderr.on('data',d=>process.stderr.write(d));const port=await new Promise((resolve,reject)=>{createInterface({input:child.stdout}).once('line',resolve);child.once('exit',code=>reject(Error('Backend exited '+code)));});base='http://127.0.0.1:'+port;}
async function close(){if(!child)return;const process=child;child=null;process.stdin.end('quit\n');await new Promise(resolve=>{process.once('exit',resolve);setTimeout(()=>{process.kill();resolve();},4000).unref();});}
async function api(route,data){const response=await fetch(base+'/api/'+route,data===undefined?{}:{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify(data)});const body=await response.json();if(!response.ok)throw Error(body.error);return body;}
const mind=(cmd,data={})=>api('mind',{cmd,...data}),pause=ms=>new Promise(r=>setTimeout(r,ms)),pass=text=>{checks.push(text);console.log('OK',text);};
async function review(){const {id}=await mind('import',{pgn:'1. f3 e5 2. g4 Qh4# 0-1'});await mind('start',{id,profile:'eco'});for(let n=0;n<500;n++){const data=await mind('get',{id});if(data.review?.complete)return {id,review:data.review};if(data.error)throw Error(data.error);await pause(50);}throw Error('Review timed out');}
async function attempt(id,uci,hints=0){const task=await mind('investigate',{id,ply:3,uci,hints});for(let n=0;n<500;n++){const data=await mind('task',{token:task.token});if(data.error)throw Error(data.error);if(data.result)return data.result;await pause(50);}throw Error('Attempt timed out');}
try{
  await open();await api('prefs',{autoReview:false,mind:{profile:'eco'}});const sample=await review(),{id}=sample,e=sample.review.entries[2];
  await mind('note',{id,ply:3,note:'Nota preservada na extensão aditiva',intent:'Rever a defesa',star:true});const original=db(d=>d.prepare('SELECT body FROM sessions WHERE id=?').get(id).body);
  await close();db(d=>d.exec('DROP TABLE mind_hints'));await open();
  assert.equal(db(d=>d.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name='mind_hints'").get().n),1);assert.equal((await mind('get',{id})).notes[0].note,'Nota preservada na extensão aditiva');assert.ok((await fs.readdir(path.join(profile,'backups'))).some(name=>name.startsWith('pre-mind-rust-')));
  assert.equal(db(d=>d.prepare('SELECT body FROM sessions WHERE id=?').get(id).body),original);
  pass('Extensão aditiva recria a tabela ausente com backup e preserva sessão, anotações e esquema legado');
  assert.equal((await mind('hintState',{id,ply:3})).level,0);let evidence='';
  for(let level=1;level<=6;level++){
    const hint=await mind('reviewHint',{id,ply:3,level,evidence});evidence=hint.evidence;observations.push(hint);assert.equal(hint.level,level);assert.equal(hint.assistance.level,level);assert.equal(hint.assistance.requests,level);
    if(level<6){assert.equal(hint.solution,undefined);assert.equal(hint.solution_revealed,false);}if(level<=2){assert.deepEqual(hint.squares,[]);assert.deepEqual(hint.region,[]);assert.deepEqual(hint.positions,[]);}
    if(level===3){assert.equal(hint.region.length,16);assert.ok(hint.region.includes(e.before.best.slice(0,2)));assert.deepEqual(hint.squares,[]);}
    if(level===4){assert.deepEqual(hint.squares,[e.before.best.slice(0,2)]);assert.deepEqual(hint.positions,[]);}
    if(level===5){assert.equal(hint.demo_kind,'reply_after_original_move');assert.equal(hint.positions[0],e.fen_after);assert.notEqual(hint.positions[0],e.fen_before);assert.equal(hint.positions.length,2);}
    if(level===6){assert.equal(hint.solution.uci,e.before.best);assert.equal(hint.positions[0],e.fen_before);assert.equal(hint.assistance.solution_revealed,true);}
  }
  assert.equal((await api('state?id='+id)).history.length,4);assert.equal(db(d=>d.prepare('SELECT body FROM sessions WHERE id=?').get(id).body),original);
  pass('Seis níveis têm payloads próprios; região não revela peça, peça não revela destino e demonstração usa a posição correta');
  const state=await mind('hintState',{id,ply:3});for(const level of [0,7])await assert.rejects(mind('reviewHint',{id,ply:3,level}),/nível/);await assert.rejects(mind('reviewHint',{id,ply:3,level:4,evidence:'outdated'}),/refinada/);assert.deepEqual(await mind('hintState',{id,ply:3}),state);
  await close();await open();const reopened=await mind('hintState',{id,ply:3});assert.equal(reopened.level,6);assert.equal(reopened.requests,6);assert.equal(reopened.solution_revealed,true);
  const lower=await mind('reviewHint',{id,ply:3,level:1});assert.equal(lower.solution,undefined);assert.equal(lower.assistance.level,6);assert.equal(lower.assistance.requests,7);
  pass('Persistência mantém assistência sem tentativa enviada; pedido antigo/inválido não altera contadores e dica inicial não volta a revelar solução');
  await mind('exercise',{id,ply:3});const assisted=await attempt(id,e.before.best,0);assert.equal(assisted.hints,6);assert.equal(assisted.solution_revealed,true);assert.equal(assisted.independent,false);assert.equal(assisted.without_recorded_hints,false);
  assert.equal(db(d=>d.prepare('SELECT step FROM mind_exercises WHERE game=? AND ply=3').get(id).step),assisted.verdict==='uncertain'?-1:0);
  const fresh=await review();const without=await attempt(fresh.id,fresh.review.entries[2].before.best,0);assert.equal(without.hints,0);assert.equal(without.without_recorded_hints,true);assert.equal(without.independent,false);assert.equal(without.independence_proven,false);
  await mind('demonstrate',{id:fresh.id,ply:3,line:0});assert.equal((await mind('hintState',{id:fresh.id,ply:3})).solution_revealed,true);const again=await attempt(fresh.id,fresh.review.entries[2].before.best,0);assert.equal(again.hints,6);assert.equal(again.without_recorded_hints,false);
  pass('Tentativas não apagam revelação anterior; sem dica registrada não vira independência comprovada; demonstração registra exposição');
  let active=await api('start',{mode:'local'});for(const cmd of ['reviewHint','hintState','reviewExposure'])await assert.rejects(mind(cmd,{id,ply:3,level:6}));await api('finish',{id:active.id,revision:active.revision});
  pass('Novas rotas permanecem bloqueadas durante partida normal');
  const ui=await review();browser=await chromium.launch({executablePath:process.env.CCL_TEST_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});const page=await browser.newPage({viewport:{width:1366,height:900}}),errors=[],external=[];
  page.on('pageerror',error=>errors.push(error.message));page.on('request',request=>{if(!request.url().startsWith(base+'/')&&!request.url().startsWith('data:'))external.push(request.url());});
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!dash);await page.evaluate(id=>api('state?id='+id).then(g=>MindReview.open(g,3)),ui.id);await page.click('#mindRetry');await page.waitForFunction(()=>!document.querySelector('#mindHint').disabled);
  const board=await page.locator('#mindBoard [data-p]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.sq,n.dataset.p]));
  for(let level=1;level<=6;level++){
    await page.click('#mindHint');await page.waitForFunction(n=>document.querySelector('#mindTryResult b')?.textContent==='Dica '+n+' de 6',level);
    if(level===3){assert.equal(await page.locator('.mindHintRegion').count(),16);assert.equal(await page.locator('.mindHintPiece').count(),0);}if(level===4){assert.equal(await page.locator('.mindHintPiece').count(),1);assert.equal(await page.locator('.mindHintRegion').count(),0);}if(level===5||level===6){assert.equal(await page.locator('#mindHintDemo i').count(),64);assert.ok((await page.locator('#mindHintDemo').getAttribute('aria-label')).includes('brancas'));await page.click('#mindHintNext');}
    assert.deepEqual(await page.locator('#mindBoard [data-p]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.sq,n.dataset.p])),board);
  }
  assert.equal(await page.locator('#mindHint').isDisabled(),true);await page.getByRole('button',{name:'Preencher a alternativa revelada'}).click();await page.click('#mindTryForm .primary');await page.waitForFunction(()=>document.querySelector('#mindTryResult')?.textContent.includes('A solução já foi disponibilizada.'));
  await page.click('#mindReturn');await page.click('#mindRetry');await page.waitForFunction(()=>!document.querySelector('#mindHint').disabled);await page.click('#mindHint');await page.waitForFunction(()=>document.querySelector('#mindTryResult b')?.textContent==='Dica 1 de 6');assert.ok((await page.locator('#mindAssistanceSummary').textContent()).includes('solução já foi disponibilizada'));
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));await page.screenshot({path:path.join(root,'reports/mind-review-hints.png'),fullPage:true});assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  pass('Chrome: 16 casas/peça/miniaturas, preenchimento deliberado e retomada coerentes, sem alterar o tabuleiro; 390 px e sem rede externa');
  await browser.close();browser=null;const memory=await mind('memory');assert.ok(memory.assistance.requests>=15);assert.ok(memory.assistance.solution_positions>=3);await mind('clearMemory');assert.equal((await mind('memory')).assistance.requests,0);assert.equal((await mind('get',{id})).notes[0].note,'Nota preservada na extensão aditiva');assert.equal(db(d=>d.prepare('SELECT body FROM sessions WHERE id=?').get(id).body),original);
  pass('Memória expõe contagens reais e limpeza explícita remove assistência, preservando notas e partidas');
  const reportPath=path.join(root,'reports/mind-hints-integration.json'),report={status:process.env.CCL_PYTHON?'awaiting_independent_oracle':'passed',timestamp:new Date().toISOString(),checks,observations,nativeWebView2Tested:false};await fs.writeFile(reportPath,JSON.stringify(report,null,2)+'\n');
  if(process.env.CCL_PYTHON){const oracle=spawnSync(process.env.CCL_PYTHON,['scripts/mind-hints-oracle.py',reportPath],{windowsHide:true,stdio:'inherit'});assert.equal(oracle.status,0);report.status='passed';report.independentOraclePassed=true;await fs.writeFile(reportPath,JSON.stringify(report,null,2)+'\n');}
}finally{await browser?.close();await close();}
