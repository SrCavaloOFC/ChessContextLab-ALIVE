import {testProfile} from './test-profile.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {DatabaseSync} from 'node:sqlite';
import {runLearningUI} from './mind-learning-ui.mjs';
const root=path.resolve(import.meta.dirname,'..'),profile=await testProfile(root,'mind-learning-test-');
const exe=process.env.CCL_ALIVE_APP||path.join(root,'target/debug/ccl-alive-server-test.exe');
const resources=process.env.CCL_ALIVE_RESOURCES||path.join(root,'src-alive/resources');
const catalogue=JSON.parse(await fs.readFile(path.join(root,'crates/alive-core/src/catalog.json'),'utf8'));
let child,base;const checks=[];
async function open(){child=spawn(exe,['--server-test','--data-dir',profile,'--resources',resources],{windowsHide:true,stdio:['pipe','pipe','pipe']});child.stderr.on('data',v=>process.stderr.write(v));const port=await new Promise((resolve,reject)=>{createInterface({input:child.stdout}).once('line',resolve);child.once('exit',n=>reject(Error('Backend exited '+n)))});base='http://127.0.0.1:'+port;}
async function close(){if(!child)return;const p=child;child=null;p.stdin.end('quit\n');await new Promise(resolve=>{p.once('exit',resolve);setTimeout(()=>{p.kill();resolve()},4000).unref()});}
async function api(route,data){const result=await fetch(base+'/api/'+route,data===undefined?{}:{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify(data)});const body=await result.json();if(!result.ok)throw Error(body.error);return body;}
const mind=(cmd,data={})=>api('mind',{cmd,...data});
async function review(id,force=false){await mind('start',{id,profile:'eco',force});for(let i=0;i<600;i++){const r=await mind('get',{id});if(r.error)throw Error(r.error);if(r.review?.complete)return r.review;await new Promise(resolve=>setTimeout(resolve,50));}throw Error('Review timed out');}
const pass=text=>{checks.push(text);console.log('OK',text)};
async function answerLesson(lesson){const uci=catalogue.lessons[lesson.id][5].split(' ')[0];assert.equal((await api('experience',{cmd:'lesson',id:lesson.id,uci})).ok,true);}
try{
  await open();await api('prefs',{autoReview:false});
  const empty=await mind('curriculum',{duration_days:7,minutes:10});assert.equal(empty.days.length,7);assert.equal(empty.positions.length,0);assert.equal(empty.mastery_claimed,false);
  const first=empty.days[0].activities[0];assert.equal(first.type,'academy');await assert.rejects(mind('completeActivity',{plan:empty.id,step:first.id}));
  const activity=await mind('planActivity',{plan:empty.id,step:first.id});assert.equal(activity.action,'academy');await answerLesson(activity.lesson);
  let progress=await mind('completeActivity',{plan:empty.id,step:first.id});assert.equal(progress.completed_activities,1);assert.equal((await mind('completeActivity',{plan:empty.id,step:first.id})).completed_activities,1);
  pass('Currículo sem histórico usa a Academia real, verifica a resposta e não duplica progresso');
  for(const day of [0,1]){const step=empty.days[day].activities[1];const a=await mind('planActivity',{plan:empty.id,step:step.id});await answerLesson(a.lesson);progress=await mind('completeActivity',{plan:empty.id,step:step.id});}
  assert.equal(progress.completed_activities,3);pass('Aula já praticada exige e aceita uma resposta nova para a nova atividade');
  const reflection=empty.days[0].activities[2];await mind('planActivity',{plan:empty.id,step:reflection.id});await assert.rejects(mind('completeActivity',{plan:empty.id,step:reflection.id,note:''}));
  progress=await mind('completeActivity',{plan:empty.id,step:reflection.id,note:'Vou conferir a linha antes de mover.'});assert.equal(progress.days[0].activities[2].completion.verified_activity,false);assert.equal(progress.mastery_claimed,false);
  await close();await open();assert.equal((await mind('getPlan',{plan:empty.id})).completed_activities,4);pass('Reflexão é registro pessoal, com persistência após reabrir e sem alegar domínio');
  const older=await mind('import',{pgn:'1. e4 *'});await review(older.id);
  const newer=await mind('import',{pgn:'1. f3 e5 2. g4 Qh4# 0-1'});const evaluated=await review(newer.id);
  const db=new DatabaseSync(path.join(profile,'data/training.sqlite3'));try{const g=JSON.parse(db.prepare('SELECT body FROM sessions WHERE id=?').get(older.id).body);g.stamp='2025-01-01T00:00:00Z';db.prepare('UPDATE sessions SET stamp=?,body=? WHERE id=?').run(g.stamp,JSON.stringify(g),older.id);}finally{db.close();}
  await review(older.id,true);
  const recent=await mind('memory',{limit:1});assert.equal(recent.games[0].id,newer.id);assert.equal((await mind('memory',{days:7})).sample,1);
  const filtered=await mind('memory',{from:Date.now()/1000-120,until:Date.now()/1000+120});assert.equal(filtered.sample,1);assert.equal(filtered.longitudinal.attributed_games,0);await assert.rejects(mind('memory',{from:-1}));
  pass('Amostra segue a data ISO da partida, não a reanálise; importações não viram desempenho pessoal');
  const auto=await mind('get',{id:newer.id,coach:'auto'});assert.equal(auto.review.entries[2].explanation.coach,'akira');assert.deepEqual(auto.review.entries[2].facts,evaluated.entries[2].facts);
  const custom=await mind('saveCoach',{coach:{name:'Verificador personalizado',base:'nexus',focus:['zugzwang','fortress'],details:'beginner',rigor:5,question_frequency:0,variants:false,demonstrations:true,communication:'gentle'}});
  assert.deepEqual(custom.focus,['zugzwang','fortress']);const teaching=(await mind('get',{id:newer.id,coach:custom.id,level:'auto'})).review.entries[0].explanation;
  assert.equal(teaching.level,'beginner');assert.equal(teaching.question,'');assert.equal(teaching.variant,null);assert.match(teaching.text,/com calma/);await assert.rejects(mind('saveCoach',{coach:{name:'Inválido',focus:['invented_claim']}}));
  pass('Seleção automática e controles completos do Creator mudam a didática sem alterar fatos');
  const curriculum=await mind('curriculum',{duration_days:30,minutes:20,days:7});assert.equal(curriculum.days.length,30);assert.ok(curriculum.positions.every(p=>p.game===newer.id));
  const questionStep=curriculum.days[0].activities[0];const start=await mind('planActivity',{plan:curriculum.id,step:questionStep.id,coach:'nexus'});assert.equal(start.question.answer,undefined);
  assert.equal((await api('experience',{cmd:'answer',token:start.question.token,value:'black'})).ok,false);await assert.rejects(mind('completeActivity',{plan:curriculum.id,step:questionStep.id}));
  const retry=await mind('planActivity',{plan:curriculum.id,step:questionStep.id,coach:'nexus'});assert.equal((await api('experience',{cmd:'answer',token:retry.question.token,value:'white'})).ok,true);
  const done=await mind('completeActivity',{plan:curriculum.id,step:questionStep.id});assert.equal(done.completed_activities,1);assert.equal(done.days[0].activities[0].completion.kind,'graded_question');
  pass('Plano de 30 dias usa posições reais; desafios ocultam o gabarito e exigem resultado correto');
  const study=curriculum.days[0].activities.find(s=>s.type==='study');assert.equal((await mind('planActivity',{plan:curriculum.id,step:study.id})).action,'study_saved');assert.equal((await mind('getPlan',{plan:curriculum.id})).completed_activities,2);
  assert.ok((await api('experience',{cmd:'notes'})).some(s=>s.note?.includes('currículo MIND')));await assert.rejects(mind('curriculum',{duration_days:91,minutes:10}));
  pass('Integração de Estudos salva a posição e preserva limites do currículo');
  const blind=curriculum.days[2].activities[0];const question=(await mind('planActivity',{plan:curriculum.id,step:blind.id})).question;
  const blindEntry=evaluated.entries.find(e=>e.ply===blind.source.ply);const targets=blindEntry.position_after.attacked.filter(c=>blindEntry.position_after.pieces[c.square].color===blindEntry.mover&&c.defenders.length===0).map(c=>c.square).sort();
  assert.equal((await api('experience',{cmd:'answer',token:question.token,value:targets})).ok,true);assert.equal((await mind('completeActivity',{plan:curriculum.id,step:blind.id})).days[2].activities[0].completed,true);
  pass('Context Blind entrega resultado real ao progresso do currículo');
  const mate=await mind('import',{pgn:'[FEN "7k/5Q2/6K1/8/8/8/8/8 w - - 0 1"]\n[SetUp "1"]\n1. Qg7# 1-0'});const matingReview=await review(mate.id);
  const practice=await mind('curriculum',{duration_days:2,minutes:10,limit:1});assert.equal(practice.positions[0].game,mate.id);const step=practice.days[1].activities[0];assert.equal(step.type,'retry');
  assert.equal((await mind('planActivity',{plan:practice.id,step:step.id})).action,'review');await assert.rejects(mind('completeActivity',{plan:practice.id,step:step.id}));
  const pending=await mind('investigate',{id:mate.id,ply:1,uci:matingReview.entries[0].before.best,hints:0});let attempt;
  for(let i=0;i<600;i++){attempt=await mind('task',{token:pending.token});if(attempt.status==='done')break;await new Promise(r=>setTimeout(r,50));}
  assert.equal(attempt.result.verdict,'accepted');assert.equal((await mind('completeActivity',{plan:practice.id,step:step.id})).completed_activities,1);
  pass('Second Chance só conclui a atividade após tentativa nova aceita pelo motor');
  const uiTested=process.env.CCL_MIND_UI!=='0';if(uiTested)for(const result of await runLearningUI(base,newer.id,root))pass(result);
  await fs.writeFile(path.join(root,'reports/mind-learning-integration.json'),JSON.stringify({status:'passed',checks,uiTested,backend:'Rust integration runner; native WebView2 validation pending',timestamp:new Date().toISOString()},null,2)+'\n');
}catch(error){await fs.writeFile(path.join(root,'reports/mind-learning-integration.json'),JSON.stringify({status:'failed',checks,error:error.message,timestamp:new Date().toISOString()},null,2)+'\n');throw error;}finally{await close();}
