// Isolated design experiment. No production preference enables pawn rotation.
import fs from 'node:fs/promises';
import path from 'node:path';
import {flowHarness,root} from './flow-harness.mjs';
const h=await flowHarness('pawn-tilt-prototype-');
try{
 const initial='7k/8/8/8/8/8/4P3/7K w - - 0 1';
 const move=(await h.api('study',{fen:initial,moves:['e2e4']})).history[0];
 const page=await h.page();await page.waitForFunction(()=>Aurea.metrics);
 await page.evaluate(async({initial,move})=>{
  panel('Protótipo de inclinação do peão','Mesma translação FLOW, pausada no meio do lance; apenas o grupo interno da segunda peça recebe 1,2° de rotação.','<div id="tiltLayout" style="display:flex;flex-wrap:wrap;gap:24px"></div>');
  window.tiltProbes=[];window.tiltFrames=[];window.tiltPromises=[];
  for(const angle of [0,-1.2]){
   const card=document.createElement('section');card.innerHTML='<h2>'+angle+'°</h2><div class="flowPreview" style="width:360px"></div>';document.querySelector('#tiltLayout').append(card);
   const element=card.querySelector('.flowPreview'),cells=new Map();element.id='tilt-'+angle;theme5({...pref,squares:'aurea'},element);
   for(let y=0;y<8;y++)for(let x=0;x<8;x++){const cell=document.createElement('button'),sq=files[x]+(8-y);cell.className='square'+((x+y)%2?' dark':'');cells.set(sq,cell);element.append(cell);}
   const s=new ContextMotionEngine.Surface({element,cells,piece:p=>token5(p,'entalhe'),getDuration:()=>180,getOptions:()=>({...pref,motionCharacter:'precise'})});
   await s.present([{fen:initial,animate:false}]);window.tiltProbes.push(s);
   window.tiltPromises.push(s.present([{fen:move.fen,uci:move.uci,move,animate:true,sound:false}]));
   for(const a of s.animations){a.pause();a.currentTime=90;window.tiltFrames.push(a);}
   if(angle){const a=s.tokens.e4.querySelector('.pieceSculpt').animate([{transform:'rotate(0deg)'},{transform:'rotate('+angle+'deg)',offset:.5},{transform:'rotate(0deg)'}],{duration:180});a.pause();a.currentTime=90;window.tiltFrames.push(a);}
  }
 },{initial,move});
 const out=path.join(root,'reports/table-motion-preview');await fs.mkdir(out,{recursive:true});
 await page.screenshot({path:path.join(out,'tilt-automatic-comparison.png'),fullPage:true});
 await page.evaluate(async()=>{tiltFrames.forEach(a=>a.finish());await Promise.all(tiltPromises);tiltProbes.forEach(s=>s.dispose());});
 console.log('Automatic-motion tilt comparison captured without changing production behaviour.');
}finally{await h.close();}
