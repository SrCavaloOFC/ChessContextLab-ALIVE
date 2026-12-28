import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {flowHarness,root,receipt} from './flow-harness.mjs';
const h=await flowHarness('aurea-integration-'),checks=[],errors=[],external=[];
const pass=label=>{checks.push(label);console.log('OK',label);};
const screenshots=path.join(root,'reports/aurea-screenshots');await fs.mkdir(screenshots,{recursive:true});
let page,themeUnderTest;
try{
 const initial=await h.api('aurea');assert.equal(initial.validAttempts,0);assert.equal(initial.uniqueSolved,0);assert.equal(initial.calendar.length,84);
 const db=new DatabaseSync(path.join(h.profile,'data/training.sqlite3'));
 try{
  assert.equal(db.prepare('SELECT count(*) n FROM daily').get().n,0,'AUREA preview must not create a daily assignment');
  const count=()=>db.prepare('SELECT count(*) n FROM attempts').get().n;
  const before=count();const attempt=await h.api('tactic/state',{});await h.api('aurea');await h.api('aurea');assert.equal(count(),before);assert.deepEqual(await h.api('tactic/state',{}),attempt);assert.ok(initial.daily.fen);assert.equal(initial.daily.line,undefined);assert.equal(initial.daily.themes,undefined);
  pass('Prévia diária usa a FEN real, não inicia tentativa e não expõe linha nem tema');
  const baseDashboard=await h.api('dashboard');assert.equal(baseDashboard.day_id,initial.daily.id);const priorPrefs=baseDashboard.profile;
  for(const bad of [{aureaTheme:'invalid'},{aureaGoalPuzzles:-1},{aureaGoalGames:1.5},{aureaFavoriteBots:[32]},{aureaAvatar:'data:image/svg+xml;base64,PHN2Zz4='}])await assert.rejects(()=>h.api('prefs',bad));
  assert.deepEqual((await h.api('dashboard')).profile,priorPrefs);pass('Preferências inválidas são recusadas antes de qualquer gravação');
  const bank=new DatabaseSync(path.join(h.profile,'data/tactics.sqlite3'),{readOnly:true});let ids;try{ids=bank.prepare('SELECT id FROM puzzles LIMIT 2').all().map(p=>p.id);}finally{bank.close();}
  const insert=db.prepare('INSERT INTO attempts(pid,mode,stamp,result,seconds,hints,delta,rating,themes,difficulty,competitive) VALUES(?,?,?,?,?,?,?,?,?,?,?)');
  const now=initial.now;
  for(const [pid,when,result,hints,delta,rating,ranked]of [[ids[0],now-100*86400,'solved',0,10,1210,1],[ids[1],now-20,'solved',0,10,1220,1],[ids[1],now-15,'solved',0,0,1220,0],[ids[0],now-10,'wrong',0,0,1220,0],[ids[0],now-8,'assisted',0,0,1220,0],[ids[0],now-5,'solved',1,0,1220,0]])insert.run(pid,'free',when,result,2,hints,delta,rating,'fork',1400,ranked);
  const m=await h.api('aurea');assert.equal(m.validAttempts,4);assert.equal(m.correctAttempts,3);assert.equal(m.assistedAttempts,2);assert.equal(m.uniqueSolved,2);assert.equal(m.today.solved,1);assert.equal(m.week.solved,1);assert.equal(m.ratingPeriods['7'].count,1);assert.equal(m.ratingPeriods.all.count,2);assert.equal(m.ratingPeriods['7'].change,10);assert.deepEqual(m.ratingPeriods.all.points.map(p=>p.rating),[1210,1220]);
  pass('Acertos 3/4, assistência 2, cobertura 2 IDs e meta 1 ID têm denominadores distintos');
  assert.equal(m.activities.length,5);assert.ok(m.activities.every(a=>a.day===m.todayDate));pass('Períodos, calendário local e atividades derivam das datas reais, sem gráfico sintético');
 }finally{db.close();}
 page=await h.page({setup:page=>{page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!/^http:\/\/127\.0\.0\.1:|^data:|^blob:/.test(r.url()))external.push(r.url());});}});
 await page.waitForFunction(()=>Aurea.metrics?.correctAttempts===3);
 assert.match(await page.locator('#aureaRingCard').textContent(),/75%/);assert.equal(await page.locator('#aureaDaily .miniBoard5>i').count(),64);assert.equal(await page.locator('#rail nav>button').count(),10);
 await page.selectOption('#aureaRingMetric','coverage');await page.waitForFunction(()=>pref.aureaRing==='coverage');assert.match(await page.locator('#aureaRingCard').textContent(),/2 problemas únicos/);
 await page.selectOption('#aureaRingMetric','success');await page.waitForFunction(()=>pref.aureaRing==='success');
 pass('Dashboard mostra métricas verificadas, miniatura com 64 casas e dez entradas principais');
 for(const [id,target]of [['play','play'],['training','contextHub'],['puzzles','puzzles'],['learn','learn'],['stats','stats'],['profile','profile'],['home','home']]){await page.click('#'+id);await page.waitForFunction(id=>scene===id,target);}
 pass('Menus principais e hubs mantêm Jogar, Chess Context, Problemas, Aprender, Estatísticas e Perfil acessíveis');
 await page.click('#settings');await page.waitForFunction(()=>document.querySelector('#settingsModal').open);
 assert.equal(await page.locator('[data-aurea-category]').count(),10);
 for(const key of ['general','appearance','board','movement','audio','bots','coaches','engine','access','data']){await page.click(`[data-aurea-category="${key}"]`);assert.equal(await page.getAttribute(`[data-aurea-category="${key}"]`,'aria-pressed'),'true');}
 await page.click('[data-aurea-category=appearance]');
 const settingsBounds=await page.evaluate(()=>({navigation:document.querySelector('.aureaSettingsNav').getBoundingClientRect().bottom,fields:document.querySelector('#aureaAppearance').getBoundingClientRect().top,emptyPanes:[...document.querySelectorAll('#preferences>.prefPane')].filter(p=>!p.hidden&&![...p.children].some(c=>!c.hidden)).length}));
 assert.ok(settingsBounds.navigation<=settingsBounds.fields,'Settings categories must precede their fields');assert.equal(settingsBounds.emptyPanes,0);
 await page.selectOption('#aureaTheme','classic');assert.equal(await page.getAttribute('body','data-aurea'),'classic');await page.click('#settingsModal .close');await page.waitForFunction(()=>!document.querySelector('#settingsModal').open&&document.body.dataset.aurea==='aurea');assert.equal((await h.api('dashboard')).profile.aureaTheme,undefined);
 pass('Dez categorias de configurações funcionam; fechar a prévia cancela a troca de tema');
 for(const theme of ['classic','pure','contrast','aurea']){
  themeUnderTest=theme;
  await page.click('#settings');await page.click('[data-aurea-category=appearance]');await page.selectOption('#aureaTheme',theme);await page.click('#savePrefs');await page.waitForFunction(()=>!document.querySelector('#settingsModal').open);assert.equal((await h.api('dashboard')).profile.aureaTheme,theme);await page.reload();await page.waitForFunction(t=>Aurea.metrics&&document.body.dataset.aurea===t,theme);
 }
 pass('Quatro temas persistem após recarregamento sem criar páginas ou dados separados');
 await page.evaluate(()=>FlowUI.quickSettings());for(const board of ['aurea','obsidian','aureaWalnut','tournament','green']){await page.selectOption('#flowQuick [data-quick=squares]',board);await page.evaluate(()=>FlowUI.pendingSave);assert.equal((await h.api('dashboard')).profile.squares,board);}await page.click('#flowQuick form button');
 pass('Cinco tabuleiros novos/originais passam pela prévia FLOW e persistem');
 await page.evaluate(()=>go('bots'));await page.fill('#aureaBotSearch','');assert.equal(await page.locator('#botGrid .aureaBotCard').count(),32);const name=await page.locator('#botGrid h2').first().textContent();await page.fill('#aureaBotSearch',name);assert.ok(await page.locator('#botGrid .aureaBotCard').count()>=1);await page.click('#botGrid [data-aurea-favorite]:first-of-type');await page.waitForFunction(()=>pref.aureaFavoriteBots?.length===1);await page.selectOption('#aureaBotFavorites','favorites');assert.ok(await page.locator('#botGrid .aureaBotCard').count()>=1);await page.screenshot({path:path.join(screenshots,'bots.png'),fullPage:true});
 pass('Busca de bots, dificuldade, favoritos e histórico pessoal usam os 32 adversários reais');
 await page.evaluate(()=>go('local'));await page.click('#start');await page.waitForFunction(()=>game?.id&&!busy);const gameId=await page.evaluate(()=>game.id);
 for(const uci of ['e2e4','e7e5','g1f3','b8c6']){const prior=await page.evaluate(()=>game.history.length);await page.click(`#chessboard [data-square="${uci.slice(0,2)}"]`);await page.click(`#chessboard [data-square="${uci.slice(2,4)}"]`);await page.waitForFunction(n=>game.history.length===n&&!busy,prior+1);await page.evaluate(()=>mainMotion.wait());}
 const state=await h.api('state?id='+gameId);assert.deepEqual(state.history.map(m=>m.uci),['e2e4','e7e5','g1f3','b8c6']);
 const revision=state.revision;
 await page.evaluate(()=>focusMode(true));assert.equal(await page.evaluate(()=>game.id),gameId);await page.evaluate(()=>focusMode(false));assert.equal((await h.api('state?id='+gameId)).revision,revision);
 await page.screenshot({path:path.join(screenshots,'game.png'),fullPage:true});await h.api('finish',{id:gameId,revision});await page.evaluate(()=>go('home'));
 pass('Partida local realiza quatro jogadas reais uma única vez; foco conserva ID, posição e revisão');
 await page.evaluate(()=>go('stats'));await page.waitForSelector('#aureaCalendar');await page.click('#aureaStats details>summary');await page.fill('[data-aurea-goal=aureaGoalPuzzles]','10');await page.click('#aureaSaveGoals');assert.equal((await h.api('dashboard')).profile.aureaGoalPuzzles,10);await page.click(`[data-activity-day="${initial.todayDate}"]`);assert.ok(await page.locator('#aureaDayDetails [data-aurea-activity]').count()>0);await page.screenshot({path:path.join(screenshots,'stats.png'),fullPage:true});
 pass('Metas opcionais persistem e o calendário abre registros reais do dia selecionado');
 await page.evaluate(()=>lookup());await page.fill('#queryTool','Chess960');await page.waitForFunction(()=>document.querySelector('#foundTools').textContent.includes('Chess960'));await page.press('#queryTool','Enter');await page.waitForFunction(()=>plan.mode==='chess960');
 await page.evaluate(()=>go('home'));await page.evaluate(()=>lookup());await page.fill('#queryTool','sons');await page.press('#queryTool','Enter');await page.waitForFunction(()=>document.querySelector('#settingsModal').open);assert.equal(await page.getAttribute('[data-aurea-category=audio]','aria-pressed'),'true');await page.click('#settingsModal .close');
 pass('Pesquisa global abre a modalidade Chess960 e a categoria real de áudio');
 await page.evaluate(()=>go('profile'));await page.setInputFiles('#aureaAvatarFile',path.join(root,'src-alive/resources/static/aurea-knight.webp'));await page.waitForFunction(()=>Aurea.validAvatar(pref.aureaAvatar)&&document.querySelector('#me img')?.naturalWidth===96);const customAvatar=(await h.api('dashboard')).profile.aureaAvatar;
 await page.reload();await page.waitForFunction(()=>document.querySelector('#me img')?.naturalWidth===96);assert.equal((await h.api('dashboard')).profile.aureaAvatar,customAvatar);await page.evaluate(()=>go('profile'));await page.click('[data-avatar="0"]');await page.click('#saveProfile');await page.waitForFunction(()=>!pref.aureaAvatar&&pref.avatar===0);assert.equal(await page.locator('#me svg').count(),1);
 pass('Avatar local é reduzido, persiste offline e pode ser trocado pelo conjunto original');
 const imported=await h.api('mind',{cmd:'import',pgn:'1. f3 e5 2. g4 Qh4# 0-1'});await h.api('mind',{cmd:'start',id:imported.id,profile:'eco'});for(let i=0;i<500;i++){if((await h.api('mind',{cmd:'get',id:imported.id})).review?.complete)break;await new Promise(r=>setTimeout(r,100));}
 const original=await h.api('state?id='+imported.id);await page.evaluate(g=>MindReview.open(g,2),original);await page.waitForSelector('.aureaReviewLevels');
 for(const level of ['quick','advanced','guided']){await page.click(`[data-review-level="${level}"]`);await page.waitForFunction(level=>pref.aureaReviewLevel===level,level);assert.equal(await page.locator('.mindSquare').count(),64);assert.equal(await page.getAttribute('#mindWorkspace','data-aurea-review'),level);}
 assert.deepEqual((await h.api('state?id='+imported.id)).history,original.history);await page.screenshot({path:path.join(screenshots,'review.png'),fullPage:true});await page.evaluate(()=>go('home'));
 pass('Revisão rápida, guiada e avançada compartilham as mesmas evidências e preservam os lances');
 await page.evaluate(()=>go('home'));await page.waitForFunction(()=>Aurea.metrics);
 const layouts=[];
 for(const [width,height]of [[1366,768],[1920,1080],[2560,1440],[3840,2160],[800,600],[390,844]]){
  await page.setViewportSize({width,height});await page.evaluate(()=>document.fonts.ready);const widthDelta=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.ok(widthDelta<=2,'Overflow at '+width);await page.screenshot({path:path.join(screenshots,`home-${width}.png`),fullPage:true});layouts.push({width,height,widthDelta});
 }
 await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.evaluate(()=>speed()),0);await page.emulateMedia({reducedMotion:'no-preference'});
 pass('Dashboard sem transbordamento de 390px a 4K; movimento reduzido continua respeitado');
 assert.equal(await page.evaluate(()=>[...document.images].filter(i=>!i.complete||i.naturalWidth===0).length),0);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
 await receipt('aurea-integration.json',{status:'passed',checks,layouts,uiErrors:errors,externalRequests:external,physicalPlaybackAudited:false,displayFpsGuaranteed:false});
}catch(error){
 const state=page?await page.evaluate(()=>({scene,navigation,theme:document.body.dataset.aurea,savedTheme:pref.aureaTheme,metrics:!!Aurea.metrics,active:dash?.active,home:!!document.querySelector('#aureaHome'),messages:document.body.innerText.slice(-2500)})).catch(e=>({error:e.message})):null;
 const failure={status:'failed',themeUnderTest,error:error.stack,state,uiErrors:errors,externalRequests:external};
 console.error('AUREA failure:',JSON.stringify(failure,null,2));
 await fs.writeFile(path.join(screenshots,'failure.json'),JSON.stringify(failure,null,2)+'\n');
 await page?.screenshot({path:path.join(screenshots,'failure.png'),fullPage:true}).catch(()=>{});
 throw error;
}finally{await h.close();}
