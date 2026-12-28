"use strict";
// An access refinement of MIND and Multiverse, not another review/storage tool.
const MindContext=(()=>{
  let generation=0,pending=null;
  const q=s=>document.querySelector(s),call=d=>api('mind',d);
  function openWindow(){
    const {g,r,index}=MindReview.state;
    if(!g||g.chess960)return message('Selecione uma partida padrão para este treino.');
    if(!r?.complete||!r.entries.some(e=>e.ply===index)){pending={id:g.id,ply:index};return message('Aguardando o término da revisão para abrir o contexto selecionado.');}
    pending=null;
    const box=q('#mindExplore');box.hidden=false;
    box.innerHTML='<h3>Reencontrar a decisão</h3><p>Comece antes do lance selecionado em uma ramificação da mesma partida. A continuação histórica é usada enquanto a linha coincide; um desvio passa para Stockfish.</p><label>Contexto anterior<select id="mindContextLookback"><option value="2">Até um lance completo antes</option><option value="4" selected>Até dois lances completos antes</option><option value="6">Até três lances completos antes</option></select></label><p>Treino assistido em contexto de revisão. Não comprova reconhecimento independente, mesmo sem pedir outra dica. A partida original é preservada.</p><button type="button" class="primary" id="mindContextStart">Começar com contexto</button>';
    q('#mindContextStart').onclick=async e=>{
      const lookback=+q('#mindContextLookback').value;e.currentTarget.disabled=true;
      // Keep the existing action recovery, revision and late-response guards.
      MindReview.stop();await act('start',{mode:'branch',contextExercise:{origin_game:g.id,target_ply:index,lookback}});
    };
  }
  function reviewAccess(){
    const anchor=q('#mindBranch');if(!anchor)return;
    let control=q('#mindContextWindow');
    if(!control){control=button('Começar antes da decisão',openWindow,'soft');control.id='mindContextWindow';control.type='button';anchor.after(control);}
    const {g,r,index}=MindReview.state;control.disabled=!g||g.chess960||!r?.complete||!r.entries.some(e=>e.ply===index);
    if(pending&&g?.id===pending.id&&index===pending.ply&&!control.disabled)openWindow();
  }
  addEventListener('mind:draw',reviewAccess);
  addEventListener('mind:learning',()=>{
    for(const original of document.querySelectorAll('[data-mexercise]')){
      const buttonElement=button('Treinar contexto anterior',async()=>{
        try{await MindReview.open(await api('state?id='+original.dataset.mexercise),+original.dataset.ply);openWindow();}catch(error){message(error.message);}
      },'soft');buttonElement.type='button';buttonElement.dataset.mcontext=original.dataset.mexercise;buttonElement.dataset.ply=original.dataset.ply;original.after(buttonElement);
    }
  });
  for(const type of ['mind:stop','mind:navigate'])addEventListener(type,()=>{generation++;pending=null;});
  async function compare(state,output){
    const ticket=++generation;output.textContent='Comparando a decisão com as evidências MIND…';
    const request=await call({cmd:'contextResult',id:state.id});
    if(!request.token){output.textContent=request.why;return;}
    for(let n=0;n<300;n++){
      const task=await call({cmd:'task',token:request.token});if(ticket!==generation||!output.isConnected)return;
      if(task.error)throw Error(task.error);
      if(task.result){
        const result=task.result,original=await api('state?id='+request.origin_game);
        if(ticket!==generation)return;
        await MindReview.open(original,request.assessed_ply);MindReview.begin('retry');MindReview.assistance(1);
        q('#mindTryMove').value=request.uci;
        q('#mindTryResult').textContent=({accepted:'Alternativa aceita',inferior:'A busca encontrou opção superior',uncertain:'Resultado inconclusivo'}[result.verdict]||'Comparação')+'. '+(request.target_reached?'Decisão-alvo reencontrada. ':'A comparação considera o primeiro desvio anterior ao alvo. ')+result.why;
        return;
      }
      await new Promise(resolve=>setTimeout(resolve,200));
    }
    throw Error('A comparação continua em andamento. Retome a revisão em Meu aprendizado.');
  }
  const priorResult=result5;result5=function(state,out,el){
    priorResult(state,out,el);const context=state.contextExercise;if(!context)return;
    const output=document.createElement('p');output.setAttribute('role','status');
    const compareButton=button('Comparar decisão em contexto',async()=>{
      compareButton.disabled=true;try{await compare(state,output);}catch(error){output.textContent=error.message;}finally{compareButton.disabled=false;}
    },'soft');compareButton.id='mindContextCompare';el.append(compareButton);
    el.append(button('Rever partida de origem',async()=>{try{await MindReview.open(await api('state?id='+context.origin_game),context.target_ply);}catch(error){message(error.message);}},'text'));
    el.append(button('Guardar decisão para outro dia',async()=>{try{await call({cmd:'exercise',id:context.origin_game,ply:context.target_ply});output.textContent='Decisão guardada na revisão espaçada existente.';}catch(error){output.textContent=error.message;}},'text'));el.append(output);
  };
  const priorRender=render;render=function(...args){
    const result=priorRender(...args);let info=q('#contextPracticeInfo');const context=game?.contextExercise;
    if(!context){info?.remove();return result;}
    if(!info){info=document.createElement('div');info.id='contextPracticeInfo';info.className='panel card';q('#gamePanel').prepend(info);}
    info.textContent=({before:'Contexto anterior à decisão.',decision:'Você reencontrou a posição da decisão.',after:'A decisão foi jogada.',diverged:'Você explorou um desvio anterior ao alvo.'}[context.phase]||'Exercício pessoal.')+' Origem: lance '+context.target_ply+'. Treino assistido; a partida original continua intacta.';
    return result;
  };
  return {openWindow};
})();
