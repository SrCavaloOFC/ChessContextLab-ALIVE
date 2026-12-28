import {testProfile} from './test-profile.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import {DatabaseSync} from 'node:sqlite';
import {chromium} from 'playwright-core';
const root=path.resolve(import.meta.dirname,'..'),profile=await testProfile(root,'mind-education-test-');
let child,browser,base,game,demonstration;const checks=[];
async function open(){child=spawn(path.join(root,'target/debug/ccl-alive-server-test.exe'),['--server-test','--data-dir',profile,'--resources',path.join(root,'src-alive/resources')],{windowsHide:true,env:{...process.env,CHESS_CONTEXT_PORT:'0'},stdio:['pipe','pipe','pipe']});child.stderr.on('data',d=>process.stderr.write(d));const port=await new Promise((resolve,reject)=>{createInterface({input:child.stdout}).once('line',resolve);child.once('exit',code=>reject(Error('Test backend exited '+code)));});base='http://127.0.0.1:'+port;}
async function close(){if(!child)return;const old=child;child=null;old.stdin.end('quit\n');await new Promise(resolve=>{old.once('exit',resolve);setTimeout(()=>{old.kill();resolve();},4000).unref();});}
async function api(route,data){const response=await fetch(base+'/api/'+route,data===undefined?{}:{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify(data)});const body=await response.json();if(!response.ok)throw Error(body.error);return body;}
async function education(op,data={}){const response=await api('mind',{cmd:'education',op,id:game.id,revision:game.revision,...data});if(response.game)game=response.game;return response;}
const pass=text=>{checks.push(text);console.log('OK',text)};
function db(fn){const db=new DatabaseSync(path.join(profile,'data/training.sqlite3'));try{return fn(db)}finally{db.close();}}
try{
  await open();await api('prefs',{autoReview:false});
  await api('settings',{threads:1,hash:32,depth:8,skill:1,search_ms:80,multipv:2,bot_offset:0});
  for(const bad of [{local:true},{cup:'not-a-cup'}])await assert.rejects(api('start',{mode:'education',side:'white',bot:0,...bad}),/individual/);
  game=await api('start',{mode:'education',side:'white',bot:0,base:300,inc:2});
  assert.equal(game.assisted,true);assert.equal(game.mode,'education');assert.equal(game.clock,null);assert.equal(game.aids,0);
  assert.equal(db(d=>d.prepare('SELECT json_extract(summary,\'$.assisted\') AS n FROM sessions WHERE id=?').get(game.id).n),1);
  pass('Sessão explicitamente assistida, sem competição/humanos/relógio competitivo e com marca persistida desde o início');
  const q=await education('question',{question_type:'check'});assert.equal(q.question.answer,undefined);
  const wrong=await education('answer',{token:q.question.token,value:true});assert.equal(wrong.result.ok,false);assert.equal(wrong.rating_changed,false);
  const second=await education('question',{question_type:'captures'});const right=await education('answer',{token:second.question.token,value:0});assert.equal(right.result.ok,true);
  pass('Perguntas verificadas escondem o gabarito; resposta errada/certa não altera rating');
  const stale=await education('question',{question_type:'check'}),oldRevision=game.revision;
  await education('checklist');await assert.rejects(education('answer',{token:stale.question.token,value:false}),/outra posição/);
  await assert.rejects(education('hint',{level:1,revision:oldRevision}),/posição mudou/);
  pass('Perguntas e assistência rejeitam estado antigo mesmo quando o tabuleiro visual continua igual');
  const history=JSON.stringify(game.history);
  for(let level=1;level<=6;level++){
    const response=await education('hint',{level,coach:'auto'});assert.equal(response.hint.level,level);assert.ok(response.hint.text);
    if(level<6){assert.equal(response.hint.explanation,undefined);assert.deepEqual(response.hint.line,[]);assert.deepEqual(response.hint.frames,[]);}
    else{demonstration=response.hint;assert.ok(demonstration.frames.length>1);assert.ok(demonstration.explanation.text);}
  }
  assert.equal(JSON.stringify(game.history),history);assert.equal(game.education.hints,6);assert.equal(game.education.hint_level,6);
  pass('Seis níveis de ajuda com revelação deliberada e demonstração legal sem executar lances na partida');
  game=await api('move',{id:game.id,revision:game.revision,uci:'e2e4'});assert.equal(game.history.length,2);
  game=await api('undo',{id:game.id,revision:game.revision});assert.equal(game.history.length,0);assert.equal(game.education.undo,1);
  game=await api('restart',{id:game.id,revision:game.revision});assert.equal(game.education.restart,1);const id=game.id,aids=game.aids;
  await close();await open();game=await api('state?id='+id);assert.equal(game.assisted,true);assert.equal(game.aids,aids);assert.equal(game.education.hints,6);
  pass('Movimento, resposta do bot, refazer e reiniciar preservam assistência após reabrir');
  game=await api('move',{id:game.id,revision:game.revision,uci:'e2e4'});
  game=await api('finish',{id:game.id,revision:game.revision});assert.equal(game.finished,true);
  assert.equal(db(d=>d.prepare('SELECT count(*) AS n FROM performance WHERE id=?').get(id).n),0);
  await api('mind',{cmd:'start',id,profile:'eco'});let reviewed;for(let i=0;i<100;i++){reviewed=await api('mind',{cmd:'get',id});if(reviewed.review?.complete)break;await new Promise(r=>setTimeout(r,50));}
  const memory=await api('mind',{cmd:'memory'});assert.equal(memory.longitudinal.attributed_games,0);
  pass('Treino encerrado não alimenta performance competitiva nem amostra de desempenho próprio MIND');
  for(const mode of ['bot','local']){
    game=await api('start',{mode,side:'white',bot:0});
    for(const op of ['options','hint','question','checklist'])await assert.rejects(education(op,{level:6}),/assist|assistência|coach/i);
    await assert.rejects(api('mind',{cmd:'memory'}));await assert.rejects(api('experience',{cmd:'journey'}));
    game=await api('finish',{id:game.id,revision:game.revision});
  }
  pass('Guardas continuam fechadas durante partidas normais contra bot e partidas humanas locais');
  browser=await chromium.launch({executablePath:process.env.CCL_TEST_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
  const page=await browser.newPage({viewport:{width:1366,height:900}}),errors=[],external=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('data:'))external.push(r.url());});
  await page.goto(base);await page.waitForFunction(()=>!!dash);if(await page.locator('body[data-aurea]').count()){await page.click('#learn');await page.click('#aureaSubnav [data-go=mindEducationNav]');}else await page.click('#mindEducationNav');await page.waitForSelector('#mindEducationForm');
  await page.check('#mindEducationChecklistStart');await page.click('#mindEducationForm .primary');await page.waitForSelector('#mindEducationCard');await page.waitForFunction(()=>!busy&&game?.legal.length>0);
  assert.equal(await page.locator('#mindEducationChecks label').count(),6);assert.equal(await page.locator('#mindEducationChecks').isVisible(),true);
  await page.selectOption('#mindEducationQuestionType','captures');await page.click('#mindEducationAsk');await page.waitForSelector('#mindEducationAnswer');await page.fill('#mindEducationValue','0');await page.click('#mindEducationAnswer .primary');await page.waitForFunction(()=>document.querySelector('#mindEducationFeedback')?.textContent.includes('Resposta conferida'));
  pass('UI inicia treino assistido, apresenta checklist opcional e confere pergunta real');
  for(let n=0;n<4;n++){await page.click('#mindEducationHint');await page.waitForFunction(()=>!busy);}
  assert.equal(await page.locator('#chessboard .mindEducationFocus').count(),1);
  await page.click('#mindEducationExplain');await page.waitForSelector('#mindEducationDemo');assert.equal(await page.locator('#mindEducationDemo i').count(),64);await page.click('#mindEducationDemoNext');
  assert.equal(await page.evaluate(()=>game.history.length),0);
  await page.screenshot({path:path.join(root,'reports/mind-education.png'),fullPage:true});
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  pass('UI destaca peça e demonstra variante separada, sem alterar a partida; 390px sem erros nem rede externa');
  await browser.close();browser=null;
  await fs.writeFile(path.join(root,'reports/mind-education-integration.json'),JSON.stringify({status:'passed',checks,demonstration,nativeWebView2Tested:false},null,2)+'\n');
  if(process.env.CCL_PYTHON){const oracle=spawnSync(process.env.CCL_PYTHON,[path.join(root,'scripts/mind-education-oracle.py'),path.join(root,'reports/mind-education-integration.json')],{encoding:'utf8',windowsHide:true});process.stdout.write(oracle.stdout);process.stderr.write(oracle.stderr);assert.equal(oracle.status,0);}
}finally{await browser?.close();await close();}
