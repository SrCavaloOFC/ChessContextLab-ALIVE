"use strict";
// Analysis surfaces consume the same Rust evidence as MIND. No client classifier.
const AnalysisCoach=(()=>{
  const q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)];
  const viewer=crypto.randomUUID(),cache=new Map(),visited=new Set(),icons=new Map();
  let epoch=0,selection='',running='',timer,coaches=[],catalogue=[],loading,studio=null,drawSerial=0,voice=null,positionKey='',presentKey='';
  const call=d=>api('mind',d),prefs=()=>pref.mind||{},coach=()=>prefs().coach||'helena';
  const icon=v=>ReviewClassifications.icon(v);
  function context(){
    if(studio?.modal.open&&studio.game.finished){const g=studio.game,at=+q('#step5').value;return {kind:'studio',g,at,initial:g.initial,all:g.history.map(x=>x.uci),records:g.history,chess960:g.chess960,fen:at?g.history[at-1].fen:g.initial,host:studio.host};}
    if(!game||!q('#portal').hidden||q('main').hidden)return null;
    if(game.aux==='study'&&!editing&&study)return {kind:'study',at:study.index,initial:study.initial,all:study.all,records:study.records,chess960:study.chess960,fen:study.fen,host:q('.studio')};
    if(game.finished&&!game.aux&&!preview)return {kind:'postgame',g:game,at:ply,initial:game.initial,all:game.history.map(x=>x.uci),records:game.history,chess960:game.chess960,fen:ply?game.history[ply-1].fen:game.initial,host:q('#review')};
    return null;
  }
  let memo={signature:'',keys:[]};
  function key(c,at=c.at){if(!c._keys){const signature=JSON.stringify([c.initial,!!c.chess960,c.all,prefs().profile||'balanced',prefs().customSettings||{}]);if(memo.signature!==signature)memo={signature,keys:Array.from({length:c.all.length+1},(_,i)=>JSON.stringify([c.initial,!!c.chess960,c.all.slice(0,i),prefs().profile||'balanced',prefs().customSettings||{}]))};c._keys=memo.keys;}return c._keys[at];}
  const current=()=>{const c=context();return c?{...c,key:key(c)}:null;};
  function clearMark(){drawSerial++;qa('#chessboard .analysisGradeBadge,#chessboard .analysisGradeTint').forEach(n=>n.remove());qa('#chessboard .analysisGraded').forEach(n=>{n.classList.remove('analysisGraded');n.style.removeProperty('--review-grade-color');const ids=(n.getAttribute('aria-describedby')||'').split(/\s+/).filter(x=>x&&x!=='analysisSelectedGrade');if(ids.length)n.setAttribute('aria-describedby',ids.join(' '));else n.removeAttribute('aria-describedby');});}
  function stop(){epoch++;selection='';running='';clearTimeout(timer);clearMark();voice?.cancel?.();if(voice)window.speechSynthesis?.cancel();voice=null;call({cmd:'cancelMove',viewer,generation:epoch}).catch(()=>{});q('#analysisCoachCard')?.remove();}
  async function ready(){if(coaches.length)return;if(!loading)loading=call({cmd:'catalogue'}).then(d=>{coaches=d.coaches;catalogue=d.classifications;}).finally(()=>loading=null);await loading;}
  function sameCoach(e){return coach()==='auto'?e?.explanation?.automatic:e?.explanation?.coach===coach();}
  function visible(e){return prefs().labels!==false&&(prefs().classificationsSide!=='selected'||e?.mover===(prefs().classificationPlayer||'white'));}
  function section(c){
    let box=q('#analysisCoachCard');if(box&&box.parentElement!==c.host){box.remove();box=null;}
    if(!box){box=document.createElement('section');box.id='analysisCoachCard';box.className='mindCard analysisCoachCard';box.setAttribute('aria-label','Treinador e classificação da análise');
      box.innerHTML='<div class="analysisCoachControls"><label>Seu treinador<select id="analysisCoachSelect"></select></label><label>Perfil de cálculo<select id="analysisCoachProfile"><option value="eco">Econômico</option><option value="balanced">Equilibrado</option><option value="high">Alto desempenho</option><option value="deep">Profundo</option></select></label></div><div id="analysisCoachEvidence" aria-live="polite"></div><div class="mindToolbar"><button id="analysisCoachSpeak" type="button">Ouvir explicação</button><button id="analysisCoachFull" type="button">Revisão completa com treinador</button></div><details><summary>Qualidades dos lances</summary><div id="analysisCoachLegend"></div><small>O motor apresenta evidências dentro do orçamento de cálculo. Super brilhante exige a prova adicional documentada, não apenas uma avaliação alta.</small></details>';
      c.host.prepend(box);q('#analysisCoachSelect').innerHTML='<option value="auto">Automático</option>'+coaches.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');if(prefs().profile==='custom')q('#analysisCoachProfile').add(new Option('Personalizado','custom'));
      const summary=document.createElement('details');summary.id='analysisCoachSummary';box.querySelector('.mindToolbar').after(summary);
      q('#analysisCoachLegend').innerHTML=catalogue.map(v=>'<span class="reviewLegendItem">'+icon(v)+esc(v.symbol+' · '+v.label)+'</span>').join('');
      for(const [id,field]of[['analysisCoachSelect','coach'],['analysisCoachProfile','profile']])q('#'+id).onchange=async e=>{await savePrefs({mind:{...prefs(),[field]:e.target.value}});selection='';sync();};
      q('#analysisCoachFull').onclick=()=>fullReview().catch(e=>message(e.message));q('#analysisCoachSpeak').onclick=speak;
    }
    q('#analysisCoachSelect').value=coaches.some(x=>x.id===coach())||coach()==='auto'?coach():'helena';q('#analysisCoachProfile').value=prefs().profile||'balanced';return box;
  }
  function draw(){
    const c=current();if(!c?.host)return;section(c);const item=cache.get(c.key),e=item?.entry?.fen_after===c.fen?item.entry:null,v=e?.visual,box=q('#analysisCoachEvidence');
    const signature=c.key+':'+JSON.stringify([v?.revision,e?.explanation,visible(e)]);
    if(box.dataset.signature!==signature){box.dataset.signature=signature;
    if(!c.at)box.innerHTML='<p>Posição inicial. Jogue ou selecione um lance para receber sua classificação e a explicação do treinador.</p>';
    else if(!v)box.innerHTML='<p>Analisando '+esc(c.records[c.at-1]?.san||'o lance')+'… Você pode continuar navegando.</p>';
    else{const title=visible(e)?'<div class="reviewGradeHeading" data-classification="'+esc(v.primary_key)+'">'+icon(v)+'<div><strong>'+esc(v.symbol+' · '+v.label)+'</strong><small>'+esc(e.san)+' · '+(v.preliminary?'Preliminar':'Análise refinada')+'</small></div></div><p>'+esc(v.explanation)+'</p>':'';
      const sections=(e.explanation.sections||[]).filter(s=>s.kind!=='move_classification'),html=s=>'<section><h4>'+esc(s.title)+'</h4><p>'+esc(s.text)+'</p></section>';
      const explanation=sameCoach(e)?'<p>'+esc(e.explanation.intro)+'</p>'+(sections.length?sections.slice(0,2).map(html).join('')+(sections.length>2?'<details><summary>Mais orientações do treinador</summary>'+sections.slice(2).map(html).join('')+'</details>':''):'<p>'+esc(e.explanation.text)+'</p>'):'<p>Preparando a explicação do treinador selecionado…</p>';
      box.innerHTML=title+explanation+(visible(e)?'<details><summary>Por que recebeu esta qualidade?</summary><p>'+esc(v.explanation)+'</p><p>Critério '+esc(v.distinction?.criterion||v.criterion)+' · profundidades '+Number(e.before.depth||0)+' / '+Number(e.after.depth||0)+'.</p>'+(e.after.lines?.[0]?.san?.length?'<p>Resposta calculada do adversário: '+esc(e.after.lines[0].san.join(' '))+'. Use a revisão completa para explorar as continuações.</p>':'')+'</details>':'');
    }}
    q('#analysisCoachSpeak').disabled=!e||!sameCoach(e);q('#analysisCoachFull').disabled=!c.all.length;
    const entries=c.all.map((_,i)=>({at:i+1,entry:cache.get(key(c,i+1))?.entry})),summary=q('#analysisCoachSummary');summary.hidden=prefs().labels===false;const categories=catalogue.map(v=>({v,plies:entries.filter(x=>x.entry?.visual?.primary_key===v.key&&visible(x.entry)).map(x=>x.at)}));
    const countsSignature=JSON.stringify(categories.map(x=>x.plies));if(summary.dataset.signature!==countsSignature){const open=summary.open;summary.dataset.signature=countsSignature;summary.innerHTML='<summary>Qualidades da linha · '+entries.filter(x=>x.entry).length+'/'+c.all.length+' lances analisados</summary><div class="reviewCounts">'+categories.map(({v,plies})=>'<button type="button" data-analysis-category="'+esc(v.key)+'" '+(!plies.length?'disabled':'')+'>'+icon(v)+'<span>'+esc(v.label)+'</span><b>'+plies.length+'</b></button>').join('')+'</div>';summary.open=open;for(const b of summary.querySelectorAll('[data-analysis-category]'))b.onclick=()=>{const plies=categories.find(x=>x.v.key===b.dataset.analysisCategory).plies,at=plies.find(x=>x>c.at)||plies[0];if(c.kind==='study')studyJump(at);else if(c.kind==='studio')studio.moveTo(at);else jump(at);};}
    const list=c.kind==='study'?qa('.studyMoves [data-jump]'):c.kind==='postgame'?qa('#moveList [data-ply]'):[];
    for(const b of list){const at=+(b.dataset.jump||b.dataset.ply),x=cache.get(key(c,at))?.entry;b.querySelector('.analysisListGrade')?.remove();if(c.kind==='postgame')for(const n of b.querySelectorAll('span'))n.hidden=true;
      b.title=x&&visible(x)?x.visual.symbol+' · '+x.visual.label:'Classificação em análise';if(x&&visible(x)){const span=document.createElement('span');span.className='analysisListGrade';span.innerHTML=icon(x.visual);b.append(span);}}
    if(c.kind==='postgame'){const legacy=q('#detail .row strong');if(legacy)legacy.textContent=v&&visible(e)?v.symbol+' · '+v.label:'Classificação em análise';const oldSummary=q('.legacyClassificationSummary');if(oldSummary)oldSummary.hidden=true;}
    if(c.kind==='studio'){studio.entry=e;studio.draw();return;}
    void mark(c,e);
  }
  async function mark(c,e){
    if(!e||!visible(e)||prefs().boardClassifications===false){clearMark();return;}
    const old=q('#chessboard .analysisGradeBadge');if(old?.dataset.signature===c.key+':'+e.visual.revision)return;
    const ticket=++drawSerial;await mainMotion.wait();const now=current();if(ticket!==drawSerial||!now||now.key!==c.key||now.fen!==e.fen_after)return;
    clearMark();const square=surface.get(e.destination||e.uci.slice(2,4));if(!square)return;square.classList.add('analysisGraded');square.style.setProperty('--review-grade-color',e.visual.color);
    if(prefs().classificationHighlight!==false){const tint=document.createElement('span');tint.className='analysisGradeTint';square.append(tint);}
    const badge=document.createElement('span');badge.id='analysisSelectedGrade';badge.className='analysisGradeBadge';badge.dataset.signature=c.key+':'+e.visual.revision;badge.innerHTML=icon(e.visual);badge.setAttribute('role','img');badge.setAttribute('aria-label',e.visual.symbol+' · '+e.visual.label);square.setAttribute('aria-describedby',badge.id);square.append(badge);
    const animate=presentKey===c.key&&['best','brilliant','super_brilliant'].includes(e.visual.primary_key)&&(!visited.has(c.key)||prefs().replayClassifications===true)&&prefs().classificationAnimation!==false&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!['off','reduced','min'].includes(pref.motionStyle)&&ContextMotionEngine.duration()>0;
    presentKey='';
    if(animate)badge.animate?.([{transform:'translate(-65%,70%) scale(2)',opacity:0},{transform:'none',opacity:1}],{duration:420,easing:'ease-out'});visited.add(c.key);if(visited.size>10000)visited.delete(visited.values().next().value);
  }
  async function work(c,ticket){
    if(ticket!==epoch)return;if(!c||!current()){stop();return;}
    try{
      const chosen=cache.get(c.key);let at=c.at;
      if(!at||chosen?.complete&&sameCoach(chosen.entry))at=c.all.findIndex((_,i)=>!cache.get(key(c,i+1))?.complete)+1;
      if(!at){running='';return;}
      const entryKey=key(c,at),saved=cache.get(entryKey),data=saved?.complete&&at===c.at?saved.task:await call({cmd:'classifyStudy',viewer,generation:ticket,fen:c.initial,moves:c.all,ply:at,chess960:!!c.chess960,profile:prefs().profile||'balanced',settings:prefs().customSettings,background:at!==c.at});
      if(ticket!==epoch)return;
      const poll=async()=>{try{if(ticket!==epoch)return;if(!current()){stop();return;}const d=await call({cmd:'moveTask',viewer,token:data.token,coach:coach(),level:prefs().detail||'intermediate'});if(ticket!==epoch)return;if(d.error)throw Error(d.error);if(d.fingerprint!==data.fingerprint)throw Error('Resposta de análise incompatível.');
        if(d.result?.entry){const e=d.result.entry,old=cache.get(entryKey);if(e.ply!==at||e.uci!==c.records[at-1]?.uci||e.fen_after!==c.records[at-1]?.fen)throw Error('A evidência não corresponde ao lance solicitado.');if(old?.entry.stage!=='refined'||e.stage==='refined')cache.set(entryKey,{entry:e,task:data,complete:!!d.result.complete});if(cache.size>3000)cache.delete(cache.keys().next().value);draw();}
        timer=setTimeout(()=>d.status==='done'?work(current(),ticket):poll(),d.status==='done'?80:180);
      }catch(e){if(ticket===epoch&&saved?.complete&&e.message.includes('Análise de lance ausente')){cache.set(entryKey,{...saved,complete:false,task:null});void work(current(),ticket);return;}failure(e,ticket);}};await poll();
    }catch(e){failure(e,ticket);}
  }
  function failure(e,ticket){if(ticket!==epoch)return;running='';const n=q('#analysisCoachEvidence');if(n){n.querySelector('[data-analysis-error]')?.remove();const p=document.createElement('p');p.dataset.analysisError='';p.setAttribute('role','alert');p.textContent='Análise pausada: '+e.message+' ';const b=document.createElement('button');b.type='button';b.textContent='Tentar novamente';b.onclick=()=>{p.remove();selection='';sync();};p.append(b);n.append(p);}}
  async function sync(){
    const c=current();if(!c?.host){if(selection)stop();return;}
    const selected=c.kind+':'+c.key+':'+coach()+':'+JSON.stringify(c.all);if(selected===selection){if(coaches.length)draw();return;}
    const position=JSON.stringify([c.kind,c.initial,c.all.slice(0,c.at)]);if(position!==positionKey){positionKey=position;presentKey=c.key;}
    const cancelled=++epoch;call({cmd:'cancelMove',viewer,generation:cancelled}).catch(()=>{});const ticket=++epoch;selection=selected;running=selected;clearTimeout(timer);clearMark();
    try{await ready();if(ticket!==epoch)return;draw();await work(c,ticket);}catch(e){failure(e,ticket);}
  }
  async function fullReview(){const c=current();if(!c)return;let g=c.g;
    if(!g){const pgn=study.originalPgn&&JSON.stringify(study.all)===JSON.stringify(study.originalAll)?study.originalPgn:(await api('study',{fen:c.initial,moves:c.all,chess960:!!c.chess960,export:true})).pgn;const imported=await call({cmd:'import',pgn});g=await api('state?id='+imported.id);}
    const at=c.at;studio?.modal.close();stop();await MindReview.open(g,at||1);
  }
  function speak(){if(!window.speechSynthesis){message('Voz indisponível. A explicação escrita permanece disponível.');return;}const n=q('#analysisCoachEvidence');if(!n)return;window.speechSynthesis.cancel();voice=new SpeechSynthesisUtterance(n.innerText);voice.lang='pt-BR';voice.rate=prefs().rate||1;voice.volume=prefs().volume??.8;window.speechSynthesis.speak(voice);}
  function drawStudio({ctx,ox,oy,cell,flipped,at}){const e=studio?.entry;if(!e||e.ply!==at||!visible(e)||prefs().boardClassifications===false)return;const v=e.visual;
    let img=icons.get(v.icon);if(!img){img=new Image();icons.set(v.icon,img);img.onload=()=>studio?.draw();img.src='/static/'+v.icon;return;}if(!img.complete||!img.naturalWidth)return;
    const to=e.destination||e.uci.slice(2,4),col=files.indexOf(to[0]),rank=+to[1],x=ox+(flipped?7-col:col)*cell,y=oy+(flipped?rank-1:8-rank)*cell;
    ctx.save();if(prefs().classificationHighlight!==false){ctx.globalAlpha=.25;ctx.fillStyle=v.color;ctx.fillRect(x,y,cell,cell);ctx.globalAlpha=1;}ctx.drawImage(img,x+cell*.64,y+cell*.03,cell*.33,cell*.33);ctx.restore();
  }
  for(const name of ['paintStudy','render','renderBoard']){const old=name==='paintStudy'?paintStudy:name==='render'?render:renderBoard;const wrapped=function(...args){const result=old(...args);queueMicrotask(()=>sync());return result;};if(name==='paintStudy')paintStudy=wrapped;else if(name==='render')render=wrapped;else renderBoard=wrapped;}
  const oldGo=go;go=async function(...args){stop();return oldGo(...args);};
  addEventListener('studio:ready',event=>{const s=event.detail;if(!s.game.finished)return;studio={...s,host:s.modal.querySelector('.studio5 > div'),entry:null};s.modal.addEventListener('close',()=>{studio=null;stop();queueMicrotask(sync);},{once:true});sync();});
  addEventListener('studio:position',()=>{if(studio?.modal.open)sync();});
  return {sync,stop,drawStudio,get entry(){const c=current();return c?cache.get(c.key)?.entry:null;},get catalogue(){return catalogue;}};
})();
