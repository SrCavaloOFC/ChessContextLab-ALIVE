import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {flowHarness,root,receipt} from './flow-harness.mjs';
const h=await flowHarness('table-motion-preview-'),checks=[],errors=[];
// Legality probes use another disposable profile. The real active game keeps
// its normal assistance lock throughout the preview test.
const validator=await flowHarness('table-motion-legality-');
const pass=text=>{checks.push(text);console.log('OK',text);};
try{
 const g=await h.api('start',{mode:'local',side:'white'}),before=await h.api('aurea');
 const page=await h.page({setup:page=>page.on('pageerror',e=>errors.push(e.message))});
 await page.evaluate(async g=>{show(g);await mainMotion.wait();},g);
 await page.evaluate(()=>FlowUI.quickSettings());
 for(const kind of ['precise','tactile','expressive']){
  await page.selectOption('#flowQuick [data-quick=motionCharacter]',kind);await page.evaluate(()=>FlowUI.pendingSave);
  assert.equal(await page.getAttribute('#flowPreview','data-flow-character'),kind);
 }
 await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>FlowUI.updatePreview());
 assert.equal(await page.getAttribute('#flowPreview','data-flow-character'),'precise');
 await page.emulateMedia({reducedMotion:'no-preference'});await page.evaluate(()=>FlowUI.updatePreview());
 await page.evaluate(()=>{window.savedProfile=pref.flowMotion;});
 await page.selectOption('#flowQuick [data-quick=flowMotion]','instant');await page.evaluate(()=>FlowUI.pendingSave);
 assert.equal(await page.getAttribute('#flowPreview','data-flow-character'),'precise');
 await page.selectOption('#flowQuick [data-quick=flowMotion]','classic');await page.evaluate(()=>FlowUI.pendingSave);
 pass('Três caracteres usam o mesmo FLOW; duração zero e redução de movimento desativam os acentos');
 const start=await page.evaluate(()=>({surfaces:ContextMotionEngine.boards.length,fen:game.initial,id:game.id}));
 for(const type of ['q','r','b','n']){
  await page.click('[data-preview=promotion]');
  const legal=await validator.api('study',{fen:'7k/P7/8/8/8/8/8/7K w - - 0 1',moves:['a7a8'+type]});
  await page.click(`[data-preview-piece=${type}]`);
  await page.waitForFunction(type=>ContextMotionEngine.boards.find(s=>s.element.id==='flowPreview').tokens.a8?.dataset.flowSymbol===type.toUpperCase(),type);
  assert.equal(await page.evaluate(()=>ContextMotionEngine.boards.find(s=>s.element.id==='flowPreview').set.a8),type.toUpperCase());
  assert.match(legal.history[0].san,new RegExp('='+type.toUpperCase()));
 }
 await page.click('[data-preview=promotion]');await page.click('[data-preview=cancel-promotion]');
 assert.equal(await page.evaluate(()=>ContextMotionEngine.boards.find(s=>s.element.id==='flowPreview').requested.fen),await page.evaluate(()=>startFen));
 assert.deepEqual(await h.api('state?id='+g.id),g);
 const after=await h.api('aurea');assert.equal(after.validAttempts,before.validAttempts);assert.equal(after.uniqueSolved,before.uniqueSolved);
 pass('Promoção legal nas quatro peças e cancelamento usam uma superfície isolada, sem modificar partida ou progressão');
 const audio=await page.evaluate(()=>{
  wake();const results=[];
  const originalTone=tone;let rejectedScope;
  try{tone=(name,o)=>{if(name==='illegal')rejectedScope=o?.audioScope;return originalTone(name,o);};for(const sq of ['a2','a3'])document.querySelector('#flowPreview [data-square='+sq+']').click();}
  finally{tone=originalTone;}
  if(rejectedScope!=='preview')throw Error('Rejected preview move escaped its audio scope');
  for(const pack of ['wood','original']){
   ContextResonance.cancel();const voices=[],key=pack==='original'?'createOscillator':'createBufferSource',original=ac[key].bind(ac);
   ac[key]=()=>{const voice=original(),stop=voice.stop.bind(voice);voice.stopCalls=0;voice.stop=(...args)=>{voice.stopCalls++;return stop(...args);};voices.push(voice);return voice;};
   try{
    const o={...pref,pack,mute:false,volume:37,disabled:[]};tone('capture',{...o,audioScope:'game'});tone('capture',{...o,audioScope:'preview'});
    const game=voices.filter(v=>v.cclAudioScope==='game'),preview=voices.filter(v=>v.cclAudioScope==='preview'),counts=game.map(v=>v.stopCalls);
    dispatchEvent(new CustomEvent('flow:cancel',{detail:{board:'flowPreview',reason:'test'}}));
    results.push({pack,game:game.length,preview:preview.length,gamePreserved:game.every((v,i)=>v.stopCalls===counts[i]),previewStopped:preview.every(v=>v.stopCalls>(pack==='original'?1:0))});
   }finally{ac[key]=original;ContextResonance.cancel();}
  }
  return results;
 });
 for(const r of audio){assert.ok(r.game>0&&r.preview>0);assert.equal(r.gamePreserved,true);assert.equal(r.previewStopped,true);}
 pass('Cancelar a prévia descarta suas vozes pendentes sem interromper o som da partida, inclusive no pacote Original');
 await page.click('#flowQuick form button');await page.waitForFunction(count=>ContextMotionEngine.boards.length===count,start.surfaces-1);assert.equal(await page.evaluate(()=>ContextMotionEngine.boards.length),start.surfaces-1);
 // Same legal en-passant, castling and promotion paths in each drawing family.
 const scenarios=[
  {fen:'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1',moves:['e1g1'],pieces:{g1:'K',f1:'R'}},
  {moves:['e2e4','a7a6','e4e5','d7d5','e5d6'],pieces:{d6:'P'},absent:'d5'},
  {fen:'7k/P7/8/8/8/8/8/7K w - - 0 1',moves:['a7a8n'],pieces:{a8:'N'}}
 ];
 for(const scenario of scenarios){
  const position=await validator.api('study',{fen:scenario.fen,moves:scenario.moves});
  const prior=position.history.length>1?position.history.at(-2).fen:scenario.fen;
  const result=await page.evaluate(async ({prior,move,pieces,absent})=>{
   const host=document.createElement('div');host.className='flowPreview';host.id='motionProbe';host.style.cssText='position:fixed;left:240px;top:150px;width:400px';document.body.append(host);
   const cells=new Map();for(let y=0;y<8;y++)for(let x=0;x<8;x++){const sq=files[x]+(8-y),cell=document.createElement('button');cell.className='square';cells.set(sq,cell);host.append(cell);}
   const o={...pref,pieces:'entalhe',motionCharacter:'expressive',flowMotion:'classic'},s=new ContextMotionEngine.Surface({element:host,cells,piece:p=>token5(p,o.pieces),getOptions:()=>o,getDuration:()=>ContextMotionEngine.duration(o)});
   try{await s.present([{fen:prior,animate:false}]);await s.present([{fen:move.fen,uci:move.uci,move,animate:true}]);for(const [sq,symbol]of Object.entries(pieces))if(s.tokens[sq]?.dataset.flowSymbol!==symbol)throw Error('Wrong landed piece '+sq);if(absent&&s.tokens[absent])throw Error('En passant victim remains');const held=s.tokens[Object.keys(pieces)[0]],identity=held;s.holdDrag(held);held.style.transform='translate(9px,4px)';o.pieces='flat';s.refreshAppearance();if(identity!==held||!held.classList.contains('drag')||held.style.transform!=='translate(9px, 4px)'){
     if(identity!==held||!held.classList.contains('drag')||!held.style.transform)throw Error('Family change lost held token');
    }await s.returnDrag(held);return {status:'passed',pieces:pieces,family:held.dataset.pieceFamily};}
   finally{s.dispose();host.remove();}
  },{prior:prior||await page.evaluate(()=>startFen),move:position.history.at(-1),pieces:scenario.pieces,absent:scenario.absent});
  assert.equal(result.status,'passed');assert.equal(result.family,'flat');
 }
 pass('Roque, en passant e promoção preservam destino, captura e identidade ao trocar conjunto durante um arraste');
 const interrupted=await page.evaluate(async()=>{
  const host=document.createElement('div');host.id='characterResizeProbe';host.className='flowPreview';host.style.cssText='position:fixed;left:100px;top:100px;width:400px';document.body.append(host);
  const cells=new Map();for(let y=0;y<8;y++)for(let x=0;x<8;x++){const el=document.createElement('button');el.className='square';host.append(el);cells.set(files[x]+(8-y),el);}
  const options={...pref,pieces:'entalhe',motionCharacter:'expressive',flowMotion:'cinematic'},s=new ContextMotionEngine.Surface({element:host,cells,piece:p=>token5(p,options.pieces),getOptions:()=>options,getDuration:()=>ContextMotionEngine.duration(options)});
  try{
   await s.present([{fen:startFen,animate:false}]);const pawn=s.tokens.e2,fen='rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
   const landed=s.present([{fen,uci:'e2e4',move:{uci:'e2e4'},animate:true}]);
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   options.pieces='ink';options.motionCharacter='tactile';s.refreshAppearance();
   if(s.tokens.e4!==pawn||pawn.dataset.pieceFamily!=='ink')throw Error('Set switch replaced moving SVG');
   host.style.width='480px';await landed;await s.wait();
   if(JSON.stringify(s.set)!==JSON.stringify(parseFen(fen))||host.querySelectorAll('.piece').length!==32||s.tokens.e4?.style.transform||host.querySelector('.ghost5'))throw Error('Resize lost logical position');
   s.getDuration=()=>0;s.syncStyle();if(host.dataset.flowCharacter!=='precise')throw Error('Instant presentation retained accents');
   await s.present([{fen:startFen,animate:false}]);s.getDuration=()=>180;options.motionCharacter='expressive';
   const changed=s.present([{fen,uci:'e2e4',move:{uci:'e2e4'},animate:true}]);await new Promise(r=>requestAnimationFrame(r));
   options.motionCharacter='precise';s.syncStyle();await changed;
   if(s.accents.size)throw Error('Old character applied an accent after it was disabled');
   return {identity:true,logicalFen:true,noGhosts:true,instantIsPrecise:true,changedCharacterHonoured:true};
  }finally{s.dispose();host.remove();}
 });
 assert.deepEqual(interrupted,{identity:true,logicalFen:true,noGhosts:true,instantIsPrecise:true,changedCharacterHonoured:true});
 pass('Troca de família e caráter durante movimento automático preserva o SVG; redimensionar recupera a FEN lógica e duração zero remove acentos');
 await fs.mkdir(path.join(root,'reports/table-motion-preview'),{recursive:true});
 // Visual prototype only: deliberately not part of the production character.
 await page.evaluate(()=>{const d=document.createElement('dialog');d.id='tiltComparison';d.innerHTML='<h2>Comparação de protótipo</h2><div style="display:flex;gap:24px">'+[0,-1.2].map(angle=>'<div><div style="width:140px;height:140px;background:#59676f">'+piece('P','entalhe').replace('<g class="pieceSculpt">','<g class="pieceSculpt" style="transform:rotate('+angle+'deg)">')+'</div><p>'+angle+'°</p></div>').join('')+'</div>';document.body.append(d);d.showModal();});
 await page.screenshot({path:path.join(root,'reports/table-motion-preview/tilt-prototype.png')});await page.evaluate(()=>document.querySelector('#tiltComparison').remove());
 assert.deepEqual(errors,[]);await receipt('table-motion-preview.json',{status:'passed',checks,errors,audioIsolation:audio,physicalAudioAudition:false,tiltPrototype:'Comparison captured; not enabled in production'});
}finally{await h.close();await validator.close();}
