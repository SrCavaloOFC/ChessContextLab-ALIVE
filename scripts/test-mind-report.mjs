import {testProfile} from './test-profile.mjs';
import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';
import {spawn} from 'node:child_process';import {createInterface} from 'node:readline';import {chromium} from 'playwright-core';
const root=path.resolve(import.meta.dirname,'..'),profile=await testProfile(root,'mind-report-test-');
const child=spawn(path.join(root,'target/debug/ccl-alive-server-test.exe'),['--server-test','--data-dir',profile,'--resources',path.join(root,'src-alive/resources')],{env:{...process.env,CHESS_CONTEXT_PORT:'0'},windowsHide:true,stdio:['pipe','pipe','pipe']});child.stderr.on('data',d=>process.stderr.write(d));
const port=await new Promise((resolve,reject)=>{createInterface({input:child.stdout}).once('line',resolve);child.once('exit',code=>reject(Error('Backend exited '+code)));});const base='http://127.0.0.1:'+port;let browser;const checks=[];
async function api(route,data){const response=await fetch(base+'/api/'+route,data===undefined?{}:{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify(data)});const body=await response.json();if(!response.ok)throw Error(body.error);return body;}
const mind=(cmd,data={})=>api('mind',{cmd,...data}),pass=text=>{checks.push(text);console.log('OK',text);};
async function reviewed(pgn){const {id}=await mind('import',{pgn});await mind('start',{id,profile:'eco'});for(let n=0;n<500;n++){const data=await mind('get',{id});if(data.error)throw Error(data.error);if(data.review?.complete)return {id,review:data.review};await new Promise(r=>setTimeout(r,50));}throw Error('Review timed out');}
try{
  await api('prefs',{autoReview:false,mind:{profile:'eco'}});
  const sample=await reviewed('1. f3 e5 2. g4 Qh4# 0-1'),{id,review}=sample,r=review.summary.context;
  assert.equal(review.rules,'mind-evidence-8');assert.equal(r.complete,true);assert.equal(r.coverage,4);assert.equal(r.total,4);assert.equal(r.phases.reduce((n,p)=>n+p.observed.moves,0),4);
  for(const phase of r.phases){const entries=review.entries.filter(e=>e.phase===phase.phase);for(const color of ['white','black']){const es=entries.filter(e=>e.mover===color),c=phase.sides[color];assert.equal(c.moves,es.length);const cp=es.map(e=>e.classification.cp_loss).filter(v=>typeof v==='number');assert.equal(c.cp_loss_samples,cp.length);if(cp.length)assert.ok(Math.abs(c.mean_cp_loss-cp.reduce((a,b)=>a+b,0)/cp.length)<1e-8);}}
  assert.equal(r.methodology.causal,false);assert.equal(r.methodology.human_elo_estimated,false);assert.ok(r.opening.recognized_positions>0);
  pass('Relatório real preserva cobertura, denominadores por fase/cor e média cp sem converter mate em centipawns');
  const candidatePlies=review.entries.filter(e=>e.position_before.legal.length>1&&(e.position_before.captures.some(c=>c.exchange_cp>=100)||(e.before.mate??0)*(e.mover==='white'?1:-1)>0)).map(e=>e.ply);
  assert.equal(r.opportunities.candidates,candidatePlies.length);assert.ok(r.opportunities.positions.every(p=>candidatePlies.includes(p.ply)));
  for(const theme of r.themes){const observed=review.entries.filter(e=>e.facts.some(f=>f.concept===theme.concept));assert.equal(theme.moves,observed.length);assert.equal(theme.causal,false);assert.ok(theme.positions.every(p=>observed.some(e=>e.ply===p.ply)));}
  assert.ok(r.conversion.every(v=>v.converted==null||typeof v.converted==='boolean'));
  pass('Oportunidades, recomendações e conversão apontam para posições existentes, sem dupla contagem de motivos');
  await api('prefs',{syzygy:path.join(root,'reports/syzygy-test-tables')});
  const ending=await reviewed('[FEN "7k/8/8/8/8/8/2Q5/K7 w - - 0 1"]\n[SetUp "1"]\n1. Qc3+ *');
  assert.equal(ending.review.summary.context.endgame.moves,1);assert.equal(ending.review.summary.context.endgame.exact_positions.length,1);
  await api('prefs',{syzygy:''});const without=await reviewed('[FEN "7k/8/8/8/8/8/2Q5/K7 w - - 0 1"]\n[SetUp "1"]\n1. Qc3+ *');assert.equal(without.review.summary.context.endgame.exact_positions.length,0);
  pass('Relatório distingue final exato com Syzygy externa de avaliação sem tabelas, usando a mesma posição');
  const original=await api('state?id='+id);
  browser=await chromium.launch({executablePath:process.env.CCL_TEST_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});const page=await browser.newPage({viewport:{width:1366,height:900},acceptDownloads:true}),errors=[],external=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',request=>{if(!request.url().startsWith(base+'/')&&!request.url().startsWith('data:')&&!request.url().startsWith('blob:'))external.push(request.url());});
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!dash);await page.evaluate(id=>api('state?id='+id).then(g=>MindReview.open(g,3)),id);await page.waitForFunction(()=>MindReview.state.r?.complete);
  await page.locator('#mindPhaseReport > summary').click();await page.waitForSelector('#mindPhaseReport table caption');assert.equal(await page.locator('#mindPhaseReport tbody tr').count(),2);
  const source=await page.locator('#mindPhaseReport [data-mreport]').first().getAttribute('data-mreport');await page.locator('#mindPhaseReport [data-mreport]').first().click();assert.equal(await page.evaluate(()=>MindReview.state.index),+source);
  await page.locator('#mindPhaseReport > summary').click();const download=page.waitForEvent('download');await page.click('#mindReportJSON');const file=await download;const exported=JSON.parse(await fs.readFile(await file.path(),'utf8'));assert.equal(exported.rules,review.rules);assert.deepEqual(exported.report,r);
  pass('Chrome: relatório por fase acessível, links navegam ao lance e JSON mantém fontes/regras/indicadores');
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));await page.screenshot({path:path.join(root,'reports/mind-context-report.png'),fullPage:true});
  await page.locator('summary').filter({hasText:'Personalizar revisão e voz'}).click();await page.selectOption('#mindFilter','socratic');assert.equal(await page.locator('#mindReport').isVisible(),false);await page.click('#mindRevealEvidence');assert.equal(await page.locator('#mindReport').isVisible(),false);await page.selectOption('#mindFilter','all');assert.equal(await page.locator('#mindReport').isVisible(),true);
  assert.deepEqual((await api('state?id='+id)).history,original.history);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  pass('390px sem transbordar; relatório completo fica oculto no socrático mesmo após revelar um lance; Completa restaura o relatório; histórico intacto e sem rede externa');
  await fs.writeFile(path.join(root,'reports/mind-report-integration.json'),JSON.stringify({status:'passed',timestamp:new Date().toISOString(),checks,report:r,exactEndgame:ending.review.summary.context.endgame,withoutTablebase:without.review.summary.context.endgame,nativeWebView2Tested:false},null,2)+'\n');
}finally{await browser?.close();child.stdin.end('quit\n');await new Promise(resolve=>{child.once('exit',resolve);setTimeout(()=>{child.kill();resolve();},4000).unref();});}
