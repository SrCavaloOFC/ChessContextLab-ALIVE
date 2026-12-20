"use strict";
const MindEducation=(()=>{
  const q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)];
  const safe=fn=>async(...args)=>{try{return await fn(...args)}catch(error){message(error.message)}};
  let options=null,loading=false,positionKey='',hintLevel=0,highlight=[],question=null;
  const call=(op,data={})=>api('mind',{cmd:'education',op,...data});
  const prompts=['Existe algum xeque contra meu rei?','Qual ameaça o adversário criou?','Alguma peça minha está indefesa?','Meu movimento remove alguma defesa?','Existe alguma captura favorável?','Existe alguma resposta tática?'];
  function clear(){positionKey='';hintLevel=0;highlight=[];question=null;q('#mindEducationCard')?.remove();qa('.mindEducationFocus').forEach(el=>el.classList.remove('mindEducationFocus'));}
  async function home(){
    if(busy)return;
    if(live()){if(game.mode==='education'){show(game);return;}throw Error('Encerre a partida atual para iniciar outro treino.');}
    MindReview.stop();const nav=++navigation;const data=await call('options');if(nav!==navigation)return;options=data;
    panel('Treino com coach','Sessão individual assistida contra o computador. Resultados separados das partidas sem assistência.',
      '<form id="mindEducationForm" class="mindCard"><label>Adversário<select id="mindEducationBot">'+dash.bots.map(b=>'<option value="'+b.id+'">'+esc(b.name)+' · '+esc(b.level)+'</option>').join('')+'</select></label><label>Sua cor<select id="mindEducationSide"><option value="white">Brancas</option><option value="black">Negras</option></select></label><label>Treinador<select id="mindEducationCoach">'+coachOptions()+'</select></label><label>Posição inicial opcional<input id="mindEducationFen" maxlength="170" placeholder="Deixe vazio para a posição inicial"></label><label><input id="mindEducationChecklistStart" type="checkbox" '+(pref.mind?.educationChecklist?'checked':'')+'> Mostrar checklist antes de decidir</label><p>Você pode pedir dicas, responder perguntas, explorar uma variante e refazer movimentos. O treino não usa relógio competitivo.</p><button class="primary">Iniciar sessão assistida</button></form>');
    q('#mindEducationCoach').value=pref.mind?.educationCoach||'auto';
    q('#mindEducationForm').onsubmit=safe(async event=>{
      event.preventDefault();const setup={mode:'education',bot:+q('#mindEducationBot').value,side:q('#mindEducationSide').value,fen:q('#mindEducationFen').value.trim()};
      await savePrefs({mind:{...pref.mind,educationCoach:q('#mindEducationCoach').value,educationChecklist:q('#mindEducationChecklistStart').checked}});await act('start',setup);
    });
  }
  function coachOptions(){return '<option value="auto">Automático por posição</option>'+(options?.coaches||[]).map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('');}
  function available(){return game?.mode==='education'&&!game.finished&&!game.pending&&!busy&&ply===moves().length&&game.legal?.length>0;}
  async function send(op,data={}){
    if(!available())throw Error('Retorne à posição atual e aguarde sua vez para pedir ajuda.');
    const id=game.id,revision=game.revision;busy=true;render();
    try{
      const response=await call(op,{id,revision,coach:q('#mindEducationLiveCoach')?.value||'auto',...data});
      if(game?.id!==id||game.revision!==revision)return null;
      game=response.game;return response;
    }finally{busy=false;render();}
  }
  function marks(){
    qa('#chessboard .mindEducationFocus').forEach(el=>el.classList.remove('mindEducationFocus'));
    if(!game||game.mode!=='education'||ply!==moves().length)return;
    for(const square of highlight)q('#chessboard [data-square="'+square+'"]')?.classList.add('mindEducationFocus');
  }
  function demo(hint){
    const area=q('#mindEducationOutput');let at=0;
    area.innerHTML='<p>'+esc(hint.text)+'</p><div id="mindEducationDemo" class="miniBoard5" role="img" aria-label="Variante hipotética"></div><div class="mindToolbar"><button id="mindEducationDemoPrev">Anterior</button><output id="mindEducationDemoAt" aria-live="polite"></output><button id="mindEducationDemoNext">Próximo</button></div><p>'+esc(hint.explanation?.text||'')+'</p><small>'+esc(hint.explanation?.limits||'')+'</small>';
    const draw=()=>{q('#mindEducationDemo').innerHTML=miniature5(hint.frames[at]);q('#mindEducationDemoAt').textContent=at+' / '+(hint.frames.length-1)+(at?' · '+hint.line[at-1]:' · posição atual');q('#mindEducationDemoPrev').disabled=at===0;q('#mindEducationDemoPrev').dataset.boundary=String(at===0);q('#mindEducationDemoNext').disabled=at===hint.frames.length-1;q('#mindEducationDemoNext').dataset.boundary=String(at===hint.frames.length-1);};
    q('#mindEducationDemoPrev').onclick=()=>{at=Math.max(0,at-1);draw();};q('#mindEducationDemoNext').onclick=()=>{at=Math.min(hint.frames.length-1,at+1);draw();};draw();
  }
  async function hint(level){
    const response=await send('hint',{level});if(!response)return;const h=response.hint;hintLevel=Math.max(hintLevel,level);highlight=h.squares||[];question=null;
    if(level===6)demo(h);
    else{
      q('#mindEducationOutput').innerHTML='<p>Nível '+level+' de 6 · '+esc(h.text)+'</p>'+(h.attacks||[]).map((a,i)=>'<button data-meducation-attack="'+i+'">'+esc(a.attackers.join(', '))+' → '+esc(a.square)+'</button>').join('')+'<small>'+esc(h.notice)+'</small>';
      qa('[data-meducation-attack]').forEach(b=>b.onclick=()=>{const a=h.attacks[+b.dataset.meducationAttack];highlight=[...a.attackers,a.square];marks();});
    }
    marks();
  }
  async function ask(){
    const response=await send('question',{question_type:q('#mindEducationQuestionType').value});if(!response)return;question=response.question;
    const kind=question.answer_kind;
    q('#mindEducationOutput').innerHTML='<p>'+esc(question.prompt)+'</p><form id="mindEducationAnswer">'+(kind==='choice'?'<label>Sua resposta<select id="mindEducationValue"><option value="">Escolha…</option><option value="true">Sim</option><option value="false">Não</option></select></label>':'<label>Sua resposta<input id="mindEducationValue" '+(kind==='number'?'type="number" min="0" max="64"':'placeholder="Casas: e4, d5. Deixe vazio se não há nenhuma."')+'></label>')+'<button class="primary">Conferir resposta</button></form><p id="mindEducationFeedback" role="status"></p>';
    q('#mindEducationAnswer').onsubmit=safe(async event=>{
      event.preventDefault();if(!question)return;const raw=q('#mindEducationValue').value.trim();let value;
      if(kind==='choice'){if(!raw)throw Error('Escolha uma resposta.');value=raw==='true';}
      else if(kind==='number'){if(!raw||!Number.isInteger(+raw))throw Error('Preencha um número inteiro.');value=+raw;}
      else value=raw.split(/[,;\s]+/).filter(Boolean);
      const result=await send('answer',{token:question.token,value});if(!result)return;question=null;q('#mindEducationAnswer').hidden=true;q('#mindEducationFeedback').textContent=(result.result.ok?'Resposta conferida. ':'Compare com a posição. ')+result.result.why;
    });q('#mindEducationValue').focus();
  }
  function update(){
    if(!game||game.mode!=='education'||game.finished){clear();return;}
    if(!options&&!loading){loading=true;call('options').then(data=>{options=data;const select=q('#mindEducationLiveCoach');if(select){select.innerHTML=coachOptions();select.value=pref.mind?.educationCoach||'auto';}}).catch(error=>message(error.message)).finally(()=>loading=false);}
    let card=q('#mindEducationCard');
    if(!card){
      card=document.createElement('section');card.id='mindEducationCard';card.className='mindCard';card.setAttribute('aria-label','Coach da sessão assistida');
      card.innerHTML='<h3>Treino com coach · assistido</h3><small id="mindEducationUsage"></small><label>Treinador<select id="mindEducationLiveCoach">'+coachOptions()+'</select></label><label><input id="mindEducationChecklist" type="checkbox" '+(pref.mind?.educationChecklist?'checked':'')+'> Checklist antes de decidir</label><div id="mindEducationChecks" '+(pref.mind?.educationChecklist?'':'hidden')+'>'+prompts.map(text=>'<label><input type="checkbox"> '+text+'</label>').join('')+'<small>Reflexão voluntária; as marcações não verificam a correção do lance.</small></div><label>Pergunta<select id="mindEducationQuestionType"><option value="check">Xeque</option><option value="captures">Capturas legais</option><option value="undefended">Peças sem defesa geométrica</option></select></label><div class="mindToolbar"><button id="mindEducationAsk">Fazer pergunta</button><button id="mindEducationHint">Próxima dica</button><button id="mindEducationExplain">Explicar e demonstrar</button></div><div id="mindEducationOutput" role="status"></div>';
      q('#live').append(card);q('#mindEducationLiveCoach').value=pref.mind?.educationCoach||'auto';
      q('#mindEducationLiveCoach').onchange=safe(async event=>savePrefs({mind:{...pref.mind,educationCoach:event.target.value}}));
      q('#mindEducationChecklist').onchange=safe(async event=>{const enabled=event.target.checked;q('#mindEducationChecks').hidden=!enabled;await savePrefs({mind:{...pref.mind,educationChecklist:enabled}});if(enabled)await send('checklist');});
      q('#mindEducationHint').onclick=safe(()=>hint(Math.min(6,hintLevel+1)));q('#mindEducationExplain').onclick=safe(()=>hint(6));q('#mindEducationAsk').onclick=safe(ask);
    }
    const key=game.id+':'+moves().map(m=>m.uci).join(' ');
    if(positionKey!==key){positionKey=key;hintLevel=0;highlight=[];question=null;q('#mindEducationOutput').replaceChildren();qa('#mindEducationChecks input').forEach(input=>input.checked=false);}
    q('#mindEducationUsage').textContent='Assistências: '+game.aids+' · dicas '+(game.education?.hints||0)+' · perguntas '+(game.education?.questions||0)+' · movimentos refeitos '+(game.education?.undo||0)+'. Resultado sem rating competitivo.';
    for(const b of qa('#mindEducationCard button'))b.disabled=!available()||b.dataset.boundary==='true';marks();
  }
  const originalRender=render;render=function(...args){const result=originalRender(...args);update();return result;};
  const nav=button('Treino com coach',safe(home),'');nav.id='mindEducationNav';q('#rail nav').append(nav);
  return {home,update};
})();
