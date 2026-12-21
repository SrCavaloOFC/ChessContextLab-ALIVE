"use strict";
const MindCurriculum=(()=>{
  const q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)],call=d=>api('mind',d);
  const safe=fn=>async(...args)=>{try{return await fn(...args)}catch(error){message(error.message)}};
  const titles={observe:'Pergunta sobre a posição',retry:'Second Chance',blind:'Context Blind',study:'Salvar estudo',academy:'Aula da Academia',reflection:'Reflexão pessoal'};
  let renderGeneration=0,active=null;
  function localDate(epoch){if(!epoch)return '';const d=new Date(epoch*1000);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function filters(){
    const period=q('#mindPeriod').value,result={limit:+q('#mindSample').value,days:period==='custom'?36500:+period};
    if(period==='custom'){
      const a=q('#mindDateFrom').value,b=q('#mindDateUntil').value;
      if(a)result.from=new Date(a+'T00:00:00').getTime()/1000;
      if(b)result.until=new Date(b+'T23:59:59.999').getTime()/1000;
      if(a&&b&&result.from>result.until)throw Error('O início precisa ser anterior ao final do período.');
    }
    return result;
  }
  function longitudinal(data){
    if(data.assistance){const parent=q('#mindClearMemory')?.closest('.mindCard');if(parent){let note=q('#mindMemoryAssistance');if(!note){note=document.createElement('p');note.id='mindMemoryAssistance';parent.append(note);}note.textContent=data.assistance.requests+' interações de ajuda/demonstração em '+data.assistance.positions+' posições; solução disponibilizada em '+data.assistance.solution_positions+'. Sem comprovação de independência.';}}

    const target=q('#mindLongitudinal');if(!target)return;const l=data.longitudinal;if(!l)return;const names=Object.fromEntries(data.concepts||[]);
    const percent=v=>v==null?'—':(100*v).toFixed(1)+'%';
    target.innerHTML='<h3>Evidências ao longo das partidas</h3><p>'+l.attributed_games+' partidas atribuídas · '+l.counts.moves+' lances próprios · '+l.counts.preliminary+' avaliações preliminares.</p><p>'+esc(l.note)+'</p><table class="mindLearningTable"><thead><tr><th>Fase</th><th>Lances</th><th>Erros</th><th>Proporção</th></tr></thead><tbody>'+l.phases.map(p=>'<tr><td>'+esc(p.phase)+(p.sufficient_coverage?'':' · poucos dados')+'</td><td>'+p.observed.moves+'</td><td>'+p.observed.errors+'</td><td>'+percent(p.observed.error_rate)+'</td></tr>').join('')+'</tbody></table><details><summary>Motivos observados e posições de origem</summary>'+l.motifs.filter(m=>m.observed.errors).map(m=>'<p>'+esc(names[m.concept]||({evaluation_loss:'Perda de avaliação',observation:'Observação'}[m.concept])||m.concept)+' · '+m.observed.errors+' ocorrências em '+m.error_games+' partidas'+(m.recurrent?' · recorrência em pelo menos três partidas':' · observação inicial')+'</p>'+m.examples.slice(0,3).map(e=>'<button data-mlearning-game="'+esc(e.game)+'" data-ply="'+e.ply+'">Rever '+esc(e.san)+' · lance '+e.ply+'</button>').join('')).join('')+'</details><details><summary>Comparações com adversário, relógio e análise semelhantes</summary>'+l.comparisons.map(c=>'<p>'+c.older_games+' partidas anteriores × '+c.recent_games+' recentes: '+(c.comparable?'mudança descritiva na perda média '+(c.mean_loss_change*100).toFixed(2)+' pontos percentuais. Isso não comprova evolução causal.':'amostra insuficiente para comparação.')+'</p>').join('')+'</details><p>Conversão de vantagens observadas: '+l.conversion.converted+'/'+l.conversion.opportunities+'. Erros em até 15 s no relógio: '+l.time_pressure.errors+'/'+l.time_pressure.moves+' lances observados.</p>';
    qa('[data-mlearning-game]').forEach(b=>b.onclick=safe(async()=>MindReview.open(await api('state?id='+b.dataset.mlearningGame),+b.dataset.ply)));
  }
  function tracking(){
    q('#mindPlanReturn')?.remove();if(!active)return;
    const bar=document.createElement('div');bar.id='mindPlanReturn';bar.className='mindPlanReturn';bar.setAttribute('aria-label','Atividade do currículo');
    const make=(text,handler)=>{const button=document.createElement('button');button.textContent=text;button.onclick=safe(handler);bar.append(button);};
    make('Retornar ao plano',async()=>{await MindReview.learning();await showPlan(active.plan);});
    make('Conferir conclusão',async()=>{const a={...active};await call({cmd:'completeActivity',plan:a.plan,step:a.step});await MindReview.learning();await showPlan(a.plan);message('Atividade registrada. Isso não comprova domínio.');});
    make('Fechar acompanhamento',()=>{active=null;q('#mindPlanReturn')?.remove();});document.body.append(bar);
  }
  async function showPlan(id){
    const ticket=++renderGeneration,plan=await call({cmd:'getPlan',plan:id});if(ticket!==renderGeneration||!q('#mindCurriculumBody'))return;
    MindReview.state.prefs.currentPlan=id;await MindReview.persist();if(ticket!==renderGeneration||!q('#mindCurriculumBody'))return;
    const first=plan.days.find(d=>d.activities.some(s=>!s.completed))?.day||1;
    q('#mindCurriculumBody').innerHTML='<h3>Plano de '+plan.duration_days+' dias · '+plan.minutes+' minutos por sessão</h3><p>'+plan.completed_activities+' atividades registradas · '+plan.positions.length+' posições de revisões · '+plan.attributed_sample+' partidas atribuídas na amostra.</p><p>'+esc(plan.instructions)+'</p>'+(plan.limited_sample?'<p>Amostra limitada: plano exploratório, sem alegação de evolução.</p>':'')+plan.days.map(day=>'<details class="mindPlanDay" '+(day.day===first?'open':'')+'><summary>Dia '+day.day+' · '+new Date(day.due*1000).toLocaleDateString()+'</summary>'+day.activities.map(step=>'<section class="mindPlanActivity"><b>'+esc(titles[step.type]||step.type)+'</b><p>'+(step.source?.game?'Lance '+step.source.ply+' · '+esc(step.source.san)+' · '+(step.source.attributed?'partida registrada do jogador':'revisão importada/local'):'Atividade guiada da Academia ou registro pessoal')+'</p><p>'+(step.completed?(step.completion?.verified_activity?'✓ Atividade verificada':'✓ Registro pessoal'):'Pendente')+'</p><button data-mactivity="'+esc(step.id)+'" '+(step.completed?'disabled':'')+'>Iniciar</button>'+(!step.completed&&step.started?'<button data-mcomplete="'+esc(step.id)+'">Conferir conclusão</button>':'')+'</section>').join('')+'</details>').join('')+'<div id="mindPlanWork" role="status"></div>';
    qa('[data-mactivity]').forEach(b=>b.onclick=safe(()=>start(plan,b.dataset.mactivity)));qa('[data-mcomplete]').forEach(b=>b.onclick=safe(async()=>{await call({cmd:'completeActivity',plan:id,step:b.dataset.mcomplete});await showPlan(id);}));
  }
  async function start(plan,id){
    const step=plan.days.flatMap(d=>d.activities).find(s=>s.id===id);if(!step)throw Error('Atividade não encontrada.');
    if(step.source?.game&&['observe','blind','retry'].includes(step.type))await MindReview.open(await api('state?id='+step.source.game),step.source.ply);
    const result=await call({cmd:'planActivity',plan:plan.id,step:id,coach:MindReview.state.coach});
    active={plan:plan.id,step:id};tracking();
    if(result.action==='question')MindTeaching.showQuestion(result.question);
    else if(result.action==='review')MindReview.begin('retry');
    else if(result.action==='academy'){await go('academy');await lessonPage(result.lesson.id);tracking();}
    else if(result.action==='study_saved'){await showPlan(plan.id);message('Posição salva em Estudos.');}
    else if(result.action==='reflection'){
      const work=q('#mindPlanWork');if(!work)return;
      work.innerHTML='<label>'+esc(result.prompt)+'<textarea id="mindReflectionText" maxlength="2000"></textarea></label><button id="mindReflectionSave">Registrar reflexão</button>';
      q('#mindReflectionSave').onclick=safe(async()=>{const note=q('#mindReflectionText').value;await call({cmd:'completeActivity',plan:plan.id,step:id,note});await showPlan(plan.id);});q('#mindReflectionText').focus();
    }
  }
  async function learning(event){
    const memory=event.detail,old=q('#mindPlan');if(!old||q('#mindCurriculum'))return;
    old.onclick=safe(async()=>{
      const plan=await call({cmd:'plan',minutes:+q('#mindPlanMinutes').value,...filters()}),names=Object.fromEntries(memory.concepts||[]);
      q('#mindEvolution').innerHTML='<h3>Plano de '+plan.minutes+' minutos</h3><p>'+plan.attributed_sample+' partidas atribuídas · foco: '+esc(names[plan.concept]||'Observação')+'</p>'+plan.steps.map(s=>'<p>'+esc(s)+'</p>').join('')+(plan.limited_sample?'<small>Amostra limitada: plano exploratório.</small>':'')+plan.positions.map(e=>'<button data-mshort-game="'+esc(e.game)+'" data-ply="'+e.ply+'">Rever '+esc(e.san)+' · lance '+e.ply+'</button>').join('')+(plan.activities||[]).filter(a=>a.type==='academy').map(a=>'<button data-mshort-lesson="'+a.source.lesson+'">Praticar aula da Academia</button>').join('');
      qa('[data-mshort-game]').forEach(b=>b.onclick=safe(async()=>{await MindReview.open(await api('state?id='+b.dataset.mshortGame),+b.dataset.ply);MindReview.begin('retry');}));
      qa('[data-mshort-lesson]').forEach(b=>b.onclick=safe(async()=>{await go('academy');await lessonPage(+b.dataset.mshortLesson);}));
    });
    const saved=MindReview.state.prefs.learningFilters||{},period=q('#mindPeriod');
    const custom=document.createElement('option');custom.value='custom';custom.textContent='Período personalizado';period.append(custom);
    q('#mindSample').value=String(saved.limit||20);period.value=saved.from||saved.until?'custom':String(saved.days||36500);
    const dates=document.createElement('div');dates.id='mindLearningDates';dates.className='mindToolbar';
    dates.innerHTML='<label>De<input id="mindDateFrom" type="date" value="'+localDate(saved.from)+'"></label><label>Até<input id="mindDateUntil" type="date" value="'+localDate(saved.until)+'"></label><button id="mindApplyDates">Aplicar período</button>';
    period.closest('.mindToolbar').after(dates);dates.hidden=period.value!=='custom';
    const update=safe(async()=>{dates.hidden=period.value!=='custom';if(period.value==='custom')return;const selected=filters();MindReview.state.prefs.learningFilters=selected;await MindReview.persist();await MindReview.learning(selected);});
    q('#mindSample').onchange=update;period.onchange=update;
    q('#mindApplyDates').onclick=safe(async()=>{const selected=filters();MindReview.state.prefs.learningFilters=selected;await MindReview.persist();await MindReview.learning(selected);});
    const summary=document.createElement('section');summary.id='mindLongitudinal';summary.className='mindCard';dates.after(summary);longitudinal(memory);
    const daily=document.createElement('button');daily.id='mindDailyCoach';daily.textContent='Desafio do treinador de hoje';daily.onclick=safe(dailyCoach);summary.prepend(daily);
    const card=document.createElement('section');card.id='mindCurriculum';card.className='mindCard';
    const plans=memory.plans.filter(p=>p.kind==='curriculum');card.innerHTML='<h2>Currículos com posições reais</h2><label>Duração<select id="mindCurriculumDuration"><option value="7">7 dias</option><option value="30">30 dias</option><option value="custom">Personalizado</option></select></label><label id="mindCurriculumCustomLabel" hidden>Dias<input id="mindCurriculumCustom" type="number" min="1" max="90" value="14"></label><label>Minutos por sessão<select id="mindCurriculumMinutes">'+[5,10,20,30,60].map(n=>'<option value="'+n+'" '+(n===10?'selected':'')+'>'+n+'</option>').join('')+'</select></label><button id="mindCurriculumCreate">Criar currículo</button><label>Planos salvos<select id="mindSavedPlans"><option value="">Selecione…</option>'+plans.map(p=>'<option value="'+esc(p.id)+'">'+p.duration_days+' dias · '+new Date(p.stamp*1000).toLocaleDateString()+'</option>').join('')+'</select></label><div id="mindCurriculumBody"></div>';summary.after(card);
    q('#mindCurriculumDuration').onchange=()=>q('#mindCurriculumCustomLabel').hidden=q('#mindCurriculumDuration').value!=='custom';
    q('#mindCurriculumCreate').onclick=safe(async()=>{
      const selected=filters(),duration=q('#mindCurriculumDuration').value==='custom'?+q('#mindCurriculumCustom').value:+q('#mindCurriculumDuration').value;
      const plan=await call({cmd:'curriculum',duration_days:duration,minutes:+q('#mindCurriculumMinutes').value,...selected});
      const option=document.createElement('option');option.value=plan.id;option.textContent=plan.duration_days+' dias · '+new Date(plan.stamp*1000).toLocaleDateString();q('#mindSavedPlans').append(option);q('#mindSavedPlans').value=plan.id;await showPlan(plan.id);
    });
    q('#mindSavedPlans').onchange=safe(async event=>{if(event.target.value)await showPlan(event.target.value);});
    const current=MindReview.state.prefs.currentPlan;if(plans.some(p=>p.id===current)){q('#mindSavedPlans').value=current;await showPlan(current);}
  }
  async function dailyCoach(){
    const data=await call({cmd:'dailyCoach',coach:MindReview.state.coach||'auto'});
    if(data.action==='academy'){await go('academy');await lessonPage(data.lesson.id);message('Desafio de hoje: pratique esta aula. A conclusão registra uma atividade, sem comprovar domínio.');}
    else{await MindReview.open(await api('state?id='+data.challenge.source.game),data.challenge.source.ply);MindTeaching.showQuestion(data.question);}
  }
  function journeySection(data){
    if(!data)return '';
    return '<section id="mindJourneyEvidence" class="mindCard"><h2>Prática MIND na sua jornada</h2><p>'+esc(data.note)+'</p><p>'+data.verified_activities+' atividades verificadas · '+data.reflections+' reflexões pessoais · '+data.due+' atividades agendadas até hoje.</p><p>Second Chance: '+data.attempts.accepted+'/'+data.attempts.total+' tentativas aceitas, sendo '+data.attempts.without_recorded_hints+' sem dica registrada. Perguntas em revisão: '+data.questions.correct+'/'+data.questions.total+'.</p><p>Treino assistido ao vivo: '+data.educational.sessions+' sessões, '+data.educational.finished+' encerradas, '+data.educational.assistance_requests+' assistências. Contagem separada dos resultados competitivos.</p><div class="mindToolbar"><button id="mindJourneyDaily">Desafio do treinador de hoje</button><button id="mindJourneyLearning">Meu aprendizado</button></div>'+data.plans.map(p=>'<button data-mjourney-plan="'+esc(p.id)+'">Plano de '+p.days+' dias · '+p.completed+' atividades registradas</button>').join('')+'<h3>Diário · anotações reais</h3>'+data.notes.map(n=>'<button data-mjournal-game="'+esc(n.game)+'" data-ply="'+n.ply+'">'+(n.star?'★ ':'')+'Lance '+n.ply+' · '+esc(n.note||n.intent)+'</button>').join('')+'<small>Contagens dos '+data.plan_limit+' currículos mais recentes. Reflexões são relatos pessoais; o mapa não atribui domínio por concluí-las.</small></section>';
  }
  function bindJourney(){
    if(!q('#mindJourneyEvidence'))return;q('#mindJourneyDaily').onclick=safe(dailyCoach);q('#mindJourneyLearning').onclick=safe(()=>MindReview.learning());
    qa('[data-mjourney-plan]').forEach(b=>b.onclick=safe(async()=>{await MindReview.learning();await showPlan(b.dataset.mjourneyPlan);}));
    qa('[data-mjournal-game]').forEach(b=>b.onclick=safe(async()=>MindReview.open(await api('state?id='+b.dataset.mjournalGame),+b.dataset.ply)));
  }
  window.addEventListener('mind:learning',safe(learning));
  window.addEventListener('mind:journey',bindJourney);
  window.addEventListener('mind:graded',safe(async event=>{const {plan,step}=event.detail;await call({cmd:'completeActivity',plan,step});message('Resposta registrada no currículo.');}));
  return {showPlan,journeySection,dailyCoach};
})();
