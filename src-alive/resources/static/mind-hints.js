"use strict";
const MindHints=(()=>{
  const q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)],call=d=>api('mind',d);
  let generation=0,session=null,current=null;
  function clear(){generation++;session=null;current=null;qa('.mindHintRegion,.mindHintPiece').forEach(node=>node.classList.remove('mindHintRegion','mindHintPiece'));}
  function marks(){
    qa('.mindHintRegion,.mindHintPiece').forEach(node=>node.classList.remove('mindHintRegion','mindHintPiece'));
    if(!q('#mindTryForm')||!current)return;
    for(const square of current.region)q('#mindBoard [data-sq="'+square+'"]')?.classList.add('mindHintRegion');
    for(const square of current.squares)q('#mindBoard [data-sq="'+square+'"]')?.classList.add('mindHintPiece');
  }
  function summary(info){
    const text=q('#mindAssistanceSummary');if(!text)return;
    text.textContent='Registro desta posição: nível máximo '+info.level+' de 6; '+info.requests+' interações de ajuda/demonstração.'+(info.solution_revealed?' A solução já foi disponibilizada.':'')+' Uma revisão não comprova solução independente.';
  }
  function draw(hint){
    const area=q('#mindTryResult');if(!area)return;
    area.innerHTML='<p><b>Dica '+hint.level+' de 6</b> · '+esc(hint.text)+'</p><small>'+esc(hint.notice)+'</small>';
    const listen=document.createElement('button');listen.type='button';listen.textContent='Ouvir esta dica';listen.onclick=()=>{MindNarration.activate();MindNarration.stop();MindNarration.read({cmd:'speechPreview',text:hint.text}).catch(error=>message(error.message));};area.append(listen);
    if(hint.positions.length){
      let index=0;const frame=document.createElement('div');frame.innerHTML='<p>'+(hint.demo_kind==='reply_after_original_move'?'Ameaça/resposta após o lance original · tabuleiro separado':'Solução calculada · tabuleiro separado')+'</p><div id="mindHintDemo" class="miniBoard5" role="img" aria-label="Demonstração da dica"></div><div class="mindToolbar"><button type="button" id="mindHintPrev">Anterior</button><output id="mindHintAt" aria-live="polite"></output><button type="button" id="mindHintNext">Próximo</button></div>';area.append(frame);
      const paint=()=>{const fen=hint.positions[index];q('#mindHintDemo').innerHTML=miniature5(fen);q('#mindHintDemo').setAttribute('aria-label','Demonstração. '+Object.entries(parseFen(fen)).map(([square,piece])=>names[piece.toLowerCase()]+' '+(isWhite(piece)?'das brancas':'das negras')+' em '+square).join('; '));q('#mindHintAt').textContent=index+' / '+(hint.positions.length-1)+(index?' · '+hint.line[index-1]:' · posição de origem da demonstração');q('#mindHintPrev').disabled=index===0;q('#mindHintNext').disabled=index===hint.positions.length-1;};
      q('#mindHintPrev').onclick=()=>{index=Math.max(0,index-1);paint();};q('#mindHintNext').onclick=()=>{index=Math.min(hint.positions.length-1,index+1);paint();};paint();
    }
    if(hint.solution){const fill=document.createElement('button');fill.type='button';fill.textContent='Preencher a alternativa revelada';fill.onclick=()=>{q('#mindTryMove').value=hint.solution.san;q('#mindTryMove').focus();};area.append(fill);}
    marks();
  }
  async function begin(){
    clear();const state=MindReview.state;session={id:state.g.id,ply:state.index,level:0,evidence:'',generation};const own=session;
    const output=document.createElement('p');output.id='mindAssistanceSummary';output.setAttribute('role','status');q('#mindTryForm').after(output);
    const button=q('#mindHint');button.textContent='Próxima dica · 1 de 6';button.disabled=true;
    try{
      const data=await call({cmd:'hintState',id:own.id,ply:own.ply});if(session!==own||!q('#mindTryForm'))return;
      MindReview.assistance(data.level);summary(data);button.disabled=false;
    }catch(error){if(session===own)message(error.message);}
    button.onclick=async()=>{
      if(session!==own||button.disabled)return;button.disabled=true;
      try{
        const hint=await call({cmd:'reviewHint',id:own.id,ply:own.ply,level:Math.min(6,own.level+1),evidence:own.evidence});
        if(session!==own||!q('#mindTryForm'))return;own.level=hint.level;own.evidence=hint.evidence;current=hint;MindReview.assistance(hint.assistance.level);summary(hint.assistance);draw(hint);button.textContent=own.level<6?'Próxima dica · '+(own.level+1)+' de 6':'Solução revelada · nível 6';
      }catch(error){if(session===own)message(error.message);}finally{if(button.isConnected&&session===own)button.disabled=own.level===6;}
    };
  }
  window.addEventListener('mind:retry',begin);window.addEventListener('mind:draw',marks);window.addEventListener('mind:navigate',clear);window.addEventListener('mind:stop',clear);
  return {clear};
})();
