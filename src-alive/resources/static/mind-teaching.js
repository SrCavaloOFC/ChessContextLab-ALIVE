"use strict";
const MindTeaching=(()=>{
  const q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)];
  const call=d=>api('mind',d),state=()=>MindReview.state;
  const safe=fn=>async(...args)=>{try{return await fn(...args)}catch(error){message(error.message)}};
  let generation=0,question=null;const revealed=new Set();
  const entry=()=>state().r?.entries.find(e=>e.ply===state().index);
  const frame=()=>[state().g?.id,state().index,entry()?.explanation?.coach||state().coach].join(':');
  function cancelQuestion(){generation++;question=null;qa('#mindBoard .mindQuestionSelected').forEach(el=>el.classList.remove('mindQuestionSelected'));}
  function button(label,handler,id){const b=document.createElement('button');b.type='button';b.textContent=label;if(id)b.id=id;b.onclick=safe(handler);return b;}
  function option(value,label){const e=document.createElement('option');e.value=value;e.textContent=label;return e;}
  function label(value){if(value===true)return 'Sim';if(value===false)return 'Não';if(value==='white')return 'Brancas';if(value==='black')return 'Negras';if(Array.isArray(value))return value.join(', ')||'Nenhuma casa';return String(value);}
  function controls(){
    const select=q('#mindCoach');if(!select)return;
    const budget=document.createElement('details');budget.className='mindCard';budget.id='mindResourceBudget';budget.innerHTML='<summary>Recursos deste computador</summary><p>Aguardando os limites de cálculo…</p>';
    q('.mindSide').append(budget);api('resources').then(data=>{if(!budget.isConnected)return;budget.querySelector('p').textContent='Até '+data.limits.cpu_threads+' threads de cálculo compartilhadas, '+data.limits.engine_processes+' motores e '+data.limits.total_hash_mb+' MB de hash no conjunto ('+data.limits.hash_per_engine_mb+' MB por motor). As preferências são preservadas; o uso efetivo é limitado na execução. Hash não representa toda a memória do aplicativo.';}).catch(error=>{if(budget.isConnected)budget.querySelector('p').textContent=error.message;});
    if(!select.querySelector('[value="auto"]'))select.append(option('auto','Automático por posição'));
    select.value=state().coach;select.addEventListener('change',cancelQuestion);
    const detail=q('#mindLevel');if(!detail.querySelector('[value="auto"]'))detail.append(option('auto','Automático / perfil do treinador'));detail.value=state().detail;
    const filter=q('#mindFilter');for(const [id,name]of [['quick','Rápida'],['narrated','Narrada'],['custom','Personalizada']])if(!filter.querySelector('[value="'+id+'"]'))filter.append(option(id,name));filter.value=state().prefs.filter||'all';
    filter.addEventListener('change',safe(async()=>{cancelQuestion();if(filter.value==='technical')await MindReview.chooseDetail('master');if(filter.value==='narrated'){state().prefs.narrate=true;q('#mindAutoNarrate').checked=true;MindReview.persist();}decorate();}));
    const tools=document.createElement('div');tools.id='mindTeachingTools';tools.className='mindToolbar';
    tools.append(button('Desafio do treinador',async()=>{const s=state();MindReview.jumpTo(s.index);const ticket=++generation;const data=await call({cmd:'coachChallenge',id:s.g.id,ply:s.index,coach:s.coach});if(ticket!==generation||!q('#mindWorkspace'))return;showQuestion(data);},'mindCoachChallenge'));
    tools.append(button('Mostrar evidências',()=>{cancelQuestion();revealed.add(frame());MindReview.revealEvidence();},'mindRevealEvidence'));
    tools.append(button('Comparar com a melhor alternativa',()=>q('#mindDemonstrate')?.click(),'mindSuggestedDemo'));
    q('#mindCoachCard').after(tools);
    const custom=document.createElement('details');custom.id='mindCustomReview';custom.className='mindCard';custom.innerHTML='<summary>Revisão personalizada · motivos</summary><div id="mindReviewConcepts"></div>';filter.parentElement.after(custom);
    call({cmd:'catalogue'}).then(data=>{if(!custom.isConnected)return;const selected=new Set(state().prefs.customReviewConcepts||[]);q('#mindReviewConcepts').innerHTML=data.concepts.map(([id,name])=>'<label><input type="checkbox" data-mreview-concept="'+esc(id)+'" '+(selected.has(id)?'checked':'')+'> '+esc(name)+'</label>').join('');qa('[data-mreview-concept]').forEach(input=>input.onchange=()=>{state().prefs.customReviewConcepts=qa('[data-mreview-concept]:checked').map(e=>e.dataset.mreviewConcept);MindReview.persist();MindReview.jumpTo(state().index);});}).catch(error=>message(error.message));
    decorate();
  }
  function decorate(){
    const workspace=q('#mindWorkspace'),e=entry();if(!workspace)return;
    const s=state(),expl=e?.explanation,c=s.catalogue.find(c=>c.id===(expl?.coach||s.coach));
    if(c){q('#mindAvatar').innerHTML=MindReview.portrait(c.id,s.prefs.expressions===false?'neutral':expl?.expression||'neutral');q('#mindSpecialty').textContent=c.specialty+(s.coach==='auto'?' · escolhido para esta posição':'');}
    const branch=/Variante|Nova tentativa/.test(q('#mindAt')?.textContent||'');
    const masked=branch||(s.prefs.filter==='socratic'||!!expl?.question_first)&&!revealed.has(frame());workspace.dataset.masked=String(masked);
    for(const selector of ['#mindDetail','#mindGraph','#mindMeter','#mindReport']){const node=q(selector);if(node)node.hidden=masked;}
    if(q('#mindRevealEvidence'))q('#mindRevealEvidence').hidden=!masked||branch;
    if(q('#mindCoachChallenge'))q('#mindCoachChallenge').disabled=!e||branch;
    if(q('#mindSuggestedDemo'))q('#mindSuggestedDemo').hidden=!expl?.demonstrate||masked;
    if(e&&!masked&&expl?.sections)q('#mindSpeech').innerHTML=expl.sections.map(section=>'<section class="mindTeachingSection"><h4>'+esc(section.title)+'</h4><p>'+esc(section.text)+'</p></section>').join('')+(expl.question?'<p class="mindTeachingPrompt">'+esc(expl.question)+'</p>':'');
    else if(e&&masked&&!branch)q('#mindSpeech').textContent=expl.question||'Observe a posição e responda antes de revelar as evidências.';
    q('#mindContextBadges')?.remove();
    if(e&&!masked&&!branch&&(e.badges?.length||e.stability)){
      const box=document.createElement('details');box.id='mindContextBadges';box.className='mindCard';
      box.innerHTML='<summary>Contexto e critérios da avaliação</summary>'+(e.badges||[]).map(b=>'<h4>'+esc(b.label)+'</h4><p>'+esc(b.text)+'</p>').join('')+(e.stability?'<p>'+esc(e.stability.note)+' '+(e.stability.kind==='deeper_comparison'?'Houve uma passagem mais profunda; '+(e.stability.stable_observation?'a melhor alternativa se manteve, com variação de expectativa até quatro pontos percentuais.':'os critérios de estabilidade não foram satisfeitos.'):'Não houve comprovação adicional por maior profundidade.')+'</p>':'');
      const resources=e.after?.resources;if(resources?.threads){const used=document.createElement('p');used.textContent='Busca após o lance: '+resources.threads+' threads, '+resources.hash_mb+' MB de hash e '+resources.queue_wait_ms+' ms aguardando recursos.';box.append(used);}
      q('#mindCoachCard').append(box);
    }
    for(const square of question?.selected||[])q('#mindBoard [data-sq="'+square+'"]')?.classList.add('mindQuestionSelected');
  }
  function showQuestion(data){
    const box=q('#mindExplore');if(!box)throw Error('Abra a posição da revisão para responder.');
    cancelQuestion();const kind=data.answer_kind||(data.kind==='investigate'?'squares':'choice');
    question={...data,answerKind:kind,selected:new Set(),generation};
    const origin=data.previous_analysis?' Evidência da passagem anterior ('+(data.source_profile||'perfil anterior')+'), enquanto a reanálise prossegue.':'';
    const prompt=data.prompt||'Selecione as peças da cor que acabou de jogar que estão atacadas e sem defesa geométrica. Pode não haver nenhuma.';
    const input=kind==='choice'?'<label>Sua resposta<select id="mindQuestionValue" required><option value="">Escolha…</option>'+(data.options||[]).map((v,i)=>'<option value="'+i+'">'+esc(label(v))+'</option>').join('')+'</select></label>':kind==='number'?'<label>Sua resposta<input id="mindQuestionValue" type="number" min="0" max="64" required></label>':'<p>Clique nas casas do tabuleiro ou use o campo abaixo.</p><label>Casas (ex.: e4, d5)<input id="mindQuestionValue" autocomplete="off" aria-label="Casas da resposta"></label><p id="mindQuestionSelection" role="status">Nenhuma casa selecionada.</p>';
    box.hidden=false;box.innerHTML='<h3>Desafio do treinador</h3><p>'+esc(prompt)+'</p><small>'+esc(origin)+'</small><form id="mindQuestionForm">'+input+'<button class="primary">Conferir resposta</button><button type="button" id="mindCancelQuestion">Cancelar</button></form><div id="mindQuestionFeedback" role="status"></div><small>Verificação em contexto de revisão. Não altera rating nem comprova que a solução nunca foi vista.</small>';
    q('#mindCancelQuestion').onclick=()=>{cancelQuestion();box.hidden=true;};
    q('#mindQuestionForm').onsubmit=safe(async event=>{
      event.preventDefault();const current=question;if(!current)return;const raw=q('#mindQuestionValue').value.trim();let value;
      if(kind==='choice'){if(raw==='')throw Error('Escolha uma resposta.');value=current.options[+raw];}
      else if(kind==='number'){if(raw==='')throw Error('Preencha sua resposta.');value=Number(raw);if(!Number.isInteger(value))throw Error('Use um número inteiro.');}
      else{const squares=raw?raw.split(/[,;\s]+/).filter(Boolean):[...current.selected];if(squares.some(s=>!(/^[a-h][1-8]$/).test(s)))throw Error('Escolha casas de a1 a h8.');value=kind==='square'?(squares[0]||''):[...new Set(squares)].sort();if(kind==='square'&&squares.length!==1)throw Error('Escolha uma casa.');}
      const submit=q('#mindQuestionForm button');submit.disabled=true;
      try{
        const response=await api('experience',{cmd:'answer',token:current.token,value});
        if(current.plan&&response.ok)window.dispatchEvent(new CustomEvent('mind:graded',{detail:{plan:current.plan,step:current.step,ok:true}}));
        if(current.generation!==generation||!q('#mindQuestionFeedback'))return;
        cancelQuestion();q('#mindQuestionFeedback').textContent=(response.ok?'Resposta conferida. ':'Vamos conferir: '+label(response.answer)+'. ')+response.why;q('#mindQuestionForm').hidden=true;
        revealed.add(frame());MindReview.revealEvidence();
      }finally{if(submit.isConnected)submit.disabled=false;}
    });
    q('#mindQuestionValue').focus();decorate();
  }
  function boardQuestion(event){
    if(!question||!['square','squares'].includes(question.answerKind))return;
    const cell=event.target.closest('#mindBoard [data-sq]');if(!cell)return;event.preventDefault();event.stopImmediatePropagation();
    const sq=cell.dataset.sq;if(question.answerKind==='square')question.selected.clear();
    if(question.selected.has(sq))question.selected.delete(sq);else question.selected.add(sq);
    qa('#mindBoard .mindQuestionSelected').forEach(el=>el.classList.remove('mindQuestionSelected'));
    for(const selected of question.selected)q('#mindBoard [data-sq="'+selected+'"]')?.classList.add('mindQuestionSelected');
    q('#mindQuestionValue').value=[...question.selected].sort().join(', ');q('#mindQuestionSelection').textContent=question.selected.size?'Selecionadas: '+[...question.selected].sort().join(', '):'Nenhuma casa selecionada.';
  }
  document.addEventListener('click',boardQuestion,true);
  async function trainers(){
    const form=q('#mindCoachForm');if(!form||form.dataset.advanced)return;form.dataset.advanced='true';
    const submit=form.querySelector('button');submit.disabled=true;
    const data=await call({cmd:'catalogue'});if(!form.isConnected)return;
    const extra=document.createElement('fieldset');extra.id='mindCreatorAdvanced';
    extra.innerHTML='<legend>Estilo didático</legend><label>Comunicação<select id="mcCommunication"><option value="balanced">Equilibrada</option><option value="gentle">Acolhedora</option><option value="direct">Direta</option><option value="technical">Técnica</option></select></label><label>Rigor na apresentação de evidências<input id="mcRigor" type="range" min="1" max="5" value="2"></label><label>Frequência de perguntas (%)<input id="mcFrequency" type="number" min="0" max="100" value="60"></label><label>Detalhamento automático<select id="mcDetails"><option value="beginner">Iniciante</option><option value="intermediate" selected>Intermediário</option><option value="advanced">Avançado</option><option value="master">Mestre</option></select></label><label>Personalidade (descrição pessoal)<textarea id="mcPersonality" maxlength="200"></textarea></label><label><input id="mcDemonstrations" type="checkbox"> Preferir demonstrações</label><label><input id="mcVariants" type="checkbox" checked> Incluir variantes nas explicações</label><details><summary>Especialidades · até oito</summary><div class="mindConceptChoices">'+data.concepts.map(([id,name])=>'<label><input type="checkbox" data-mfocus="'+esc(id)+'"> '+esc(name)+'</label>').join('')+'</div></details><small>O rigor muda a ordem e o cuidado das explicações. Avaliações e aceitação de lances continuam objetivas.</small>';
    submit.before(extra);let draft=null,saving=false;submit.disabled=false;q('#mcRate').step='0.01';
    for(const coach of data.coaches){
      const card=q('[data-mcoach="'+coach.id+'"]')?.closest('section');if(!card)continue;
      const usage=data.usage?.find(v=>v.coach===coach.id),note=document.createElement('small');
      note.textContent=usage?usage.sessions+' partidas revisadas com esta abordagem':'Ainda sem revisões registradas com esta abordagem';card.append(note);
      if(coach.personality){const p=document.createElement('p');p.textContent='Descrição do perfil: '+coach.personality;card.append(p);}
      card.append(button('Ouvir prévia da voz',()=>{
        if(!window.speechSynthesis)throw Error('Voz local indisponível neste sistema.');
        const voices=speechSynthesis.getVoices().filter(v=>v.localService),voice=voices.find(v=>v.voiceURI===coach.voice)||voices.find(v=>v.lang.startsWith('pt'))||voices[0];
        if(!voice)throw Error('Nenhuma voz local disponível.');speechSynthesis.cancel();
        const u=new SpeechSynthesisUtterance(coach.intro);u.voice=voice;u.rate=coach.rate||1;u.volume=state().prefs.volume??.8;speechSynthesis.speak(u);
      }));
      card.append(button('Prévia na última posição',async()=>{
        const s=state();if(!s.g?.id||!s.r?.entries.length)throw Error('Revise uma partida para uma prévia com evidências reais.');
        const result=await call({cmd:'get',id:s.g.id,coach:coach.id,level:'beginner'});if(!card.isConnected)return;
        const e=result.review.entries.find(e=>e.ply===(s.index||1))||result.review.entries[0];
        let p=card.querySelector('.mindCoachPreview');if(!p){p=document.createElement('p');p.className='mindCoachPreview';card.append(p);}p.textContent=e.san+' · '+e.explanation.text;
      }));
      if(coach.id.startsWith('custom-'))card.append(button('Editar treinador',()=>{
        draft=coach;q('#mcName').value=coach.name;q('#mcBase').value=coach.method||coach.base;
        q('#mcSpecialty').value=coach.specialty;q('#mcIntro').value=coach.intro;q('#mcQuestion').value=coach.question;
        q('#mcCommunication').value=coach.communication||'balanced';q('#mcRigor').value=coach.rigor||2;
        q('#mcFrequency').value=coach.question_frequency??60;q('#mcDetails').value=coach.details||'intermediate';
        q('#mcPersonality').value=coach.personality||'';q('#mcDemonstrations').checked=!!coach.demonstrations;
        q('#mcVariants').checked=coach.variants!==false;q('#mcVoice').value=coach.voice||'';q('#mcRate').value=coach.rate||1;
        qa('[data-mfocus]').forEach(input=>input.checked=coach.focus.includes(input.dataset.mfocus));
        q('#mindCreator').open=true;submit.textContent='Salvar alterações';q('#mcName').focus();
      }));
    }
    q('.mindTrainerGrid').before(button('Usar seleção automática por posição',async()=>{await MindReview.chooseCoach('auto');message('Seleção automática ativada para a revisão.');},'mindAutomaticCoach'));
    form.addEventListener('submit',safe(async event=>{
      event.preventDefault();event.stopImmediatePropagation();if(saving)return;saving=true;submit.disabled=true;
      try{
        const field=id=>form.querySelector('#'+id);
        const coach={id:draft?.id,name:field('mcName').value,base:field('mcBase').value,method:field('mcBase').value,specialty:field('mcSpecialty').value,intro:field('mcIntro').value,question:field('mcQuestion').value,avatar:draft?.avatar||'',voice:field('mcVoice').value,rate:+field('mcRate').value,communication:field('mcCommunication').value,rigor:+field('mcRigor').value,question_frequency:+field('mcFrequency').value,details:field('mcDetails').value,personality:field('mcPersonality').value,demonstrations:field('mcDemonstrations').checked,variants:field('mcVariants').checked,focus:[...form.querySelectorAll('[data-mfocus]:checked')].map(input=>input.dataset.mfocus)};
        const file=field('mcAvatar').files[0];
        if(file){
          if(file.size>220000||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Escolha PNG/JPEG/WebP de até 220 KB.');
          coach.avatar=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
        }
        await call({cmd:'saveCoach',coach});if(form.isConnected)await MindReview.trainers();message('Treinador salvo com seus ajustes didáticos.');
      }finally{saving=false;if(submit.isConnected)submit.disabled=false;}
    }),true);
  }
  window.addEventListener('mind:trainers',safe(trainers));
  window.addEventListener('mind:open',controls);window.addEventListener('mind:draw',decorate);window.addEventListener('mind:navigate',()=>{cancelQuestion();revealed.clear();});window.addEventListener('mind:stop',()=>{cancelQuestion();revealed.clear();});
  return {showQuestion,cancelQuestion};
})();
