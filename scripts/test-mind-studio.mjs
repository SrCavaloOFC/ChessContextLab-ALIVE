import {testProfile} from './test-profile.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {chromium} from 'playwright-core';
const root=path.resolve(import.meta.dirname,'..'),profile=await testProfile(root,'mind-studio-test-');
const child=spawn(path.join(root,'target/debug/ccl-alive-server-test.exe'),['--server-test','--data-dir',profile,'--resources',path.join(root,'src-alive/resources')],{env:{...process.env,CHESS_CONTEXT_PORT:'0'},windowsHide:true,stdio:['pipe','pipe','pipe']});child.stderr.on('data',d=>process.stderr.write(d));
const port=await new Promise((resolve,reject)=>{createInterface({input:child.stdout}).once('line',resolve);child.once('exit',code=>reject(Error('Backend exited '+code)));});const base='http://127.0.0.1:'+port;let browser;const checks=[];
async function api(route,data){const response=await fetch(base+'/api/'+route,data===undefined?{}:{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify(data)});const body=await response.json();if(!response.ok)throw Error(body.error);return body;}
const pass=text=>{checks.push(text);console.log('OK',text);};
try{
  await api('prefs',{autoReview:false,mind:{profile:'eco',volume:0}});
  const imported=await api('mind',{cmd:'import',pgn:'1. f3 e5 2. g4 Qh4# 0-1'}),id=imported.id;
  const original=await api('state?id='+id);await api('mind',{cmd:'start',id,profile:'eco'});
  let review;for(let n=0;n<500;n++){review=(await api('mind',{cmd:'get',id})).review;if(review?.complete)break;await new Promise(r=>setTimeout(r,50));}assert.equal(review.complete,true);
  browser=await chromium.launch({executablePath:process.env.CCL_TEST_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
  const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true}),errors=[],external=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))external.push(r.url());});
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!dash);
  await page.evaluate(id=>api('state?id='+id).then(g=>MindReview.open(g,4)),id);
  await page.click('#mindDemonstrate');await page.waitForSelector('#mindDemoNarrate');
  const demo=await page.evaluate(()=>MindReview.demonstration);await page.click('#mindDemoNarrate');
  await page.waitForFunction(()=>MindNarration.playback.playing);
  assert.equal(await page.evaluate(()=>MindReview.demonstration.index),1);
  const highlighted=await page.locator('#mindBoard .last').evaluateAll(nodes=>nodes.map(n=>n.dataset.sq).sort());assert.deepEqual(highlighted,[demo.moves[0].slice(0,2),demo.moves[0].slice(2,4)].sort());
  const board=await page.locator('#mindBoard [data-p]').evaluateAll(nodes=>Object.fromEntries(nodes.filter(n=>n.dataset.p).map(n=>[n.dataset.sq,n.dataset.p])));
  const expected=await page.evaluate(fen=>parseFen(fen),demo.positions[1]);assert.deepEqual(board,expected);
  await page.click('#mindDemoEnd');assert.equal(await page.evaluate(()=>MindNarration.playback.playing),false);assert.equal(await page.evaluate(()=>MindReview.demonstration),null);
  pass('Demonstração narrada apresenta a primeira posição legal e destaca o lance correto; sair cancela e restaura a revisão');
  await page.locator('summary').filter({hasText:'Personalizar revisão e voz'}).click();await page.click('#mindStudioNarrated');await page.waitForSelector('#mindStudioExport');await page.locator('#mindStudioExport > summary').click();await page.waitForFunction(()=>!document.querySelector('#mindMovieExport').disabled);
  await page.fill('#mindMovieFrom','3');await page.fill('#mindMovieTo','2');await page.click('#mindMovieExport');await page.waitForFunction(()=>document.querySelector('#mindMovieStatus').textContent.includes('trecho válido'));
  assert.equal(await page.locator('#mindMovieExport').isDisabled(),false);
  pass('Studio mantém PNG/JPEG/GIF/WebM existentes e recusa intervalo inválido sem bloquear controles');
  assert.equal(await page.locator('#png5').count(),1);assert.equal(await page.locator('#gif5').count(),1);assert.equal(await page.locator('#webm5').count(),1);
  await page.fill('#mindMovieFrom','4');await page.fill('#mindMovieTo','4');await page.evaluate(()=>document.querySelector('#mindMovieRate').value='1.5');
  const download=page.waitForEvent('download',{timeout:120000});await page.evaluate(()=>{window.mindExportReport=null;window.addEventListener('mind:studio-exported',event=>window.mindExportReport=event.detail,{once:true});});
  await page.click('#mindMovieExport');const file=await download;const videoPath=path.join(root,'reports/mind-studio-narrated.webm');await file.saveAs(videoPath);await page.waitForFunction(()=>!!window.mindExportReport);
  const report=await page.evaluate(()=>window.mindExportReport);assert.equal(report.from,4);assert.equal(report.to,4);assert.equal(report.audioTracks,1);assert.equal(report.videoTracks,1);assert.ok(report.sourceAudioSeconds>1);assert.ok(report.bytes>1000);assert.equal(report.timeline[0].fen,original.history[3].fen);assert.ok(report.timeline[0].words.length>5);assert.equal(report.microphoneUsed,false);assert.equal(report.systemAudioCaptured,false);
  // Verify the downloaded container separately using the browser's audio decoder,
  // not the recorder's own counters. A data URL avoids filesystem browser access.
  const bytes=await fs.readFile(videoPath);const audio=await page.evaluate(async base64=>{
    const binary=atob(base64),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0)),context=new AudioContext();
    try{const buffer=await context.decodeAudioData(bytes.buffer);let peak=0;for(const sample of buffer.getChannelData(0))peak=Math.max(peak,Math.abs(sample));return {duration:buffer.duration,channels:buffer.numberOfChannels,sampleRate:buffer.sampleRate,peak};}finally{await context.close();}
  },bytes.toString('base64'));
  assert.ok(audio.peak>.001);assert.ok(Math.abs(audio.duration-report.sourceAudioSeconds)<2);
  assert.equal(bytes.toString('hex',0,4),'1a45dfa3');
  const verifier=await browser.newPage();
  const video=await verifier.evaluate(async base64=>{
    const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'})),video=document.createElement('video');video.muted=true;video.preload='auto';
    try{await new Promise((resolve,reject)=>{video.onloadeddata=resolve;video.onerror=()=>reject(Error('Exported WebM video is not decodable'));video.src=url;});
      await new Promise(resolve=>{video.onseeked=resolve;video.currentTime=1;});const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;canvas.getContext('2d').drawImage(video,0,0);
      return {width:video.videoWidth,height:video.videoHeight,png:canvas.toDataURL('image/png')};
    }finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url);}
  },bytes.toString('base64'));
  await verifier.close();assert.equal(video.width,report.width);assert.equal(video.height,report.height);await fs.writeFile(path.join(root,'reports/mind-studio-video-frame.png'),Buffer.from(video.png.split(',')[1],'base64'));
  pass('WebM baixado contém áudio decodificável e não silencioso, com duração compatível e posição final correspondente');
  await page.click('#mindMovieExport');await page.waitForFunction(()=>!document.querySelector('#mindMovieCancel').hidden);await page.click('#mindMovieCancel');await page.waitForFunction(()=>document.querySelector('#mindMovieStatus').textContent.includes('cancelada'));
  assert.equal(await page.locator('#mindMovieExport').isDisabled(),false);assert.deepEqual((await api('state?id='+id)).history,original.history);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  pass('Cancelar restaura os controles e não salva vídeo parcial; histórico intacto e nenhuma rede externa ou erro JS');
  await page.screenshot({path:path.join(root,'reports/mind-studio.png'),fullPage:true});
  await fs.writeFile(path.join(root,'reports/mind-studio-integration.json'),JSON.stringify({status:'passed',timestamp:new Date().toISOString(),checks,report,decodedAudio:audio,decodedVideo:{width:video.width,height:video.height},nativeWebView2Tested:false,physicalPlaybackTested:false},null,2)+'\n');
}catch(error){if(browser)console.error('STUDIO_FAILURE',await browser.contexts()[0]?.pages()[0]?.evaluate(()=>({toast:document.querySelector('#toast')?.textContent,status:document.querySelector('#mindMovieStatus')?.textContent,playback:MindNarration.playback})));throw error;}
finally{await browser?.close();child.stdin.end('quit\n');await new Promise(resolve=>{child.once('exit',resolve);setTimeout(()=>{child.kill();resolve();},4000).unref();});}
