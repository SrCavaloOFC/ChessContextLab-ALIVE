import {testProfile} from './test-profile.mjs';
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '..');
const resources = process.env.CCL_ALIVE_RESOURCES || path.join(root, 'src-alive/resources');
const exe = process.env.CCL_ALIVE_APP || path.join(root, 'target/debug/chess-context-lab-alive.exe');
const profile = await testProfile(root,'alive-test-');
const child = spawn(exe, ['--server-test','--data-dir',profile,'--resources',resources], { windowsHide:true, stdio:['pipe','pipe','pipe'] });
child.stderr.on('data', chunk=>process.stderr.write(chunk));
const output=createInterface({input:child.stdout});
const port=await new Promise((resolve,reject)=>{output.once('line',resolve);child.once('exit',code=>reject(Error('Backend terminou: '+code)));});
const base=`http://127.0.0.1:${port}`;
async function api(route,body) {
    const response=await fetch(`${base}/api/${route}`, body===undefined?{}:{method:'POST',headers:{'X-Chess-Lab':'1','Content-Type':'application/json'},body:JSON.stringify(body)});
    const result=await response.json();
    if (!response.ok) throw Error(`${route}: ${result.error}`);
    return result;
}
const recorded=[];
const done=label=>{recorded.push(label);console.log('OK',label);};
let browser;
try {
    await api('settings',{threads:1,hash:32,skill:8,depth:10,multipv:2,search_ms:450});
    const dashboard=await api('dashboard');
    assert.equal(dashboard.bank,102347);assert.equal(dashboard.bots.length,32);assert.equal(dashboard.endings.length,16);assert.equal((await api('health')).total,5004);
    const library=await api('games?player=morphy&year=1858&min=17&max=17');assert.deepEqual(library.ids,[2]);
    done('Catálogos ALIVE, motor real e filtros');
    browser=await chromium.launch({executablePath:process.env.CCL_TEST_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
    const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`)});
    page.on('request',r=>{if(!r.url().startsWith(base+'/')) errors.push('Rede externa: '+r.url())});
    page.setDefaultTimeout(15000);
    const click=(s)=>page.click(s);
    const loc=(s)=>page.locator(s);
    const wait=(expr,arg)=>page.waitForFunction(expr,arg,{timeout:20000});
    const text=async(s,part)=>wait(([s,part])=>document.querySelector(s)?.textContent.includes(part),[s,part]);
    async function go(name){await wait(()=>!busy&&!mainMotion.busy);await page.evaluate(name=>go(name),name);await wait(name=>scene===name,name);}
    async function play(uci){await click(`[data-square="${uci.slice(0,2)}"]`);await click(`[data-square="${uci.slice(2,4)}"]`);if(uci.length>4)await click(`#promotion button:nth-child(${1+'qrbn'.indexOf(uci[4])})`);}
    await page.goto(base);
    await wait(()=>!!dash&&!!document.querySelector('.miniBoard5'));
    await page.screenshot({path:path.join(root,'reports','alive-home.png'),fullPage:true});
    await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.evaluate(()=>speed()),0);await page.emulateMedia({reducedMotion:'no-preference'});
    await click('#spot5 .miniBoard5');
    if(await loc('#aureaHome').count()){await click('#play');await click('#aureaSubnav [data-go=rivals]');}
    else await click('.flow5 [data-go=rivals]');
    await click('#fav5');await text('#fav5','Desafixar');
    await click('.mini4 [data-bot]');await click('[data-color=white]');await click('#start');await wait(()=>game?.bot===0&&!busy);
    for(const sound of ['rain','soft']){await page.selectOption('#soundscape',sound);await wait(v=>ambient5?.mode===v&&ac.state==='running',sound);}
    await play('f2f3');await wait(()=>game?.history.length===2&&!game.pending&&!busy);
    await click('#resign');await click('#yes');await wait(()=>game?.finished&&!!game.review);
    const parent=await page.evaluate(()=>game.id);assert.equal(await page.evaluate(()=>game.duel5.losses),1);
    await click('[data-step=prev]');
    await page.screenshot({path:path.join(root,'reports','alive-review.png'),fullPage:true});
    done('Início original, Rivals, bot, partida e revisão automática');
    await click("#summary4 button:has-text('Multiverse')");await page.selectOption('#fork5','1');await click('#branch5');await wait(()=>game?.mode==='branch'&&!busy);
    await play('e2e4');await wait(()=>game.history.length===2&&!game.pending&&!busy);await click('#finish');await click('#yes');await wait(()=>!!game?.comparison5?.new.label);
    await text('#compare5','f3');await text('#compare5','e4');
    await click("#summary4 button:has-text('Multiverse')");await click('.sheet5 summary');await loc('#title5').fill('Outro plano');await click('#update5');await text('#lines5','Outro plano');
    const download=page.waitForEvent('download');await click('#rav5');const pgn=await download;assert.match(await fs.readFile(await pgn.path(),'utf8'),/Outro plano/);
    await click(`[data-line5="${parent}"]`);await wait(id=>game?.id===id,parent);
    done('Multiverse, comparação, edição, retorno e exportação PGN');
    await click('[data-step=prev]');await click('text=Investigar a posição');await wait(()=>task?.kind==='investigate'&&!!document.querySelector('#targets5'));await click('[data-square=f2]');await text('#targets5','f2');await click('[data-square=f2]');await click('#check5');
    await click('#retry5');await wait(()=>task?.kind==='drill-1');await play('e2e4');await text('#taskNote','prof.');
    await go('coach');await page.selectOption('[data-delay]','done');await text('[data-drill]','Concluído');await go('journey');await click('[data-node="8"]');await text('#node5 .large','de 1');
    await click('[data-node="7"]');await click('#node5 [data-game]');await click("#summary4 button:has-text('Context Studio')");await page.selectOption('#ratio5','0.8');await loc('#subtitle5').fill('Uma nova alternativa');await click('#prev5');
    await page.selectOption('#speed5','300');await click('#auto5');await wait(()=>document.querySelector('#step5').value==='2');
    for(const ext of ['png','jpg','gif','webm']){if(!await loc(`#${ext}5`).count())continue;const downloadPromise=page.waitForEvent('download',{timeout:24000});await click(`#${ext}5`);const file=await downloadPromise;assert.ok((await fs.stat(await file.path())).size>500);}
    await click('.sheet5 .icon');
    done('Investigação, exercícios, revisão espaçada, Journey e Context Studio');
    await go('home');if(await loc('#aureaHome').count())await click('#play');await click('[data-go=arena]');await page.selectOption('#season5','month');await click('#create5');await click('.seasons5 summary');await click('#nextCup5');await wait(()=>!!game?.cup&&!busy);
    assert.ok(await loc('#restart').isDisabled());await click('#resign');await click('#yes');await click("#summary4 button:has-text('Tabela da Arena')");await text('.matches5','0-1');
    await click('.hub5 [data-go=universe]');await page.selectOption('#person5','Paul Morphy');assert.equal(await loc('[data-study5]').count(),1);await text('.author5','Nova Orleans');
    await click('[data-lesson5]');await wait(()=>game?.aux==='task'&&task.id===9);await play('b1c3');await text('#taskNote','Objetivo cumprido');
    await click('#extra [data-go=universe]');await page.selectOption('#person5','Paul Morphy');await click('[data-study5]');await click('.studio .timeline button:nth-child(3)');await wait(()=>study.index===1&&!busy);
    await click(".studio summary:has-text('Guardar')");await loc('#nameStudy5').fill('Ópera');await loc('#commentStudy5').fill('Iniciativa');await loc('[data-square=e4]').click({button:'right'});await click('#saveStudy5');await text('#toast','Estudo salvo no seu perfil.');
    await click('#extra [data-go=notebook]');await click('[data-study-note]');await wait(()=>game?.aux==='study'&&marks.length===1&&study.index===1);
    done('Arena, Universe, Academia histórica, estudo, marcação e diário');
    await go('journey');await click('.hub5 [data-go=blind]');for(const kind of ['memory','flash','reconstruct']){await page.selectOption('#seconds5','3');await click(`[data-blind=${kind}]`);if(kind!=='flash')await click('#hide5');await wait(()=>task?.phase==='answer');assert.equal(await loc('#chessboard .piece').count(),0);if(kind==='memory'){await click('[data-brush=K]');await click('[data-square=f4]');await click('#check5');}else await loc('[data-choice5]').first().click();await click('#extra [data-go=blind]');}
    await click('[data-go=blindgame]');await click('[data-color=white]');await click('#start');await wait(()=>game?.mask==='all'&&!busy);await loc('#san5').fill('Nf3');await loc('#san5').press('Enter');await wait(()=>game.history.length===2&&!game.pending&&!busy);assert.equal(await page.evaluate(()=>game.history[0].uci),'g1f3');
    await page.reload();await wait(()=>game?.mask==='all'&&!busy);await click('#peek5');await click('#resign');await click('#yes');await text('#summary4','1 ajuda');
    done('Blind, percepção, SAN, retomada e ajuda registrada');
    for(const mode of ['custom','odds']){await go('play');await click(`[data-go=${mode}]`);await click('[data-color=white]');await click('#start');await wait(mode=>game?.mode===mode&&!busy,mode);await click('#finish');await click('#yes');await wait(()=>game?.finished);}
    for(const width of [1440,1024,768,390]){await page.setViewportSize({width,height:850});for(const name of ['home','journey','blind','rivals','universe','arena','notebook']){await go(name);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=0,`${name} ${width}`);}}
    done('Odds Chess, FEN, navegação nas sete áreas e quatro larguras');
    const tableDir=path.resolve(process.env.CCL_SYZYGY_TABLES||path.join(root,'reports','syzygy-test-tables'));
    if(await fs.stat(path.join(tableDir,'KQvK.rtbw')).catch(()=>null)){
        await page.setViewportSize({width:1440,height:920});
        await click('#settings');if(await loc('[data-aurea-category=engine]').count())await click('[data-aurea-category=engine]');await loc('#tableDir').fill(tableDir);await click('#options button:has-text("Salvar configurações")');
        await wait(()=>!document.querySelector('#settingsModal').open&&health.table_count>0);
        await click('#settings');if(await loc('[data-aurea-category=engine]').count())await click('[data-aurea-category=engine]');await text('#tableCount','arquivos detectados');
        assert.match(await loc('#tableCount').textContent(),/^[1-9]\d*/);await click('#settingsModal .close');
        await click('#analysis');await wait(()=>game?.aux==='study'&&!!document.querySelector('#fen'));
        await click('.studio summary:has-text("FEN e PGN")');await loc('#fen').fill('7k/8/8/8/8/8/2Q5/K7 w - - 0 1');await click('#loadFen');
        await wait(()=>study?.fen.startsWith('7k/8/8/8/8/8/2Q5/K7'));
        await click('#evaluate');await text('#lines','Syzygy');await text('#lines','DTZ');assert.ok(await loc('#lines .pv').count()>0);
        done('Configuração Syzygy e exibição WDL/DTZ na interface original');
    }
    assert.deepEqual(errors,[]);
    await fs.writeFile(path.join(root,'reports','alive-integration.json'),JSON.stringify({status:'passed',steps:recorded,profile,exe},null,2));
} finally {
    await browser?.close();child.stdin.end('quit\n');await new Promise(resolve=>{child.once('exit',resolve);setTimeout(()=>{child.kill();resolve();},3000).unref();});
}
