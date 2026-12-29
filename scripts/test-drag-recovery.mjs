import assert from 'node:assert/strict';
import {flowHarness,receipt} from './flow-harness.mjs';
import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs/promises';

const h=await flowHarness('drag-recovery-'),checks=[];
const pass=(label,detail)=>{checks.push({label,detail});console.log('OK',label);};
let page,lastDrag;const errors=[];
try{
  await fs.mkdir('reports',{recursive:true});
  await fs.unlink('reports/drag-recovery-failure.json').catch(e=>{if(e.code!=='ENOENT')throw e;});
  if(process.env.CCL_TEST_PIECES||process.env.CCL_TEST_CHARACTER)await h.api('prefs',{pieces:process.env.CCL_TEST_PIECES||'lab',motionCharacter:process.env.CCL_TEST_CHARACTER||'precise'});
  page=await h.page();
  page.on('pageerror',e=>errors.push(e.stack));
  await page.evaluate(()=>{pref.motion=true;pref.motionStyle='full';pref.flowMotion='classic';pref.confirmMove=false;});
  async function drag(from,to,{release=true}={}){
    lastDrag={from,to,release};
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForFunction(()=>canPlay());
    // Locator hover waits for a stable, visible cell that receives pointer
    // events, and scrolls it into view before we read destination coordinates.
    await page.locator(`[data-square=${from}]`).hover();
    await page.mouse.down();
    await page.waitForFunction(from=>drag?.from===from,from,{timeout:2500});
    const b=await page.locator(`[data-square=${to}]`).boundingBox();lastDrag.destination=b;
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:6});if(release)await page.mouse.up();
  }
  async function dragUci(uci){
    await drag(uci.slice(0,2),uci.slice(2,4));
    if(uci.length===5){
      await page.waitForFunction(()=>document.querySelector('#promotionModal').open);
      const label=await page.evaluate(type=>names[type],uci[4]);
      await page.getByRole('button',{name:label,exact:true}).click();
    }
  }
  async function lesson(){
    await page.evaluate(async()=>{await lessonPage(0);await mainMotion.wait();});
    const state=await page.evaluate(()=>({fen:game.initial,legal:game.legal,title:task.title,goal:task.goal}));
    return state;
  }
  async function atOrigin(square){
    await page.evaluate(()=>typeof PuzzleCoach!=='undefined'?PuzzleCoach.wait():Promise.resolve());
    await page.waitForFunction(square=>{
      const token=mainMotion.tokens[square],cell=surface.get(square);if(!token||!cell)return false;
      const t=token.getBoundingClientRect(),c=cell.getBoundingClientRect();
      return !token.classList.contains('drag')&&!token.style.transform&&token.getAnimations().every(a=>a.playState!=='running')&&Math.abs(t.x+t.width/2-c.x-c.width/2)<1&&Math.abs(t.y+t.height/2-c.y-c.height/2)<1;
    },square,{timeout:2500});
  }
  const initial=await lesson(),uci='a1b1';assert.ok(initial.legal.includes(uci));
  assert.ok(uci,'Lesson must offer a legal move that does not meet its castling goal');
  await page.evaluate(square=>window.rejectedToken=mainMotion.tokens[square],uci.slice(0,2));
  await drag(uci.slice(0,2),uci.slice(2,4));
  await page.waitForFunction(()=>!busy&&document.querySelector('#taskNote').textContent.includes('Tente novamente'));
  try{await atOrigin(uci.slice(0,2));}catch(error){await page.screenshot({path:'reports/drag-recovery-before.png'});throw error;}
  assert.equal(await page.evaluate(()=>game.initial),initial.fen);
  assert.equal(await page.evaluate(square=>mainMotion.tokens[square]===rejectedToken,uci.slice(0,2)),true);
  pass('Lance legal rejeitado pela aula volta visualmente à origem, sem clique extra nem alteração de FEN');

  for(let n=0;n<8;n++){
    await drag(uci.slice(0,2),uci.slice(2,4));await atOrigin(uci.slice(0,2));
    assert.equal(await page.evaluate(()=>game.initial),initial.fen);
  }
  pass('Oito rejeições consecutivas mantêm a mesma posição e não deixam peças flutuantes');

  await lesson();let heldResponse;
  const responseGate=new Promise(resolve=>heldResponse=resolve);
  await page.route('**/api/experience',async route=>{const data=route.request().postDataJSON();if(data?.cmd!=='lesson'||!data?.uci)return route.continue();const response=await route.fetch();await responseGate;await route.fulfill({response});});
  await drag('a1','b1');
  await page.waitForFunction(()=>busy&&mainMotion.tokens.a1.classList.contains('drag'));
  assert.equal(await page.evaluate(()=>!!mainMotion.tokens.a1.style.transform),true);
  heldResponse();await atOrigin('a1');await page.unroute('**/api/experience');
  pass('Arraste fica na posição solta durante a requisição e retorna quando a rejeição chega');

  await lesson();await page.route('**/api/experience',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Falha de teste: resposta indisponível'})}));
  await drag('a1','b1');await atOrigin('a1');await page.unroute('**/api/experience');
  assert.equal(await page.evaluate(()=>game.initial),initial.fen);
  pass('Erro HTTP na aula devolve a peça e mantém o tabuleiro utilizável');

  // Genuine puzzle from the shipped bank, including real server-side judgement.
  // Fixed shipped mate-in-one includes promotion alternatives, so the pointer
  // test always exercises the promotion chooser rather than sampling at random.
  const db=new DatabaseSync(path.join(h.profile,'data/tactics.sqlite3'),{readOnly:true});
  let puzzle;try{puzzle=db.prepare('SELECT id,fen,line FROM puzzles WHERE id=?').get('02GOZ');}finally{db.close();}
  assert.ok(puzzle);
  // The retry API requires an existing history entry. Seed only that history
  // in this disposable profile; the bank and server-side verdict stay real.
  const training=new DatabaseSync(path.join(h.profile,'data/training.sqlite3'));
  try{training.prepare('INSERT INTO attempts(pid,mode,stamp,result,seconds,hints,delta,rating,themes,difficulty,competitive) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(puzzle.id,'free',Math.floor(Date.now()/1000),'abandoned',1,0,0,1200,'mateIn1',1200,0);}finally{training.close();}
  await page.evaluate(async pid=>{await startPuzzle({mode:'free',pid},true);await mainMotion.wait();},puzzle.id);
  const puzzleState=await page.evaluate(()=>({fen:game.initial,legal:game.legal,token:attempt.token}));
  let wrong;
  for(const candidate of puzzleState.legal.filter(u=>u.length===5&&u!==puzzle.line.split(' ')[0])){
    const played=await h.api('study',{fen:puzzleState.fen,moves:[candidate]});
    if(!played.history[0].san.endsWith('#')){wrong=candidate;break;}
  }
  assert.ok(wrong,'Mate-in-one fixture must offer a legal move that does not give mate');
  await dragUci(wrong);
  await page.waitForFunction(()=>!busy&&(attempt.gradedResult==='wrong'||attempt.uncertain||attempt.done.length>0),null,{timeout:30000});
  const judged=await page.evaluate(()=>({result:attempt.result,gradedResult:attempt.gradedResult,uncertain:attempt.uncertain,fen:game.initial,done:attempt.done}));
  assert.equal(judged.fen,puzzleState.fen,'Fixture must exercise a rejected or inconclusive legal alternative');
  assert.equal(judged.result,null,'A rejected puzzle stays open for learning');assert.equal(await page.locator('#advance').count(),0);
  await atOrigin(wrong.slice(0,2));pass('Problema real: alternativa legal rejeitada/inconclusiva retorna sem alterar FEN',{pid:puzzle.id,uci:wrong,...judged});

  for(const response of ['wrong','uncertain','http']){
    await page.evaluate(async pid=>{await startPuzzle({mode:'free',pid},true);await mainMotion.wait();},puzzle.id);
    await page.route('**/api/tactic/move',async route=>{
      if(response==='http')return route.fulfill({status:503,contentType:'application/json',body:'{"error":"Falha de teste"}'});
      const a=await h.api('tactic/state',{});
      await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...a,result:response==='wrong'?'wrong':null,uncertain:response==='uncertain'})});
    });
    await dragUci(wrong);await atOrigin(wrong.slice(0,2));
    assert.equal(await page.evaluate(()=>game.initial),puzzleState.fen);
    await page.unroute('**/api/tactic/move');
    pass('Resposta controlada de problema: '+response+' devolve a peça');
  }

  // Sparse rook ending matching the reported visual symptom. The controlled
  // rejection keeps the authoritative FEN unchanged, as a wrong puzzle does.
  const rookFen='8/R5r1/p7/6pk/8/6PP/6K1/8 w - - 0 1';
  const rookPosition=await h.api('study',{fen:rookFen,moves:[]});
  await page.evaluate(({fen,legal})=>{const a={...attempt,fen,current:fen,done:[],legal,result:null,uncertain:false,check:false,token:'rook-drag-fixture'};window.rookAttempt=a;displayAttempt(a);}, {fen:rookFen,legal:rookPosition.legal});
  await page.evaluate(()=>mainMotion.wait());
  await page.route('**/api/tactic/move',async route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(await page.evaluate(()=>({...rookAttempt,result:'wrong'})))}));
  await drag('a7','a6');await atOrigin('a7');
  assert.equal(await page.evaluate(()=>game.initial),rookFen);
  assert.equal(await page.evaluate(()=>mainMotion.tokens.a6?.dataset.flowSymbol),'p');
  await page.screenshot({path:'reports/drag-recovery-rook-after.png'});
  await page.unroute('**/api/tactic/move');
  pass('Final de torres: captura rejeitada devolve a torre e preserva o peão e a FEN');

  await page.evaluate(({fen,legal})=>prepareTask({kind:'decision',id:0,token:'uncertain-drag-fixture',fen,legal},'Teste de decisão',''),{fen:initial.fen,legal:initial.legal});
  await page.evaluate(()=>mainMotion.wait());
  await page.route('**/api/experience',route=>route.fulfill({status:200,contentType:'application/json',body:'{"verdict":"uncertain","why":"Resposta controlada"}'}));
  await drag('a1','b1');await atOrigin('a1');assert.equal(await page.evaluate(()=>game.initial),initial.fen);
  await page.unroute('**/api/experience');pass('Decisão inconclusiva devolve a peça e mantém a posição');

  await page.evaluate(async fen=>{await openStudy(fen);await mainMotion.wait();},initial.fen);
  await page.route('**/api/study',route=>route.fulfill({status:503,contentType:'application/json',body:'{"error":"Falha de teste no estudo"}'}));
  await drag('a1','b1');await atOrigin('a1');assert.equal(await page.evaluate(()=>game.initial),initial.fen);
  await page.unroute('**/api/study');pass('Falha HTTP na análise livre devolve a peça e não causa exceção não tratada');
  await drag('a1','b1');await page.waitForFunction(()=>!busy&&!mainMotion.busy&&!!mainMotion.tokens.b1);await atOrigin('b1');
  pass('Análise livre aceita o próximo lance depois da recuperação');

  await lesson();await page.evaluate(()=>pref.confirmMove=true);await drag('a1','b1');
  await page.waitForFunction(()=>document.querySelector('#confirmModal').open);await page.keyboard.press('Escape');await atOrigin('a1');
  await page.evaluate(()=>pref.confirmMove=false);pass('Cancelar a confirmação devolve a peça sem enviar o lance');

  const promotionFen='7k/P7/8/8/8/8/8/7K w - - 0 1',promotionPosition=await h.api('study',{fen:promotionFen,moves:[]});
  await page.evaluate(({fen,legal})=>{pref.autoqueen=false;prepareTask({kind:'lesson',id:0,fen,legal},'Promoção de teste','');},{fen:promotionFen,legal:promotionPosition.legal});
  await page.evaluate(()=>mainMotion.wait());await drag('a7','a8');await page.waitForFunction(()=>document.querySelector('#promotionModal').open);
  await page.keyboard.press('Escape');await atOrigin('a7');pass('Cancelar a promoção devolve o peão');
  await page.route('**/api/experience',route=>route.fulfill({status:200,contentType:'application/json',body:'{"ok":false,"why":"Promoção rejeitada no exercício de teste"}'}));
  await drag('a7','a8');await page.locator('#promotion button').first().click();await atOrigin('a7');
  assert.equal(await page.evaluate(()=>game.initial),promotionFen);await page.unroute('**/api/experience');
  pass('Promoção rejeitada pela aula devolve o peão mesmo após a escolha da peça');

  await lesson();await drag('a1','b1',{release:false});
  await page.evaluate(()=>board.dispatchEvent(new PointerEvent('pointercancel',{pointerId:drag.id,bubbles:true})));
  await page.mouse.up();await atOrigin('a1');assert.equal(await page.evaluate(()=>game.initial),initial.fen);
  pass('Cancelamento do ponteiro devolve a peça a partir da posição real');
  await drag('a1','b1',{release:false});
  await page.evaluate(()=>board.releasePointerCapture(drag.id));await page.mouse.move(2,2);await page.mouse.up();await atOrigin('a1');
  pass('Perda de captura do mouse não deixa arraste preso');

  await page.evaluate(()=>{pref.flowMotion='cinematic';});
  await drag('a1','b1');await page.waitForFunction(()=>!busy&&!mainMotion.tokens.a1.classList.contains('drag'));
  await drag('a1','d1',{release:false});
  assert.equal(await page.evaluate(()=>mainMotion.tokens.a1.classList.contains('drag')&&!!mainMotion.tokens.a1.style.transform),true);
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(()=>mainMotion.tokens.a1.classList.contains('drag')&&!!mainMotion.tokens.a1.style.transform),true);
  await page.mouse.up();await atOrigin('a1');
  pass('Novo arraste durante a animação de devolução não é apagado por callbacks antigos');

  for(const mode of ['off','reduced']){
    await page.evaluate(mode=>{pref.motionStyle=mode;},mode);
    await drag('a1','b1');await atOrigin('a1');
    pass('Devolução respeita preferência de animação '+mode);
  }
  await page.evaluate(()=>{pref.motionStyle='full';pref.flowMotion='classic';});
  await lesson();await drag('e1','g1');
  await page.waitForFunction(()=>document.querySelector('#taskNote').textContent.includes('Objetivo cumprido')&&!busy&&!mainMotion.busy);
  await atOrigin('g1');await atOrigin('f1');assert.equal(await page.evaluate(()=>!!mainMotion.tokens.e1),false);
  pass('Lance correto continua sendo aceito: roque termina com rei e torre nas casas corretas');
  assert.deepEqual(errors,[]);
  await page.screenshot({path:'reports/drag-recovery-after.png'});
  await receipt('drag-recovery.json',{status:'passed',checks,errors,nativeWebView2Tested:false});
}catch(error){
  const state=await page?.evaluate(()=>({busy,canPlay:!!canPlay(),motionBusy:mainMotion.busy,scene,game,attempt,prefs:{drag:pref.drag,click:pref.click,confirmMove:pref.confirmMove},board:board.getBoundingClientRect().toJSON(),viewport:{width:innerWidth,height:innerHeight,scrollY},drag:drag&&{from:drag.from,moved:drag.moved},dialogs:[...document.querySelectorAll('dialog[open]')].map(e=>e.id),note:document.querySelector('#puzzleNote')?.textContent})).catch(e=>({error:e.message}));
  await fs.writeFile('reports/drag-recovery-failure.json',JSON.stringify({status:'failed',error:error.stack,lastDrag,state,errors},null,2)+'\n');
  await page?.screenshot({path:'reports/drag-recovery-before.png'}).catch(()=>{});
  console.error('Drag failure state:',JSON.stringify(state));throw error;
}finally{await h.close();}
