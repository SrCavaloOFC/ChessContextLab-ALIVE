"use strict";
/* AUREA changes presentation; FLOW owns moves, clocks, sound and cancellation. */
const Aurea = (() => {
  const q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)];
  const themes={aurea:'AUREA · Obsidiana e dourado',classic:'FLOW Classic · Verde original',pure:'Pure Black · Efeitos reduzidos',contrast:'High Contrast · Alto contraste'};
  const boards={aurea:'Aurea Classic',obsidian:'Aurea Obsidian',aureaWalnut:'Walnut · Madeira',tournament:'Tournament',green:'FLOW Green · Jade original'};
  const family={home:'home',play:'play',bots:'play',local:'play',chess960:'play',engine:'play',arena:'play',rivals:'play',custom:'play',odds:'play',blindgame:'play',training:'training',contextHub:'training',tactical:'training',reaction:'training',mystery:'training',masters:'training',defense:'training',chaos:'training',turnaround:'training',real:'training',mirror:'training',decision:'training',puzzles:'puzzles',daily:'puzzles',today:'puzzles',race:'puzzles',survival:'puzzles',weak:'puzzles',spaced:'puzzles',learn:'learn',academy:'learn',journey:'learn',coach:'learn',ending:'learn',openings:'learn',mindTrainers:'learn',mindLearningNav:'learn',mindEducationNav:'learn',blind:'learn',analysis:'analysis',notebook:'analysis',universe:'library',history:'library',library:'library',stats:'stats',profile:'profile',settings:'settings'};
  const groups={
    play:[['bots','Bots'],['local','Partida local'],['chess960','Chess960'],['engine','Stockfish'],['arena','Arena'],['rivals','Rivals'],['odds','Odds Chess'],['custom','Posição livre']],
    training:[['contextHub','Visão geral'],['training','Surpresa'],['masters','Clássicas'],['defense','Defesa'],['chaos','Caos'],['turnaround','Reviravolta'],['tactical','Tático'],['reaction','Reação'],['mystery','Mistério'],['real','Context Real'],['decision','Decision']],
    puzzles:[['puzzles','Problemas'],['daily','Diário'],['race','Corrida'],['survival','Sobrevivência'],['weak','Fraquezas'],['spaced','Revisão espaçada']],
    learn:[['learn','Caminhos'],['academy','Academia'],['journey','Jornada'],['coach','Context Coach'],['mindTrainers','Treinadores'],['mindLearningNav','Meu aprendizado'],['mindEducationNav','Treino com coach'],['openings','Aberturas'],['ending','Finais'],['blind','Percepção']],
    analysis:[['analysis','Análise livre'],['notebook','Estudos'],['history','Revisar partida'],['coach','Exercícios pessoais']],
    library:[['library','Pesquisar partidas'],['universe','Universe'],['history','Histórico'],['notebook','Coleções de estudos']],
    stats:[['stats','Visão geral'],['daily','Calendário diário'],['profile','Conquistas']],profile:[['profile','Meu perfil'],['mindTrainers','Treinadores'],['stats','Evolução']]
  };
  let currentMetrics=null, requestVersion=0, settingsPreview=false,lookupVersion=0,coachesRequest=null;
  let preferenceQueue=Promise.resolve();
  function saveAurea(delta){const pending=preferenceQueue.catch(()=>{}).then(()=>savePrefs(typeof delta==='function'?delta():delta));preferenceQueue=pending;return pending;}
  const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const number=n=>Number(n||0).toLocaleString('pt-BR');
  const heading=(title,action='')=>`<div class="aureaSectionTitle"><h2>${esc(title)}</h2>${action}</div>`;
  const empty=text=>`<div class="aureaEmpty">${esc(text)}</div>`;
  const safe=fn=>(...args)=>Promise.resolve().then(()=>fn(...args)).catch(e=>message(e.message));
  const originalButtons=new Map(qa('#rail nav button').map(b=>[b.id,b]));

  function applyTheme(theme=pref.aureaTheme||'aurea',density=pref.aureaDensity||'comfortable') {
    document.body.dataset.aurea=Object.hasOwn(themes,theme)?theme:'aurea';
    document.body.dataset.aureaDensity=density==='compact'?'compact':'comfortable';
    document.documentElement.style.colorScheme='dark';
    const logo=q('#rail .brand img');if(logo)logo.src=theme==='classic'?'/static/knight.svg':'/static/aurea-knight.svg';
  }
  const priorApply=applyPrefs;applyPrefs=function(){priorApply();if(!settingsPreview)applyTheme();applyCustomAvatar();};
  function applyCustomAvatar(){
    if(!validAvatar(pref.aureaAvatar))return;
    const img=`<img class="aureaAvatarPreview" alt="Seu avatar" src="${pref.aureaAvatar}">`;
    if(q('#me'))q('#me').innerHTML=img;
    const own=q('#bottomPlayer .avatar.you');if(own)own.innerHTML=img;
  }
  function validAvatar(src){return typeof src==='string'&&src.length<=14000&&/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(src);}
  const oldPlayers=renderPlayers;renderPlayers=function(){oldPlayers();applyCustomAvatar();};
  // Preserve saved green/other boards. Only profiles without a board preference use the new default.
  defaults.squares='aurea';
  function updateNav(id){
    const parent=family[id]||id;document.body.dataset.aureaScene=id;
    if(id==='contextHub')q('#crumb').textContent='Chess Context';if(id==='learn')q('#crumb').textContent='Aprender';
    for(const b of qa('#rail nav>button')){b.classList.toggle('active',b.id===parent);if(b.id===parent)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
    const host=q('#aureaSubnav');if(host)host.innerHTML=(groups[parent]||[]).map(([route,label])=>`<button data-go="${route}" class="${route===id?'active':''}" ${route===id?'aria-current="page"':''}>${esc(label)}</button>`).join('');
  }
  const oldNav=setNav;setNav=function(id){oldNav(id);updateNav(id);};
  function installNavigation(){
    const nav=q('#rail nav'),legacy=document.createElement('div');legacy.id='aureaLegacyNav';legacy.hidden=true;
    const learn=button('Aprender',()=>go('learn'));learn.id='learn';learn.title='Aprender';learn.setAttribute('aria-label','Aprender');learn.innerHTML=icon('books')+'<span>Aprender</span>';
    const order=['home','play','training','puzzles','learn','analysis','stats','library','profile','settings'];
    nav.append(learn);for(const node of [...nav.children])if(!order.includes(node.id))legacy.append(node);
    for(const id of order)nav.append(q('#'+id));nav.append(legacy);
    q('#training').onclick=()=>go('contextHub');
    q('#rail .brand div').classList.add('aureaWordmark');q('#rail .brand div').innerHTML='Chess Context <span>Lab</span><small>AUREA · 6.0</small>';
    q('.navfoot').textContent='6.0 AUREA · OFFLINE';
    const note=document.createElement('div');note.className='aureaRailNote';note.innerHTML='<b>The Art of Thinking.</b>Uma posição. Novas maneiras de pensar.';q('.navfoot').before(note);
    const sub=document.createElement('div');sub.id='aureaSubnav';sub.setAttribute('role','navigation');sub.setAttribute('aria-label','Nesta área');q('header').after(sub);
  }
  const oldGo=go;go=async function(id){
    if(['mindTrainers','mindLearningNav','mindEducationNav'].includes(id)){
      if(busy)return;const nav=++navigation;await refreshDashboard();if(nav!==navigation||busy)return;if(dash?.active){resume();return message('Conclua a partida para abrir esta área.');}
      focusMode(false);clearTimeout(poll);setNav(id);originalButtons.get(id)?.click();return;
    }
    return oldGo(id);
  };
  routes5.learn=['Aprender',learnHub];routes5.contextHub=['Chess Context',contextHub];
  function learnHub(){
    panel('O próximo passo é seu.','Aprenda no seu ritmo. Todo o conteúdo permanece disponível.',
      actions([['academy','books','Academia','Fundamentos, tática e estratégia.'],['journey','study','Minha jornada','Progresso observado e próximos passos.'],['mindEducationNav','award','Treino com coach','Sessões guiadas nas suas posições.'],['mindLearningNav','history','Meu aprendizado','Coach Memory e revisões pessoais.'],['openings','board','Aberturas','Pratique e explore seu repertório.'],['ending','flag','Finais','Posições práticas contra o Stockfish.'],['coach','puzzle','Exercícios pessoais','Decisões, dificuldades e repetição.'],['blind','eye','Visão de tabuleiro','Percepção e reconstrução de posições.'],['mindTrainers','user','Meus treinadores','Doze abordagens, as mesmas evidências.']])+`<section class="panel card"><h2>Aprender e compreender</h2><p>${number(dash.lessons.length)} aulas concluídas. Concluir uma aula registra sua atividade; não certifica domínio de uma habilidade.</p></section>`);
  }
  function contextHub(){
    panel('Entre na história do jogo.','Chess Context · jogue decisões no contexto de uma partida real.',
      `<section class="aureaHero"><div class="kicker">O CORAÇÃO DO CHESS CONTEXT LAB</div><h1>Além do lance.<br><em>O contexto.</em></h1><p>Jogue desde a abertura. Descubra a partida de origem depois de tomar suas próprias decisões.</p>${linkTo('training','Partida surpresa','play','primary')}</section>`+
      actions(available.filter(([r])=>family[r]==='training')));
  }
  function ring(value,label,description){
    const valid=Number.isFinite(value),clamped=valid?Math.max(0,Math.min(100,value)):0;
    return `<div class="aureaRingLayout" title="${esc(description)}"><div class="aureaRing" role="img" aria-label="${esc(label+': '+(valid?value.toLocaleString('pt-BR',{maximumFractionDigits:2})+'%':'sem dados')+'. '+description)}" style="--a-ring:${valid?clamped*3.14159:0}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50"/><circle cx="60" cy="60" r="50" ${valid?'':'style="stroke:transparent"'}/></svg><strong>${valid?value.toLocaleString('pt-BR',{maximumFractionDigits:value<1?2:0})+'%':'—'}</strong></div><div class="aureaRingNotes">${esc(label)}<br>${esc(valid?description.split('. ')[0]+'.':'Resolva seu primeiro problema para começar. Consulte as metas nas estatísticas.')}</div></div>`;
  }
  function ratingGraph(period){
    const points=period?.points||[];if(!points.length)return empty('O gráfico começa após uma tentativa competitiva válida.');
    const min=Math.min(...points.map(p=>p.rating))-8,max=Math.max(...points.map(p=>p.rating))+8;
    const first=points[0].stamp,last=points.at(-1).stamp;
    const coords=points.map(p=>`${last===first?150:(p.stamp-first)/(last-first)*300},${66-(p.rating-min)/(max-min)*60}`).join(' ');
    return `<svg class="spark" viewBox="0 0 300 72" preserveAspectRatio="none" role="img" aria-label="Evolução do rating interno de problemas: ${points.length} pontos observados"><path d="M0 20H300M0 50H300" stroke="var(--edge)" fill="none"/><polyline points="${coords}" fill="none" stroke="var(--accent)" stroke-width="2"/>${points.length===1?`<circle cx="150" cy="${66-(points[0].rating-min)/(max-min)*60}" r="3" fill="var(--accent)"/>`:''}</svg>`;
  }
  function periodSelect(id,value=pref.aureaPeriod||'30'){return `<select id="${id}" class="aureaPeriod" aria-label="Período do rating">${selectList({'7':'7 dias','30':'30 dias','90':'90 dias',all:'Histórico'},value)}</select>`;}
  function progressCard(){
    const s=dash.stats,m=currentMetrics,period=m?.ratingPeriods?.[pref.aureaPeriod||'30'];
    return `<span class="aureaLabel">RATING TÁTICO ${periodSelect('aureaRatingPeriod')}</span><strong>${number(s.rate)}</strong>${period?.change?`<span class="aureaDelta ${period.change<0?'negative':''}">${period.change>0?'+':''}${number(period.change)}</span>`:''}<small> · interno de problemas</small>${ratingGraph(period)}<div class="aureaMetricFoot"><span>Recorde ${number(s.peak)}</span><span>${period?.count?number(period.count)+' tentativas no período':'Sem tentativas no período'}</span></div>`;
  }
  function progressRing(){
    const metric=pref.aureaRing||'success',m=currentMetrics;
    const select=`<select id="aureaRingMetric" class="aureaPeriod" aria-label="Métrica circular">${selectList({success:'Taxa de acertos',coverage:'Biblioteca',goal:'Meta diária'},metric)}</select>`;
    if(!m)return `<span class="aureaLabel">SEU TREINO ${select}</span>${empty('Carregando métricas verificadas…')}`;
    let value,description,label;
    if(metric==='coverage'){label='Biblioteca resolvida';value=m.libraryTotal?100*m.uniqueSolved/m.libraryTotal:null;description=`${number(m.uniqueSolved)} problemas únicos sem dicas / ${number(m.libraryTotal)} disponíveis.`;}
    else if(metric==='goal'){const goal=Number(pref.aureaGoalPuzzles||0);label='Meta diária';value=goal?100*m.today.solved/goal:null;description=goal?`${number(m.today.solved)} de ${goal} problemas únicos sem dicas hoje.`:'Defina uma meta opcional nas estatísticas.';}
    else{label='Taxa de acertos';value=m.validAttempts?100*m.correctAttempts/m.validAttempts:null;description=`${number(m.correctAttempts)} acertos em ${number(m.validAttempts)} tentativas concluídas sem dicas nem assistência. Repetições contam como tentativas.`;}
    return `<span class="aureaLabel">SEU TREINO ${select}</span>${ring(value,label,description)}`;
  }
  function dailyPreview(){
    const m=currentMetrics,p=m?.daily,done=Object.hasOwn(dash.stats.daily,dash.today);
    return `<div class="miniBoard5" role="img" aria-label="Posição real do desafio diário">${p?miniature5(p.fen):''}</div><div><span class="kicker">${esc(formatDate(dash.today))}</span><h2>${done?'Desafio concluído.':'Encontre o melhor lance.'}</h2><p>${done?'Seu tempo: '+dash.stats.daily[dash.today].toLocaleString('pt-BR')+' s':'Leia a posição. Confie no seu cálculo.'}</p>${linkTo('today',done?'Revisar desafio':'Resolver desafio','next','soft')}</div><div class="aureaDailyMeta">DIFICULDADE<b>${p?number(p.rating)+' · tática':'Carregando…'}</b>PRÓXIMO DESAFIO<b id="nextDay"></b></div>`;
  }
  function loadHomeCoach(ticket,nav){
    if(dash.active)return;
    coachesRequest??=api('mind',{cmd:'catalogue'}).catch(e=>{coachesRequest=null;throw e;});
    coachesRequest.then(data=>{if(ticket!==requestVersion||nav!==navigation||scene!=='home'||!q('.aureaCoachPrompt'))return;
      const selected=pref.mind?.coach||'helena',index=data.coaches.findIndex(c=>c.id===selected),c=data.coaches[index],base=c?.base?Math.max(0,data.coaches.findIndex(x=>x.id===c.base)):Math.max(0,index);
      const portrait=c?.avatar?`<img class="mindPortrait" src="${esc(c.avatar)}" alt="${esc(c.name)}">`:c?`<span class="mindPortrait mindAtlas" data-expression="neutral" role="img" aria-label="Retrato de ${esc(c.name)}" style="background-position:${base%4*100/3}% ${Math.floor(base/4)*50}%"></span>`:`<img width="40" height="40" alt="" src="/static/aurea-knight.svg">`;
      q('.aureaCoachPrompt').innerHTML=portrait+`<div><b>${c?'Com '+esc(c.name):'Treinador automático'}</b><p>${dash.due+dash.due5?number(dash.due+dash.due5)+' posições pessoais para revisar.':c?esc(c.specialty):'Escolha uma atividade para começar.'}</p></div>${linkTo(dash.due?'spaced':dash.due5?'coach':'learn','Abrir','next','text')}`;
    }).catch(()=>{});
  }
  addEventListener('mind:trainers',()=>{coachesRequest=null;});
  function activityList(rows){
    if(!rows?.length)return empty('Seu próximo treino começa uma nova história.');
    return rows.map((r,i)=>`<button class="entry" data-aurea-activity="${i}"><span>${icon(r.kind==='puzzle'?'puzzle':r.kind==='lesson'?'books':r.kind==='review'?'study':'history')}</span><span><b>${esc(r.kind==='puzzle'?'Problema #'+r.item:r.label)}</b><small>${esc(r.kind==='puzzle'?({solved:'Resolvido',wrong:'Tentativa registrada',assisted:'Com assistência',abandoned:'Encerrado',timeout:'Tempo encerrado'}[r.label]||r.label):r.kind==='lesson'?'Aula concluída':r.kind==='review'?'Análise concluída':'Partida arquivada')} · ${esc(new Date(r.stamp*1000).toLocaleDateString('pt-BR'))}</small></span>${icon('next')}</button>`).join('');
  }
  function bindActivities(host,rows){host.onclick=safe(async e=>{const b=e.target.closest('[data-aurea-activity]');if(!b)return;const r=rows[+b.dataset.aureaActivity];if(!r||busy)return;if(dash?.active){resume();return message('Conclua a partida para abrir outra atividade.');}
    if(r.kind==='puzzle')return startPuzzle({mode:'free',pid:r.item});
    if(r.kind==='lesson'){const nav=++navigation,lessons=await request4('academy');if(nav!==navigation)return;const lesson=lessons.find(l=>l.topic===r.item);if(!lesson)return go('academy');setNav('academy');return lessonPage(lesson.id);}
    const nav=++navigation,state=await api('state?id='+encodeURIComponent(r.item));if(nav!==navigation||busy)return;return MindReview.open(state);
  });}
  dashboard=function(){
    currentMetrics=null;const ticket=++requestVersion,nav=navigation,active=dash.active,unfinished=dash.attempt&&!dash.attempt.result;
    const cont=active?'resume':unfinished?'resumePuzzle':null,hour=new Date().getHours();
    const greeting=hour<12?'Bom dia':hour<18?'Boa tarde':'Boa noite';
    panel('', '',`<div class="aureaHome" id="aureaHome"><div class="aureaWelcome"><p>${greeting}, <b>${esc(pref.name)}</b>.</p><time>${esc(formatDate(dash.today))}</time></div><div class="aureaTop"><section class="aureaHero"><div class="kicker">CHESS CONTEXT LAB · THE ART OF THINKING</div><h1>Cada movimento.<br>Uma nova<br><em>perspectiva.</em></h1><p>${cont?'Sua posição está salva. Continue de onde parou.':'Jogue, compreenda e evolua. A arte está em como você pensa.'}</p>${linkTo(cont||'play',cont?'Continuar treino':'Jogar agora','play','primary')}${linkTo('contextHub','Descubra o Chess Context',null,'aureaHeroSecondary')}</section><div class="aureaAside"><section class="panel aureaArchive">${heading('Arquivo vivo',linkTo('universe','Explorar','next','text'))}<div id="spot5">${empty(active?'O arquivo continua disponível depois da partida.':'Preparando um clássico da biblioteca…')}</div></section><section class="panel aureaCoachPrompt">${avatar(pref.avatar)}<div><b>${dash.due+dash.due5?'Novas perspectivas esperam.':'Seu próximo passo.'}</b><p>${dash.due+dash.due5?number(dash.due+dash.due5)+' posições pessoais para revisar.':'Conheça os caminhos de aprendizado.'}</p></div>${linkTo(dash.due?'spaced':dash.due5?'coach':'learn','Abrir','next','text')}</section></div></div>${heading('Seu progresso',linkTo('stats','Ver estatísticas','next','text'))}<div class="aureaProgress"><section class="panel aureaMetric" id="aureaRating">${progressCard()}</section><section class="panel aureaMetric" id="aureaRingCard">${progressRing()}</section><div class="aureaMetricStack"><section class="panel aureaMiniMetric">${icon('calendar')}<div><small>DIAS ATIVOS · 84 DIAS</small><b id="aureaActiveDays">—</b></div></section><section class="panel aureaMiniMetric">${icon('books')}<div><small>AULAS CONCLUÍDAS</small><b>${number(dash.lessons.length)} <small>na Academia</small></b></div></section></div></div><div class="aureaBottom"><div>${heading('O desafio de hoje')}<section class="panel aureaDaily" id="aureaDaily">${dailyPreview()}</section></div><div>${heading('Atividades recentes',linkTo('history','Histórico','next','text'))}<section class="panel aureaActivity">${latest()}</section></div></div><div class="aureaQuickLinks">${linkTo('bots','Escolher um adversário','bot')}${linkTo('puzzles','Treinar tática','puzzle')}${linkTo('mindLearningNav','Meu aprendizado','study')}${linkTo('notebook','Abrir estudos','books')}</div><div class="aureaFooter">Cada partida, uma oportunidade de <span>compreender.</span></div></div>`);
    q('#portal>.heading').hidden=true;
    if(!active)spot5();
    loadHomeCoach(ticket,nav);
    api('aurea').then(m=>{
      if(ticket!==requestVersion||nav!==navigation||scene!=='home'||!q('#aureaHome'))return;
      currentMetrics=m;q('#aureaRating').innerHTML=progressCard();q('#aureaRingCard').innerHTML=progressRing();q('#aureaDaily').innerHTML=dailyPreview();q('#aureaActiveDays').textContent=number(m.activeDays);const recent=m.activities?.slice(0,4)||[];q('.aureaActivity').innerHTML=activityList(recent);bindActivities(q('.aureaActivity'),recent);bindMetrics();
    }).catch(e=>{if(ticket!==requestVersion||nav!==navigation||!q('#aureaHome'))return;q('#aureaRingCard').innerHTML=`<p class="aureaError">Não foi possível carregar as métricas. ${esc(e.message)}</p><button class="text" id="aureaRetryMetrics">Tentar novamente</button>`;q('#aureaRetryMetrics').onclick=()=>go('home');});
    bindMetrics();
  };
  const previousSpot=spot5;spot5=async function(){await previousSpot();const b=q('#spot5 .miniBoard5');if(b?.getAttribute('aria-pressed')==='true')b.click();};
  function bindMetrics(){
    if(q('#aureaRatingPeriod'))q('#aureaRatingPeriod').onchange=safe(async e=>{await saveAurea({aureaPeriod:e.target.value});if(scene==='home'&&q('#aureaRating')){q('#aureaRating').innerHTML=progressCard();bindMetrics();}});
    if(q('#aureaRingMetric'))q('#aureaRingMetric').onchange=safe(async e=>{await saveAurea({aureaRing:e.target.value});if(scene==='home'&&q('#aureaRingCard')){q('#aureaRingCard').innerHTML=progressRing();bindMetrics();}});
  }
  botPage=function(){
    const nav=navigation;
    panel('Tantos estilos. O seu próximo rival.','Adversários locais com faixas internas de dificuldade. Não equivalem a rating humano certificado.',
      `<div class="aureaBotTools"><label>Encontre seu adversário<input type="search" id="aureaBotSearch" placeholder="Nome, estilo ou personalidade"></label><label>Dificuldade<select id="aureaBotTier"><option value="all">Todos os níveis</option>${[...new Set(dash.bots.map(b=>b.group))].map(g=>`<option value="${g}">${esc(dash.bots.find(b=>b.group===g).level)}</option>`).join('')}</select></label><label>Visualização<select id="aureaBotView">${selectList({compact:'Compacta',detailed:'Detalhada'},pref.aureaBotView||'compact')}</select></label><label>Favoritos<select id="aureaBotFavorites"><option value="all">Todos</option><option value="favorites">Somente favoritos</option></select></label></div><div class="botGrid" id="botGrid"></div>`,linkTo('rivals','Meus confrontos','bot','soft'));
    const draw=()=>{
      const search=fold(q('#aureaBotSearch').value),tier=q('#aureaBotTier').value,view=q('#aureaBotView').value,only=q('#aureaBotFavorites').value==='favorites',favorites=Array.isArray(pref.aureaFavoriteBots)?pref.aureaFavoriteBots:[];
      q('#botGrid').classList.toggle('aureaBotCompact',view==='compact');
      const bots=dash.bots.filter(b=>(tier==='all'||b.group===+tier)&&(!only||favorites.includes(b.id))&&fold([b.name,b.style,b.description,b.temper].join(' ')).includes(search));
      q('#botGrid').innerHTML=bots.map(b=>{const r=dash.stats.bots[b.id]||{win:0,draw:0,loss:0};return `<section class="panel aureaBotCard"><div class="identity">${avatar(b.id)}<div><h2>${esc(b.name)}</h2><small>${esc(b.level)}</small></div><button type="button" data-aurea-favorite="${b.id}" aria-label="Favorito: ${esc(b.name)}" aria-pressed="${favorites.includes(b.id)}" title="Marcar favorito">${icon('star')}</button></div><div class="aureaBotStyle">${esc(b.style)} · ${esc(b.temper)}</div><p>${esc(b.description)}</p><details><summary>Conhecer ${esc(b.name)}</summary><p>${esc(b.description)}</p><p>Melhor resultado registrado: ${r.win?'vitória':r.draw?'empate':r.loss?'derrota':'sem confrontos concluídos'}.</p></details><div class="row"><small>${r.win} V · ${r.draw} E · ${r.loss} D</small><button class="primary" data-bot="${b.id}">${icon('play')}Jogar</button></div></section>`;}).join('')||empty('Nenhum adversário corresponde aos filtros.');
    };
    for(const id of ['aureaBotSearch','aureaBotTier','aureaBotFavorites'])q('#'+id).oninput=draw;
    q('#aureaBotView').onchange=safe(async e=>{await saveAurea({aureaBotView:e.target.value});if(nav===navigation&&scene==='bots')draw();});
    q('#botGrid').onclick=safe(async e=>{const b=e.target.closest('[data-aurea-favorite]');if(!b||b.disabled)return;const id=+b.dataset.aureaFavorite;b.disabled=true;try{await saveAurea(()=>{const favorites=new Set(Array.isArray(pref.aureaFavoriteBots)?pref.aureaFavoriteBots:[]);favorites.has(id)?favorites.delete(id):favorites.add(id);return {aureaFavoriteBots:[...favorites]};});if(nav===navigation&&scene==='bots')draw();}finally{if(b.isConnected)b.disabled=false;}});draw();
  };
  const oldStats=statsPage;statsPage=function(){
    oldStats();const nav=navigation,host=document.createElement('section');host.id='aureaStats';host.className='panel card';host.innerHTML='<h2>Constância, metas e evolução</h2><div class="aureaLoading">Carregando registros reais…</div>';q('#portal>.metrics')?.after(host);if(!host.isConnected)q('#portal').append(host);
    api('aurea').then(m=>{if(nav!==navigation||!host.isConnected)return;currentMetrics=m;drawStatistics(host,m);}).catch(e=>{if(host.isConnected)host.innerHTML=`<p class="aureaError">${esc(e.message)}</p>`;});
  };
  function goalRows(m){
    return [['aureaGoalPuzzles','Problemas únicos sem dicas','solved'],['aureaGoalGames','Partidas concluídas','games'],['aureaGoalLessons','Aulas concluídas','lessons']].flatMap(([key,label,field])=>{const goal=Number(pref[key]||0);return goal?[`<div class="aureaGoalRow"><span>${esc(label)}<b>${number(m.today[field])} / ${goal} hoje</b></span><progress max="${goal}" value="${Math.min(goal,m.today[field])}">${m.today[field]}/${goal}</progress><span>${number(m.week[field])} / ${goal*7} na semana móvel · meta semanal proporcional</span></div>`]:[];}).join('')||empty('Metas são opcionais. Escolha um objetivo que combine com sua rotina.');
  }
  function drawStatistics(host,m){
    const key=pref.aureaPeriod||'30';host.innerHTML=`<div class="row"><h2>Sua evolução, sem atalhos.</h2>${periodSelect('aureaStatsPeriod',key)}</div><div id="aureaStatsGraph">${ratingGraph(m.ratingPeriods[key])}</div><p>Rating interno de problemas, incluindo as penalidades por erro ou dica. Acertos com auxílio não somam pontos. ${number(m.validAttempts)} tentativas sem dicas nem assistência; ${number(m.assistedAttempts)} registros com assistência ou dicas, acompanhados separadamente.</p><h3>Calendário de atividades · últimos 84 dias</h3><div class="aureaCalendar" id="aureaCalendar">${m.calendar.map(d=>`<button type="button" data-activity-day="${d.day}" data-count="${d.total}" aria-pressed="false" title="${esc(d.day+' · '+d.total+' atividades')}">${d.day.slice(-2)}</button>`).join('')}</div><div id="aureaDayDetails" role="status">Selecione um dia para ver os registros.</div><h3>Metas no seu ritmo</h3><div id="aureaGoalRows">${goalRows(m)}</div><details><summary>Configurar metas opcionais</summary><div class="aureaGoalEdit">${[['aureaGoalPuzzles','Problemas únicos sem dicas por dia'],['aureaGoalGames','Partidas concluídas por dia'],['aureaGoalLessons','Aulas por dia']].map(([key,label])=>`<label>${label}<input type="number" data-aurea-goal="${key}" min="0" max="1000" value="${Number(pref[key]||0)}"></label>`).join('')}</div><p>Use 0 para desativar. A meta semanal equivale a sete metas diárias. Sem penalidades por dias de descanso.</p><button class="soft" id="aureaSaveGoals">Salvar metas</button></details>`;
    q('#aureaStatsPeriod').onchange=safe(async e=>{await saveAurea({aureaPeriod:e.target.value});if(host.isConnected)q('#aureaStatsGraph').innerHTML=ratingGraph(m.ratingPeriods[e.target.value]);});
    q('#aureaCalendar').onclick=e=>{const b=e.target.closest('[data-activity-day]');if(!b)return;const d=m.calendar.find(d=>d.day===b.dataset.activityDay),rows=(m.activities||[]).filter(r=>r.day===d.day);qa('[data-activity-day]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));const box=q('#aureaDayDetails');box.innerHTML=`<p>${esc(formatDate(d.day))} · ${d.attempts} problemas, ${d.games} partidas, ${d.lessons} aulas, ${d.reviews} revisões.</p>${activityList(rows)}<small>Detalhes limitados aos ${m.activitiesLimit||400} registros mais recentes do recorte. As contagens acima incluem todo o dia.</small>`;bindActivities(box,rows);};
    q('#aureaSaveGoals').onclick=safe(async()=>{const delta={};for(const el of qa('[data-aurea-goal]')){const n=Number(el.value);if(!Number.isInteger(n)||n<0||n>1000)throw Error('Escolha metas inteiras entre 0 e 1000.');delta[el.dataset.aureaGoal]=n;}await saveAurea(delta);if(host.isConnected)q('#aureaGoalRows').innerHTML=goalRows(m);message('Metas salvas. Treine no seu ritmo.');});
  }
  const priorProfile=profilePage;profilePage=function(){
    priorProfile();const identity=q('#nickname')?.closest('.card');if(!identity)return;
    let pickedLegacyAvatar=false;q('#avatars').addEventListener('click',e=>{if(e.target.closest('[data-avatar]'))pickedLegacyAvatar=true;});
    q('#saveProfile').onclick=safe(async()=>{await saveAurea({name:q('#nickname').value,avatar:+q('#avatars .chosen').dataset.avatar,...(pickedLegacyAvatar?{aureaAvatar:''}:{})});message('Perfil salvo');});
    const block=document.createElement('div');block.className='aureaProfileExtras';block.innerHTML=`<h3>Seu avatar</h3><div class="aureaAppearancePreview">${validAvatar(pref.aureaAvatar)?`<img class="aureaAvatarPreview" alt="Seu avatar" src="${pref.aureaAvatar}">`:avatar(pref.avatar)}<label>Importar imagem local<input id="aureaAvatarFile" type="file" accept="image/png,image/jpeg,image/webp"></label></div><button class="text" id="aureaRemoveAvatar">Usar avatar do aplicativo</button><p>Imagem reduzida e guardada somente neste computador. Até 5 MB na importação.</p>`;identity.append(block);
    q('#aureaAvatarFile').onchange=safe(async e=>{const file=e.target.files[0];if(!file)return;if(file.size>5*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Escolha PNG, JPEG ou WebP de até 5 MB.');const url=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Não foi possível ler a imagem.'));reader.readAsDataURL(file);});try{const img=new Image();img.src=url;await img.decode();const c=document.createElement('canvas');c.width=c.height=96;const ctx=c.getContext('2d'),size=Math.min(img.width,img.height);ctx.drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,96,96);const data=c.toDataURL('image/jpeg',.65);if(!validAvatar(data))throw Error('A imagem ainda é muito detalhada. Escolha outra imagem menor.');await saveAurea({aureaAvatar:data});if(scene==='profile')profilePage();message('Avatar salvo localmente.');}finally{e.target.value='';}});
    q('#aureaRemoveAvatar').onclick=safe(async()=>{await saveAurea({aureaAvatar:''});if(scene==='profile')profilePage();});
  };
  function extendBoardOptions(){for(const el of qa('select[data-pref=squares],select[data-quick=squares]')){const value=[...el.options].some(o=>o.value===pref.squares)?el.value:pref.squares;for(const [key,label]of Object.entries(boards))if(![...el.options].some(o=>o.value===key))el.add(new Option(label,key));el.value=value;}}
  const originalBuild=buildPrefs;buildPrefs=function(){
    q('#settingsModal .aureaSettingsNav')?.remove();
    originalBuild();extendBoardOptions();const root=q('#preferences'),pane=document.createElement('div');pane.className='aureaSettingsSection';pane.id='aureaAppearance';pane.hidden=true;
    pane.innerHTML=`<h3>Aurea Design System</h3><label>Perfil visual<select data-pref="aureaTheme" id="aureaTheme">${selectList(themes,pref.aureaTheme||'aurea')}</select></label><label>Densidade<select data-pref="aureaDensity" id="aureaDensity">${selectList({comfortable:'Confortável',compact:'Compacta'},pref.aureaDensity||'comfortable')}</select></label><div class="aureaAppearancePreview full"><img alt="Símbolo original do cavalo" src="/static/aurea-knight.svg"><div><b>The Art of Thinking.</b><p>Prévia do tema. Salve para manter ou feche para cancelar.</p></div></div><p>FLOW Classic preserva a paleta verde original. As páginas e os dados são compartilhados por todos os temas.</p>`;
    root.insertBefore(pane,q('#savePrefs'));
    const nav=document.createElement('div');nav.className='aureaSettingsNav';nav.setAttribute('aria-label','Categorias das configurações');
    const categories=[['general','Geral'],['appearance','Aparência'],['board','Tabuleiro'],['movement','Movimento'],['audio','Áudio'],['bots','Bots'],['coaches','Treinadores'],['engine','Motor'],['access','Acessibilidade'],['data','Dados e privacidade']];
    nav.innerHTML=categories.map(([key,label])=>`<button type="button" data-aurea-category="${key}" aria-pressed="false">${label}</button>`).join('');root.before(nav);
    const oldPanes=qa('#preferences>.prefPane');const legacyTabs=root.querySelector(':scope>.tabs');if(legacyTabs)legacyTabs.hidden=true;
    const extra=document.createElement('div');extra.id='aureaSettingsExtra';extra.className='aureaSettingsSection';root.insertBefore(extra,q('#savePrefs'));
    const rows=[...oldPanes.flatMap(p=>[...p.children])];
    const classify=el=>{const input=el.matches('label')?el.querySelector('[data-pref],[data-flow]'):null,key=input?.dataset.pref;if(!key)return el.classList.contains('soundGrid')?'audio':el.classList.contains('flowPreviewBox')?'movement':(el.id==='miniTheme'||el.classList.contains('pieceLibrary')||el.classList.contains('boardLibrary'))?'board':el.tagName==='SMALL'?'general':null;if(['font','contrast','motionStyle'].includes(key))return'access';if(['squares','pieces','lightColor','darkColor','pieceScale','shadows','edges','size','coords','highlight','arrow','orient','legal','taken','adv'].includes(key))return'board';if(['motionCharacter','flowMotion','motion','speed','premove','drag','click','autoqueen','confirmMove','flowReviewSound'].includes(key))return'movement';if(['flowDialogue','flowMemory','dialogue','expressions'].includes(key))return'bots';if(/Volume$/.test(key)||['volume','pack','mute','notify'].includes(key))return'audio';return'general';};
    const rowCategories=new Map(rows.map(el=>[el,classify(el)]));
    for(const el of rows){if(el.id==='flowForget')rowCategories.set(el,'bots');if(el.id==='flowResetAudio')rowCategories.set(el,'audio');if(el.matches('label')&&el.querySelector('[data-pref=theme]'))rowCategories.set(el,null);}
    for(const el of rows)if(el.matches('label')&&el.querySelector('[data-flow]'))rowCategories.set(el,'bots');
    for(const el of rows)if(el.tagName==='SMALL')rowCategories.set(el,/Para anotar/.test(el.textContent)?'board':/ambiente/.test(el.textContent)?'audio':'bots');
    function activate(key){
      for(const el of rows)el.hidden=rowCategories.get(el)!==key;for(const p of oldPanes)p.hidden=![...p.children].some(el=>!el.hidden);
      q('#perf').hidden=key!=='engine';pane.hidden=key!=='appearance';extra.hidden=!['coaches','data'].includes(key);
      q('#savePrefs').hidden=key==='engine';
      if(key==='coaches')extra.innerHTML='<h3>Treinadores MIND</h3><p>Personagens, explicações e voz local permanecem nas suas áreas próprias.</p><button type="button" class="soft" data-aurea-settings-go="mindTrainers">Escolher treinador e voz</button><button type="button" class="soft" data-aurea-settings-go="mindEducationNav">Treino guiado</button>';
      if(key==='data')extra.innerHTML='<h3>Seus dados ficam com você.</h3><p>Histórico, estudos, preferências e backups permanecem no perfil local existente. A reformulação não cria conta externa.</p><button type="button" class="soft" data-aurea-settings-go="profile">Backup, restauração e exportação</button>';
      for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.aureaCategory===key));
    }
    nav.onclick=e=>{const b=e.target.closest('[data-aurea-category]');if(b)activate(b.dataset.aureaCategory);};
    extra.onclick=e=>{const b=e.target.closest('[data-aurea-settings-go]');if(b){q('#settingsModal').close();go(b.dataset.aureaSettingsGo);}};
    pane.oninput=()=>{settingsPreview=true;applyTheme(q('#aureaTheme').value,q('#aureaDensity').value);};
    // Legacy tab actions remain available to existing tools and preview controls.
    const priorClick=root.onclick;root.onclick=e=>{if(e.target.dataset.tab!==undefined){for(const el of rows)el.hidden=false;pane.hidden=extra.hidden=true;}priorClick?.(e);};
    activate('general');
  };
  for(const id of ['settings','library','history'])originalButtons.get(id)?.addEventListener('click',()=>updateNav(id));
  for(const id of ['settingsModal','libraryModal','historyModal'])q('#'+id)?.addEventListener('close',()=>updateNav(scene));
  q('#settingsModal').addEventListener('close',()=>{settingsPreview=false;applyTheme();});
  const observer=new MutationObserver(()=>extendBoardOptions());observer.observe(q('#settingsModal'),{childList:true,subtree:true});
  const syncMenu=()=>q('#menu').setAttribute('aria-expanded',String(matchMedia('(max-width:1120px)').matches?document.body.classList.contains('menuOpen'):!document.body.classList.contains('collapsed')));
  const bodyObserver=new MutationObserver(()=>{if(q('#flowQuick'))extendBoardOptions();syncMenu();});bodyObserver.observe(document.body,{childList:true,attributes:true,attributeFilter:['class']});syncMenu();
  lookup=function(){
    const dialog=q('#lookup'),query=q('#queryTool'),results=q('#foundTools'),ticket=++lookupVersion;let contentReady=Promise.resolve();
    const targets=[...originalButtons].map(([id,b])=>({title:b.title||b.textContent,run:()=>['library','history','settings'].includes(id)?b.click():go(id)}));
    for(const [id,ico,title,desc]of available)targets.push({title:title+' · '+desc,run:()=>go(id)});
    for(const [id,[name]]of Object.entries(routes5))targets.push({title:name,run:()=>go(id)});
    for(const b of dash?.bots||[])targets.push({title:'Bot · '+b.name+' · '+b.style,run:()=>go('bots').then(()=>{if(q('#aureaBotSearch')){q('#aureaBotSearch').value=b.name;q('#aureaBotSearch').dispatchEvent(new Event('input'));}})});
    for(const [key,label]of Object.entries(dash?.themes||{}))targets.push({title:'Tema tático · '+label,run:()=>startPuzzle({mode:'free',theme:key})});
    targets.push({title:'Partidas históricas · Universe · clássicos',run:()=>go('universe')},{title:'Studio · escolher uma partida no histórico para exportar',run:()=>go('history')});
    for(const [label,category]of [['Sons e volumes','audio'],['Tema e aparência','appearance'],['Animações FLOW','movement'],['Motor e Syzygy','engine'],['Acessibilidade','access'],['Backup e dados','data']])targets.push({title:label,run:()=>{q('#settings').click();q(`[data-aurea-category="${category}"]`)?.click();}});
    query.value='';query.oninput=()=>{results.replaceChildren();const needle=fold(query.value);for(const t of targets.filter(t=>fold(t.title).includes(needle)).slice(0,60))results.append(button(t.title,safe(()=>{dialog.close();return t.run();}),'soft'));if(needle.length>=3)results.append(button('Pesquisar partidas por: '+query.value,safe(()=>{const text=query.value;if(q('#library').disabled)return message('Conclua a partida para pesquisar a biblioteca.');dialog.close();q('#library').click();q('#filters [name=player]').value=text;return search();}),'soft'));if(!results.childNodes.length)results.textContent='Nenhum resultado. Tente uma modalidade, bot, aula ou configuração.';};query.oninput();query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();const text=query.value;contentReady.then(()=>{if(ticket===lookupVersion&&dialog.open&&query.value===text)results.querySelector('button')?.click();});}};dialog.showModal();query.focus();
    if(!dash?.active)contentReady=Promise.all([request4('academy'),request4('notes')]).then(([lessons,notes])=>{if(ticket!==lookupVersion||!dialog.open)return;for(const l of lessons)targets.push({title:'Aula · '+l.title+' · '+l.topic,run:async()=>{await go('academy');if(scene==='academy'&&!dash.active)return lessonPage(l.id);}});for(const n of notes)targets.push({title:'Estudo · '+n.name,run:async()=>{await go('notebook');if(scene==='notebook')q(`[data-study-id="${n.id}"]`)?.click();}});query.oninput();}).catch(e=>{if(ticket===lookupVersion&&dialog.open)message('Conteúdos locais indisponíveis: '+e.message);});
  };q('#findTool').onclick=lookup;
  addEventListener('mind:open',()=>{
    updateNav('analysis');const workspace=q('#mindWorkspace');if(!workspace)return;
    const bar=document.createElement('div');bar.className='aureaReviewLevels';bar.innerHTML=[['quick','Revisão rápida'],['guided','Revisão guiada'],['advanced','Análise avançada']].map(([key,label])=>`<button type="button" data-review-level="${key}" aria-pressed="${key===(pref.aureaReviewLevel||'guided')}">${label}</button>`).join('');q('.mindToolbar')?.after(bar);workspace.dataset.aureaReview=pref.aureaReviewLevel||'guided';
    const advanced=document.createElement('details');advanced.id='aureaAdvancedReview';advanced.innerHTML='<summary>Investigar em profundidade</summary><div class="row"></div>';q('#mindMoves')?.before(advanced);for(const id of ['mindWhy','mindThreat','mindDebate','mindBranch']){const b=q('#'+id);if(b)advanced.lastElementChild.append(b);}advanced.open=workspace.dataset.aureaReview==='advanced';
    bar.onclick=safe(async e=>{const b=e.target.closest('[data-review-level]');if(!b)return;workspace.dataset.aureaReview=b.dataset.reviewLevel;advanced.open=b.dataset.reviewLevel==='advanced';for(const x of bar.querySelectorAll('button'))x.setAttribute('aria-pressed',String(x===b));await saveAurea({aureaReviewLevel:b.dataset.reviewLevel});});
  });
  const originalPuzzlePage=puzzlePage;puzzlePage=function(...args){originalPuzzlePage(...args);const candidates=Object.entries(dash.stats.categories).filter(([,v])=>v[1]>=5).sort((a,b)=>a[1][0]/a[1][1]-b[1][0]/b[1][1]),suggestion=document.createElement('section');suggestion.className='panel card';if(candidates.length){const [key,[yes,total]]=candidates[0];suggestion.innerHTML=`<h2>Uma sessão com propósito</h2><p>${yes} acertos em ${total} tentativas registradas de ${esc(dash.themes[key]||key)}. Amostra histórica; indica uma opção de treino, sem certificar domínio ou fraqueza consolidada.</p><button class="soft" data-theme="${esc(key)}">Treinar esse tema</button>`;}else suggestion.innerHTML='<h2>Seu aprendizado começa com observações.</h2><p>Recomendações por tema aparecem após pelo menos cinco tentativas nesse tema. Uma única dificuldade não define seu jogo.</p>';q('#portal').append(suggestion);};
  installNavigation();applyTheme();
  // Account for the real header/subnavigation height, including wrapping and focus mode.
  let chromeFrame=0;
  const fitChrome=()=>{if(chromeFrame)return;chromeFrame=requestAnimationFrame(()=>{chromeFrame=0;const value=Math.ceil((q('header')?.getBoundingClientRect().height||0)+(q('#aureaSubnav')?.getBoundingClientRect().height||0))+'px';if(document.body.style.getPropertyValue('--a-chrome')!==value)document.body.style.setProperty('--a-chrome',value);});};
  if(typeof ResizeObserver!=='undefined'){const chromeObserver=new ResizeObserver(fitChrome);chromeObserver.observe(q('header'));chromeObserver.observe(q('#aureaSubnav'));}else addEventListener('resize',fitChrome);
  fitChrome();
  return {themes,boards,family,groups,applyTheme,validAvatar,ring,ratingGraph,get metrics(){return currentMetrics;}};
})();
