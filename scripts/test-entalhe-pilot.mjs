import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {flowHarness,root,receipt} from './flow-harness.mjs';
const h=await flowHarness('entalhe-pilot-'),checks=[],errors=[];
const pass=text=>{checks.push(text);console.log('OK',text);};
const images=path.join(root,'reports/entalhe-pilot');await fs.mkdir(images,{recursive:true});
try{
 for(const p of 'PNBRQKpnbrqk'){
  const file=path.join(root,'src-alive/resources/static/pieces/entalhe',(p===p.toUpperCase()?'white-':'black-')+p.toLowerCase()+'.svg');
  const svg=await fs.readFile(file,'utf8');assert.match(svg,/CC0-1.0/);assert.ok(svg.includes(`data-piece-symbol="${p}"`));assert.ok(!/\bid=|<image|<text|https?:/.test(svg));
 }
 pass('Doze SVGs originais completos, sem fontes, imagens externas ou IDs duplicáveis');
 const page=await h.page({setup:page=>page.on('pageerror',e=>errors.push(e.message))});await page.waitForFunction(()=>Aurea.metrics);
 const theme=await page.getAttribute('body','data-aurea');
 await page.evaluate(async()=>{await savePrefs({...TableStyles.pilot.components,autoReview:false});});
 assert.equal(await page.getAttribute('body','data-aurea'),theme);
 for(const [index,line]of [
  ['f2f3','e7e5','g2g4','d8h4'],
  ['e2e4','e7e5','f1c4','b8c6','d1h5','g8f6','h5f7']
 ].entries()){
  const game=await h.api('start',{mode:'local',side:'white'});
  await page.evaluate(async g=>{show(g);await mainMotion.wait();},game);
  assert.equal(await page.locator('#chessboard .piece[data-piece-family=entalhe]').count(),32);
  for(const uci of line){
   const prior=await page.evaluate(()=>game.history.length);
   await page.locator(`#chessboard [data-square=${uci.slice(0,2)}]`).click();
   await page.locator(`#chessboard [data-square=${uci.slice(2,4)}]`).click();
   await page.waitForFunction(n=>!busy&&game.history.length===n,prior+1);await page.evaluate(()=>mainMotion.wait());
  }
  const finished=await h.api('state?id='+game.id);assert.equal(finished.finished,true);assert.ok(finished.history.at(-1).san.includes('#'));
  assert.deepEqual(finished.history.map(m=>m.uci),line);await page.screenshot({path:path.join(images,`complete-game-${index+1}.png`)});
 }
 pass('Mesa piloto Áurea: duas partidas completas pela interface terminam em mate, sem duplicar lances');
 await page.evaluate(()=>{
  const gallery=document.createElement('dialog');gallery.id='entalheGallery';gallery.style.cssText='width:min(1000px,95vw);max-height:95vh;overflow:auto';
  gallery.innerHTML='<h2>Entalhe · doze peças originais</h2><div style="display:grid;grid-template-columns:repeat(6,1fr);gap:10px">'+[...'PNBRQKpnbrqk'].map(p=>'<div style="background:'+(p===p.toUpperCase()?'#767263':'#e7ddc5')+';text-align:center;padding:8px"><div style="width:96px;height:96px;margin:auto">'+piece(p,'entalhe')+'</div><small>'+names[p.toLowerCase()]+' · '+(p===p.toUpperCase()?'claras':'escuras')+'</small></div>').join('')+'</div>';
  document.body.append(gallery);gallery.showModal();
 });
 await page.screenshot({path:path.join(images,'family.png')});await page.evaluate(()=>document.querySelector('#entalheGallery').remove());
 await page.evaluate(async()=>{await openStudy(startFen);await mainMotion.wait();});
 for(const [pieces,scale,squares]of [['entalhe',65,'aurea'],['entalhe',91,'aureaWalnut'],['entalhe',100,'obsidian'],['lab',91,'aurea'],['flat',91,'aurea'],['ink',91,'aurea']]){
  await page.evaluate(async values=>{await savePrefs(values);renderBoard();await mainMotion.wait();},{pieces,pieceScale:scale,squares});
  assert.equal(await page.locator(`#chessboard .piece[data-piece-family=${pieces}]`).count(),32);
  await page.screenshot({path:path.join(images,`${pieces}-${scale}-${squares}.png`)});
 }
 pass('Conjunto novo nas três escalas e nos tabuleiros Áurea, Nogueira e Obsidiana; três conjuntos anteriores preservados');
 await page.evaluate(()=>FlowUI.quickSettings());await page.selectOption('#flowQuick [data-quick=pieces]','entalhe');await page.evaluate(()=>FlowUI.pendingSave);
 assert.equal(await page.locator('#flowPreview .piece[data-piece-family=entalhe]').count(),32);
 await page.click('#flowQuick form button');
 assert.deepEqual(errors,[]);pass('Prévia FLOW e configurações rápidas exibem Entalhe sem criar outra partida');
 await receipt('entalhe-pilot.json',{status:'passed',checks,errors,inspection:'Screenshots produced for visual review; no physical audio audition claimed'});
}finally{await h.close();}
