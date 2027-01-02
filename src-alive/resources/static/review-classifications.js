"use strict";
// Presentation only. Every grade, distinction, icon and criterion comes from MIND.
const ReviewClassifications=(()=>{
  const q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)];
  const viewer=crypto.randomUUID(),visited=new Set(),results=new Map();
  let epoch=0,pending='',focusTimer,focusToken='',paintKey='',paintRevision='',painting='',animation=null,lastCategory='',resize,mayPresent=false;
  const state=()=>MindReview.state,context=()=>MindReview.classificationContext();
  const call=d=>api('mind',d),safe=f=>async(...args)=>{try{return await f(...args)}catch(e){message(e.message)}};
  const enabled=(c,k)=>c.prefs.labels!==false&&c.prefs[k]!==false;
  const sideVisible=(c,e)=>c.prefs.classificationsSide!=='selected'||e?.mover===(c.prefs.classificationPlayer||'white');
  const superReason=e=>({qualified_refinement_required:'Aguarde uma comparação refinada com evidência suficiente.',search_quality_not_supported:'A avaliação disponível não atende aos requisitos adicionais.',draw_claim_or_rule_horizon:'A possibilidade de empate impede esta conclusão.',shorter_pattern_not_super:'A sequência corresponde a um padrão mais curto.',not_verified_against_every_defence:'A compensação não foi confirmada contra todas as defesas no horizonte deste critério.',precise_delayed_compensation_not_proven:'A compensação adiada e a continuação precisa não foram comprovadas.',immediate_compensation_not_super:'A compensação é imediata, sem o requisito adicional desta distinção.',additional_distinction_not_proven:'Faltou comprovar a evidência adicional que diferencia esta categoria.',other_mate_within_same_horizon:'Outra alternativa também produz mate neste horizonte.',budget_exhausted:'O limite de cálculo foi atingido antes de completar a prova.',cancelled:'A investigação foi interrompida.'}[e.super_analysis?.reason]||'Os critérios adicionais não foram comprovados.');
  const image=v=>'<img class="reviewGradeIcon" src="/static/'+esc(v.icon)+'" srcset="/static/'+esc(v.icon.replace('-128.','-64.'))+' 64w, /static/'+esc(v.icon)+' 128w, /static/'+esc(v.icon.replace('-128.','-256.'))+' 256w" sizes="32px" width="32" height="32" alt="'+esc(v.symbol+' · '+v.label)+'">';
  function clearMark(){animation?.cancel();animation=null;qa('#mindBoard .reviewGradeBadge,#mindBoard .reviewGradeTint').forEach(n=>n.remove());qa('#mindBoard .reviewGraded').forEach(n=>{n.classList.remove('reviewGraded');n.style.removeProperty('--review-grade-color');const ids=(n.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!=='reviewSelectedGrade');if(ids.length)n.setAttribute('aria-describedby',ids.join(' '));else n.removeAttribute('aria-describedby');});paintKey='';paintRevision='';}
  function invalidate(event){mayPresent=event?.type==='mind:navigate';epoch++;pending='';clearTimeout(focusTimer);focusToken='';clearMark();call({cmd:'cancelMove',viewer,generation:epoch}).catch(()=>{});}
  function preferences(){
    if(q('#reviewClassificationSettings'))return;const box=document.createElement('fieldset');box.id='reviewClassificationSettings';
    box.innerHTML='<legend>Classificações da revisão</legend>'+[
      ['boardClassifications','Ícones no tabuleiro'],['listClassifications','Ícones na lista de lances'],['classificationHighlight','Colorir a casa do lance'],['classificationAnimation','Animar o símbolo na chegada'],['replayClassifications','Repetir a animação ao revisitar um lance']
    ].map(([key,label])=>'<label><input type="checkbox" data-review-pref="'+key+'" '+((key==='replayClassifications'?state().prefs[key]===true:state().prefs[key]!==false)?'checked':'')+'> '+label+'</label>').join('')+
    '<label>Classificar lances de<select id="reviewClassificationSides"><option value="both">Ambos os jogadores</option><option value="selected">Jogador selecionado</option></select></label><label>Jogador selecionado<select id="reviewClassificationPlayer"><option value="white">Brancas</option><option value="black">Negras</option></select></label><details><summary>Legenda e critérios</summary><p>Convenção visual própria do Chess Context Lab. ! azul = melhor lance; !! turquesa = brilhante; !!! rosa = Super brilhante. Não substitui as anotações SAN ou os comentários de um PGN.</p><div id="reviewClassificationLegend"></div><p>Super brilhante exige provas adicionais dentro do horizonte documentado. Não mede intenção, genialidade humana nem tempo de reflexão.</p></details>';
    q('#mindLevel')?.closest('details')?.append(box);
    q('#reviewClassificationLegend').innerHTML=context().catalogue.map(v=>'<span class="reviewLegendItem">'+image(v)+esc(v.label)+'</span>').join('');
    qa('[data-review-pref]').forEach(input=>input.onchange=()=>{mayPresent=false;state().prefs[input.dataset.reviewPref]=input.checked;MindReview.persist();clearMark();dispatchEvent(new Event('mind:draw'));});
    for(const[id,key,def]of[['reviewClassificationSides','classificationsSide','both'],['reviewClassificationPlayer','classificationPlayer','white']]){q('#'+id).value=state().prefs[key]||def;q('#'+id).onchange=e=>{mayPresent=false;state().prefs[key]=e.target.value;MindReview.persist();clearMark();dispatchEvent(new Event('mind:draw'));};}
    const variant=document.createElement('button');variant.id='mindReviewVariant';variant.textContent='Experimentar outro lance';variant.onclick=safe(()=>MindReview.startVariant());q('.mindActions')?.append(variant);
    const original=document.createElement('button');original.id='mindExportOriginal';original.textContent='Exportar PGN original';original.onclick=safe(async()=>{const d=await call({cmd:'export',id:state().g.id,coach:state().coach});download(d.original,'partida-original.pgn');});q('#mindExport')?.after(original);
  }
  async function focus(c){
    if(!['original','variant'].includes(c.kind)||!c.at||c.analysisPaused||!q('#mindWorkspace'))return;
    const key=c.key+':'+(c.prefs.profile||'balanced')+':'+JSON.stringify(c.prefs.customSettings||{})+':'+c.analysisRequest;
    const matchingCoach=c.coach==='auto'?c.entry?.explanation?.automatic:c.entry?.explanation?.coach===c.coach;
    if(c.entry?.stage==='refined'&&c.entry.visual&&matchingCoach&&!c.reanalysisPending)return;
    const requestKey=key+':'+c.coach+':'+c.detail;if(pending===requestKey)return;pending=requestKey;const ticket=++epoch;clearTimeout(focusTimer);
    const cached=results.get(key);
    const data=cached||await call({cmd:'classifyMove',viewer,generation:ticket,id:c.game,ply:c.ply,...(c.kind==='variant'?{anchor:c.anchor,moves:c.moves}:{}),profile:c.prefs.profile||'balanced',settings:c.prefs.customSettings,force:c.analysisRequest>0});
    if(ticket!==epoch||context().key!==c.key)return;focusToken=data.token;
    const poll=async()=>{
      try{
        const current=context();const d=await call({cmd:'moveTask',viewer,token:data.token,coach:current.coach,level:current.detail});
        if(ticket!==epoch||current.key!==context().key||context().key!==c.key)return;
        if(d.error)throw Error(d.error);
        if(d.fingerprint!==data.fingerprint)return;
        if(current.coach!==context().coach||current.detail!==context().detail){focusTimer=setTimeout(poll,0);return;}
        if(d.result?.entry){if(d.result.complete)results.set(key,data);MindReview.setClassification(d.result.entry,c.key);}
        if(d.status!=='done')focusTimer=setTimeout(poll,180);else focusToken='';
      }catch(e){if(ticket===epoch){focusToken='';if(cached&&e.message.includes('Análise de lance ausente')){results.delete(key);pending='';void focus(context());return;}const box=q('#reviewClassificationPending');if(box)box.textContent='Análise deste lance: '+e.message;}}
    };await poll();
  }
  function card(c,visible){
    let box=q('#reviewClassificationCard');if(!box){box=document.createElement('section');box.id='reviewClassificationCard';box.setAttribute('aria-live','polite');q('#mindSpeech')?.before(box);}
    if(!visible){box.replaceChildren();delete box.dataset.signature;box.hidden=true;return;}box.hidden=false;
    const e=c.entry,v=e?.visual;
    if(!v){box.innerHTML='<p id="reviewClassificationPending">'+(c.analysisPaused?'Análise pausada. Use Reanalisar para continuar.':'Analisando este lance… Você pode continuar navegando.')+'</p>';return;}
    const signature=c.key+':'+v.revision+':'+c.reanalysisPending+':'+c.analysisPaused;if(box.dataset.signature===signature)return;box.dataset.signature=signature;
    const proof=v.distinction?.proof,lines=proof?.lines||(v.primary_key==='brilliant'&&proof?.kind==='complete_legal_tree'?(proof.branches||[]).map(b=>({moves:[e.uci,b.reply,b.mate],caption:'Oferta, resposta e mate verificados'})):[]),annotations=c.kind==='original'?(state().g.source_annotations||[]).filter(a=>a.ply===c.ply):[];
    const offers=(proof?.acceptances||[]).map(a=>'<p>Aceitação '+esc(a.san)+': perda material de '+Number(a.material_loss_cp)+' centipeões nesta comparação. Continuação precisa: '+esc(a.precise_continuation_san)+'. A compensação chega ao mate na sequência verificada.</p>').join('');
    box.innerHTML='<div class="reviewGradeHeading" data-classification="'+esc(v.primary_key)+'">'+image(v)+'<div><strong>'+esc(v.symbol+' · '+v.label)+'</strong><small>'+esc(c.kind==='variant'?'Variante de análise':'Partida original')+' · '+(c.analysisPaused?'Análise pausada · resultado salvo':c.reanalysisPending?'Reanalisando · resultado salvo':v.preliminary?'Preliminar':'Revisão refinada')+'</small></div></div><p>'+esc(v.explanation)+'</p>'+
      (e.previous_visual&&e.previous_visual.primary_key!==v.primary_key?'<p class="reviewReclassification">Reclassificado: '+esc(e.previous_visual.label)+' → '+esc(v.label)+'.</p>':'')+
      '<details><summary>Por que recebeu esta classificação?</summary><p>Critério: '+esc(v.distinction?.criterion||v.criterion)+' · confiança '+esc({preliminary:'preliminar',moderate:'moderada'}[v.confidence]||'não informada')+'.</p><p>Profundidade efetiva: antes '+Number(e.before.depth||0)+', depois '+Number(e.after.depth||0)+'. Orçamento pedido: '+Number(v.analysis_budget?.requested?.search_ms||0)+' ms por posição.</p>'+
      (proof?'<p>'+esc(proof.scope||proof.note||'Prova limitada à posição e às continuações legais registradas; não mede dificuldade humana.')+'</p>'+offers+(proof.refusals?.length?'<p>As recusas '+esc(proof.refusals.join(', '))+' também constam das linhas verificadas abaixo.</p>':'')+(proof.additional_evidence?'<p>Evidência adicional: '+esc(proof.additional_evidence==='second_material_offer'?'segunda oferta material na continuação precisa':'compensação adiada, continuação precisa e múltiplas defesas integralmente verificadas')+'.</p>':''):'')+
      (e.super_analysis?.status==='not_confirmed'?'<p>Super brilhante não confirmado. '+esc(superReason(e))+' Use Reanalisar com um perfil mais profundo para investigar; a distinção não é garantida.</p>':'')+
      (v.opening?.position_recognized&&!v.opening.theoretical_move_confirmed?'<p>Posição de abertura reconhecida; a transição jogada não foi confirmada como lance teórico.</p>':'')+
      lines.map((line,i)=>'<p>'+esc(line.caption||(line.san||[]).join(' '))+' <button data-review-proof="'+i+'">Ver continuação verificada</button></p>').join('')+
      '<small>As buscas e provas têm limites. Refinamento do mesmo motor não equivale a confirmação independente.</small></details>'+
      (annotations.length?'<details><summary>Anotações do PGN original · não são avaliações do motor</summary>'+annotations.map(a=>'<p>'+esc(a.kind==='nag'?({1:'!',2:'?',3:'!!',4:'??',5:'!?',6:'?!'}[a.value]||'$'+a.value):a.text)+'</p>').join('')+'</details>':'');
    box.querySelectorAll('[data-review-proof]').forEach(b=>b.onclick=safe(()=>showProof(c,lines[+b.dataset.reviewProof])));
  }
  async function showProof(c,line){
    // Use the same legal line endpoint; demonstration positions never inherit grades.
    const before=c.kind==='variant'?c.anchor:c.ply-1;
    const prefix=c.kind==='variant'?c.moves.slice(0,-1):[];
    const moves=line.moves||line.uci||[];
    if(!Array.isArray(moves)||!moves.length){message('Consulte a sequência legal nas evidências exportadas.');return;}
    await MindReview.openVerifiedLine(before,[...prefix,...moves],prefix.length);
  }
  function list(c,visible,restricted){
    for(const b of qa('#mindMoves [data-mply]')){
      b.querySelector('.reviewGradeIcon')?.remove();b.removeAttribute('title');b.removeAttribute('data-classification');
      const label=b.querySelector('.mindLabel');if(label)label.textContent='';
      const e=state().r?.entries.find(x=>x.ply===+b.dataset.mply),v=e?.visual;
      if(!visible||!v||!sideVisible(c,e)||restricted&&+b.dataset.mply!==c.ply)continue;
      b.dataset.classification=v.primary_key;b.title=v.symbol+' · '+v.label+(v.preliminary?' · Preliminar':'');
      if(label)label.textContent=v.label;if(enabled(c,'listClassifications'))b.insertAdjacentHTML('afterbegin',image(v));
    }
    const variants=q('#mindVariantMoves');if(variants){variants.textContent=c.kind==='variant'?(c.moves||[]).join(' · '):'';}
  }
  function summary(c,visible){
    let box=q('#reviewClassificationSummary');if(!box){box=document.createElement('section');box.id='reviewClassificationSummary';q('#mindReport')?.after(box);}
    if(!visible||c.kind!=='original'){box.replaceChildren();box.hidden=true;return;}box.hidden=false;
    const entries=state().r?.entries||[],counts=new Map(c.catalogue.map(v=>[v.key,entries.filter(e=>e.visual?.primary_key===v.key&&sideVisible(c,e)).map(e=>e.ply)]));
    box.innerHTML='<h3>Classificações · '+(state().r?.complete?'revisão refinada':'resumo preliminar')+'</h3><div class="reviewCounts">'+c.catalogue.map(v=>'<button data-review-category="'+esc(v.key)+'" '+(!counts.get(v.key).length?'disabled':'')+'>'+image(v)+'<span>'+esc(v.label)+'</span><b>'+counts.get(v.key).length+'</b></button>').join('')+'</div><small>Cada lance conta uma vez na categoria principal. A avaliação objetiva, a precisão e o rating permanecem independentes destes ícones.</small>';
    box.querySelectorAll('[data-review-category]').forEach(b=>b.onclick=()=>{const plies=counts.get(b.dataset.reviewCategory),next=plies.find(p=>p>state().index)||plies[0];lastCategory=b.dataset.reviewCategory;MindReview.jumpTo(next);});
  }
  async function mark(c,visible){
    const v=c.entry?.visual;if(!visible||!v||!enabled(c,'boardClassifications')||!sideVisible(c,c.entry)){clearMark();return;}
    if(paintKey===c.key&&paintRevision===v.revision&&q('#mindBoard .reviewGradeBadge'))return;
    const paint=c.key+':'+v.revision;if(painting===paint)return;painting=paint;
    const ticket=epoch,key=c.key,revision=v.revision;
    await MindReview.waitForMotion();if(painting===paint)painting='';if(ticket!==epoch||context().key!==key||context().entry?.visual?.revision!==revision||context().hidden||!context().active||!enabled(context(),'boardClassifications')||!sideVisible(context(),context().entry))return;
    const to=c.entry?.destination||c.uci?.slice(2,4),square=q('#mindBoard [data-sq="'+to+'"]');if(!square)return;
    const already=visited.has(key),same=paintKey===key;clearMark();paintKey=key;paintRevision=revision;
    square.style.setProperty('--review-grade-color',v.color);square.classList.add('reviewGraded');
    if(enabled(c,'classificationHighlight')){const tint=document.createElement('span');tint.className='reviewGradeTint';tint.setAttribute('aria-hidden','true');square.append(tint);}
    const badge=document.createElement('span');badge.id='reviewSelectedGrade';badge.className='reviewGradeBadge';badge.innerHTML=image(v);badge.title=v.symbol+' · '+v.label;badge.setAttribute('role','img');badge.setAttribute('aria-label',badge.title);badge.dataset.classification=v.primary_key;square.append(badge);square.setAttribute('aria-describedby',[(square.getAttribute('aria-describedby')||''),badge.id].filter(Boolean).join(' '));
    const animate=mayPresent&&['best','brilliant','super_brilliant'].includes(v.primary_key)&&enabled(c,'classificationAnimation')&&!same&&(!already||c.prefs.replayClassifications===true)&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!['off','reduced','min'].includes(pref.motionStyle)&&ContextMotionEngine.duration()>0;
    if(animate&&badge.animate){animation=badge.animate([{transform:'translate(-65%,70%) scale(2)',opacity:0},{transform:'translate(-25%,30%) scale(1.45)',opacity:1,offset:.35},{transform:'translate(0,0) scale(1)',opacity:1}],{duration:420,easing:'cubic-bezier(.2,.7,.25,1)'});}
    mayPresent=false;visited.add(key);if(visited.size>10000)visited.delete(visited.values().next().value);dispatchEvent(new CustomEvent('review:classification-land',{detail:{key,revision,animated:animate,square:to,at:performance.now()}}));
  }
  function render(){
    if(!q('#mindWorkspace'))return;const c=context();if(!c.active){clearMark();return;}const review=['original','variant'].includes(c.kind)&&!!c.at;
    const visible=review&&!c.hidden&&c.prefs.labels!==false,restricted=c.prefs.filter==='socratic'||!!c.entry?.explanation?.question_first;
    card(c,visible&&(!c.entry||sideVisible(c,c.entry)));list(c,visible&&c.kind==='original',restricted);summary(c,visible&&!restricted);
    for(const id of ['mindIntent','mindNote','mindStar','mindSaveNote','mindStudioNarrated','mindContextWindow','mindBranch','mindCinema','mindSocratic','mindPersonalBlind','mindStudySave','mindAsk']){
      const n=q('#'+id);if(!n)continue;if(c.kind==='variant'){if(!n.hasAttribute('data-review-context-lock')){n.dataset.reviewContextLock=String(n.disabled);n.dataset.reviewOriginalTitle=n.getAttribute('title')||'';}n.disabled=true;n.title='Esta ferramenta usa a partida original. Volte à partida para utilizá-la.';}
      else if(n.hasAttribute('data-review-context-lock')){if(id!=='mindContextWindow')n.disabled=n.dataset.reviewContextLock==='true';if(n.dataset.reviewOriginalTitle)n.title=n.dataset.reviewOriginalTitle;else n.removeAttribute('title');delete n.dataset.reviewContextLock;delete n.dataset.reviewOriginalTitle;}
    }
    if(q('#mindStatus'))q('#mindStatus').hidden=c.kind==='variant';
    if(c.kind!=='original')for(const id of ['mindGraph','mindMeter','mindReport']){const n=q('#'+id);if(n)n.hidden=true;}
    else if(restricted)for(const id of ['mindGraph','mindReport']){const n=q('#'+id);if(n)n.hidden=true;}
    if(!c.entry||['attempt','demo'].includes(c.kind)||c.hidden){qa('#mindBoard .mindAttacked,#mindBoard .mindUndefended').forEach(n=>n.classList.remove('mindAttacked','mindUndefended'));qa('#mindArrows path[stroke]').forEach(n=>n.remove());}
    const detail=q('#mindDetail .mindLabel');if(detail)detail.textContent=visible&&sideVisible(c,c.entry)?(c.entry?.visual?.label||''):'';
    if(visible&&c.entry&&!sideVisible(c,c.entry)&&c.entry.explanation?.sections)q('#mindSpeech').innerHTML=c.entry.explanation.sections.filter(s=>s.kind!=='move_classification').map(s=>'<section class="mindTeachingSection" data-review-section="'+esc(s.kind||'context')+'"><h4>'+esc(s.title)+'</h4><p>'+esc(s.text)+'</p></section>').join('');
    if(c.hidden){qa('#mindMoves .mindLabel').forEach(n=>n.textContent='');q('#mindContextBadges')?.remove();}
    void mark(c,visible);void focus(c).catch(e=>{const n=q('#reviewClassificationPending');if(n)n.textContent=e.message;});
  }
  addEventListener('mind:open',()=>{mayPresent=true;preferences();render();});
  addEventListener('mind:draw',render);addEventListener('mind:data',render);
  addEventListener('mind:navigate',invalidate);addEventListener('mind:analysis',invalidate);addEventListener('mind:stop',()=>{invalidate();results.clear();});
  addEventListener('flow:cancel',e=>{if(e.detail.board==='mindBoard')animation?.cancel();});
  addEventListener('resize',()=>{mayPresent=false;animation?.cancel();clearTimeout(resize);resize=setTimeout(()=>{clearMark();render();},100);});
  return {render,icon:image,get context(){return context();}};
})();
