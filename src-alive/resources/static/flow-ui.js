"use strict";
const FlowBots=(()=>{
  const states=new Map(),greetings={attack:'Vamos disputar a iniciativa.',guard:'Um passo de cada vez.',develop:'Vamos colocar as peças em jogo.',wild:'Vamos explorar uma nova partida.',end:'Cada peça conta.',center:'Vamos disputar o centro.',tactic:'Vamos observar as possibilidades.',care:'Vou jogar com atenção.',king:'Vamos começar.',counter:'Vou aguardar a minha vez.',balance:'Vamos ver o que a partida traz.',offer:'Vamos jogar.',max:'Pronto para jogar.'};
  function line(g){
    if(!pref.dialogue||pref.flowDialogue==='off'||g.bot==null||g.local)return '';
    const bot=dash.bots[g.bot];if(!bot)return '';
    let state=states.get(g.id);if(!state){state={at:-Infinity,ply:-10,key:'',text:'',observed:''};states.set(g.id,state);if(states.size>32)states.delete(states.keys().next().value);}
    const m=g.history.at(-1),n=g.history.length;let key='start',text=greetings[bot.kind]||'Vamos jogar.',important=false;
    if(!n&&pref.flowMemory!==false&&g.memory5?.total&&(!pref.flowMemorySince||g.memory5.since===pref.flowMemorySince)){
      const last={win:'você venceu',loss:'eu venci',draw:'empatamos'}[g.memory5.latest?.result];
      text='Já concluímos '+g.memory5.total+' confronto(s). '+(last?'No último, '+last+'. ': '')+text;
    }
    if(g.finished){key='end:'+g.result;text=g.result==='1/2-1/2'?'A partida terminou empatada.':g.result==='*'?'Sessão encerrada.':'Partida encerrada: '+g.result+'.';important=true;}
    else if(m){key=n+':'+m.uci;const san=m.san||'',pieces=parseFen(m.fen);
      if(san.includes('#')){text='Xeque-mate.';important=true;}
      else if(san.includes('=')){text='Houve uma promoção.';important=true;}
      else if(m.taken?.toLowerCase()==='q'){text=Object.values(pieces).some(p=>p.toLowerCase()==='q')?'Uma dama saiu do tabuleiro.':'As duas damas já saíram do tabuleiro.';important=true;}
      else if(m.check){text='Xeque.';important=true;}
      else if(san.startsWith('O-')){text=san.startsWith('O-O-O')?'Roque longo realizado.':'Roque curto realizado.';important=true;}
      else if(m.taken||san.includes('x'))text='Captura em '+m.uci.slice(2,4)+'.';
      else if(n<=8&&/^[a-h]/.test(san)&&['d4','e4','d5','e5'].includes(m.uci.slice(2,4)))text='Um peão chegou ao centro.';
      else if(n<=8&&/^[NB]/.test(san))text=(san[0]==='N'?'Cavalo':'Bispo')+' em '+m.uci.slice(2,4)+'.';
      else text='';
    }
    if(state.observed===key)return state.text;state.observed=key;
    const frequency=pref.flowDialogue||'balanced',minMs={minimal:12000,balanced:6000,frequent:1800}[frequency]||6000,minPlies={minimal:8,balanced:3,frequent:1}[frequency]||3;
    if(frequency==='minimal'&&n&&!important)return state.text;
    if(!text||text===state.lastText||(!important&&(performance.now()-state.at<minMs||n-state.ply<minPlies)))return state.text;
    state.key=key;state.lastText=text;state.at=performance.now();state.ply=n;state.text=bot.name+' · '+text;return state.text;
  }
  return {line,clear(){states.clear();}};
})();

const FlowUI=(()=>{
  let preview=null,saveQueue=Promise.resolve(),quick=null;
  const motionLabels={instant:'Instantâneo',competitive:'Competitivo · 110 ms',classic:'Clássico · 180 ms',natural:'Natural · 220 ms',smooth:'Suave · 285 ms',cinematic:'Cinemático · 420 ms',custom:'Personalizado'};
  const select=(key,label,values,value= pref[key],attribute='data-pref')=>'<label>'+label+'<select '+attribute+'="'+key+'">'+Object.entries(values).map(([v,t])=>'<option value="'+v+'" '+(String(value)===v?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
  const check=(key,label)=>'<label class="checkPref"><input type="checkbox" data-pref="'+key+'" '+(pref[key]?'checked':'')+'>'+label+'</label>';
  const range=(key,label)=>'<label>'+label+'<output>'+pref[key]+'</output><input type="range" min="0" max="100" data-pref="'+key+'" value="'+pref[key]+'"></label>';
  function queueSave(delta,status){
    if(status)status.textContent='Salvando…';
    saveQueue=saveQueue.catch(()=>{}).then(async()=>{await savePrefs(delta);if(Object.keys(delta).some(k=>['dialogue','flowDialogue','flowMemory'].includes(k)))FlowBots.clear();if(game)render();else renderBoard();TableStyles.afterSave(delta);if(status?.isConnected)status.textContent='Salvo neste computador';}).catch(e=>{if(status?.isConnected)status.textContent='Falha ao salvar';message(e.message);throw e;});
    return saveQueue;
  }
  function previewBoard(host,read){
    preview?.dispose();const box=document.createElement('section');box.className='flowPreviewBox';box.innerHTML='<h3>Prévia interativa</h3><p>Sequência guiada: e4, d5, exd5. Clique nas casas ou use os botões.</p><div class="flowPreview" id="flowPreview" role="group" aria-label="Prévia do movimento"></div><div class="flowPreviewActions"><button type="button" data-preview="step">Mover / capturar</button><button type="button" data-preview="reset">Reiniciar prévia</button><button type="button" data-preview="sound">Ouvir pacote</button></div><output class="flowPreviewAt" aria-live="polite"></output>';host.append(box);
    const element=box.querySelector('.flowPreview'),cells=new Map();let index=0,picked=null;
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){const sq=files[x]+(8-y),cell=document.createElement('button');cell.type='button';cell.className='square'+((x+y)%2?' dark':'');cell.dataset.square=sq;cell.setAttribute('aria-label',sq+' · prévia');cell.onclick=()=>{const u=frames[index+1]?.uci;if(!u)return;if(!picked){picked=sq;cell.classList.add('selected');}else{const from=picked;picked=null;for(const c of cells.values())c.classList.remove('selected');if(from+sq===u)step();else tone('illegal',{...read(),audioScope:'preview'});}};cells.set(sq,cell);element.append(cell);}
    const openingFrames=[{fen:startFen},{uci:'e2e4',san:'e4',fen:'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'},{uci:'d7d5',san:'d5',fen:'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'},{uci:'e4d5',san:'exd5',fen:'rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2'}];
    let frames=openingFrames;
    const surface=new ContextMotionEngine.Surface({element,cells,piece:p=>token5(p,read().pieces),getOptions:read,getDuration:()=>ContextMotionEngine.duration(read()),onFrame:f=>{box.querySelector('.flowPreviewAt').textContent=f.move?.san||'Posição inicial';for(const [sq,c]of cells){const p=parseFen(f.fen)[sq];c.setAttribute('aria-label',sq+(p?' · '+names[p.toLowerCase()]:'')+' · prévia');c.classList.toggle('last',f.uci?.slice(0,2)===sq||f.uci?.slice(2,4)===sq);}}});
    let serial=0;function step(){if(index>=frames.length-1)return reset();const m=frames[++index];surface.present([{fen:m.fen,uci:m.uci,move:m,context:'preview',key:'preview:'+(++serial),animate:true,sound:false}]);}
    const promotionStart='7k/P7/8/8/8/8/8/7K w - - 0 1';
    const promote=button('Demonstrar promoção',()=>{index=0;frames=[{fen:promotionStart}];surface.present([{fen:promotionStart,context:'preview',key:'preview:'+(++serial),animate:false}],{replace:true});choices.hidden=false;box.querySelector('.flowPreviewAt').textContent='Escolha a peça da promoção. Esta posição é independente da partida.';});promote.type='button';promote.dataset.preview='promotion';box.querySelector('.flowPreviewActions').append(promote);
    const choices=document.createElement('div');choices.className='flowPreviewActions';choices.dataset.previewChoices='';choices.hidden=true;
    choices.innerHTML=['q','r','b','n'].map(type=>'<button type="button" data-preview-piece="'+type+'" aria-label="Promover para '+names[type].toLowerCase()+' na prévia">'+names[type]+'</button>').join('')+'<button type="button" data-preview="cancel-promotion">Cancelar demonstração</button>';box.append(choices);
    choices.onclick=e=>{const type=e.target.dataset.previewPiece;if(type){const mark=['q','r'].includes(type)?'+':'';frames=[{fen:promotionStart},{uci:'a7a8'+type,san:'a8='+type.toUpperCase()+mark,fen:type.toUpperCase()+'6k/8/8/8/8/8/8/7K b - - 0 1'}];index=0;choices.hidden=true;step();}else if(e.target.dataset.preview==='cancel-promotion')reset();};
    function reset(){index=0;frames=openingFrames;choices.hidden=true;surface.present([{fen:startFen,context:'preview',key:'preview:'+(++serial),animate:false}],{replace:true});}
    const audioOptions=()=>({...read(),audioScope:'preview'});
    const land=e=>{if(e.detail.board==='flowPreview'&&e.detail.move){const m=e.detail.move;tone(m.san.includes('=')?'promo':m.san.includes('x')?'capture':'pawn',audioOptions());}};addEventListener('flow:land',land);
    box.querySelector('[data-preview=step]').onclick=step;box.querySelector('[data-preview=reset]').onclick=reset;box.querySelector('[data-preview=sound]').onclick=()=>{wake();tone('move',audioOptions());};
    function update(){const o=read();surface.syncStyle();if(element.dataset.pieces!==o.pieces)surface.refreshAppearance();theme5(o,element);element.dataset.pieces=o.pieces;element.style.setProperty('--choice',o.highlight);}
    reset();update();preview={update,dispose(){removeEventListener('flow:land',land);surface.dispose();box.remove();if(preview===this)preview=null;}};return preview;
  }
  const previousBuild=buildPrefs;
  buildPrefs=function(){
    previousBuild();const area=$('#preferences'),pane=document.createElement('div');pane.className='prefPane flowPreferences';pane.hidden=true;
    const tab=button('FLOW',()=>{});tab.dataset.tab='4';area.querySelector('.tabs').append(tab);
    const rhythm=pref.flow||{rhythm:'instant',min_ms:200,max_ms:1000,variation:.5};
    pane.innerHTML='<h3>Movimento e apresentação</h3>'+select('motionCharacter','Caráter visual',{precise:'Preciso',tactile:'Tátil',expressive:'Expressivo'})+select('flowMotion','Perfil de movimento',motionLabels)+check('flowReviewSound','Som ao navegar na revisão')+'<p>Partidas com relógio usam relógio contínuo e apresentação instantânea: não há espera estética nem desconto oculto do tempo.</p><h3>Bots</h3>'+select('rhythm','Ritmo sem relógio',{instant:'Instantâneo',competitive:'Competitivo',natural:'Natural',human:'Humanoide',custom:'Personalizado'},rhythm.rhythm,'data-flow')+'<label>Espera mínima (ms)<input type="number" data-flow="min_ms" min="0" max="10000" value="'+rhythm.min_ms+'"></label><label>Espera máxima (ms)<input type="number" data-flow="max_ms" min="0" max="10000" value="'+rhythm.max_ms+'"></label><label>Variação<input type="range" data-flow="variation" min="0" max="1" step=".05" value="'+rhythm.variation+'"></label><small>Espera estética adicional ao cálculo, somente sem relógio. Mudanças de ritmo valem para as próximas respostas.</small>'+select('flowDialogue','Frequência de comentários',{off:'Desativado',minimal:'Mínimo',balanced:'Normal',frequent:'Frequente'})+check('flowMemory','Reconhecer confrontos anteriores')+'<button type="button" id="flowForget">Esquecer reconhecimentos anteriores</button><small>Nas próximas partidas, contará os confrontos a partir de agora. Histórico, estatísticas e progressão são preservados.</small><h3>Canais de áudio</h3>'+range('capturesVolume','Capturas')+range('reviewVolume','Revisão')+range('interfaceVolume','Interface')+'<button type="button" id="flowResetAudio">Restaurar preferências originais de áudio</button><p>Atalhos: setas / Home / End navegam; setas dentro do tabuleiro percorrem casas; Espaço reproduz ou pausa; R gira; F mantém o atalho de foco existente; Escape cancela seleção. Os atalhos não agem durante digitação.</p>';
    area.insertBefore(pane,$('#savePrefs'));previewBoard(pane,()=>readOptions5());
    area.addEventListener('input',e=>{preview?.update();if(e.target.dataset.pref==='speed'){const profile=area.querySelector('[data-pref=flowMotion]');if(profile)profile.value='custom';}});
    const save=$('#savePrefs'),priorSave=save.onclick;
    save.onclick=async()=>{try{const flow={};for(const el of pane.querySelectorAll('[data-flow]'))flow[el.dataset.flow]=el.tagName==='SELECT'?el.value:+el.value;await savePrefs({flow});await priorSave();}catch(e){message(e.message);}};
    $('#flowForget').onclick=async()=>{await savePrefs({flowMemoryReset:true});FlowBots.clear();message('Reconhecimentos anteriores esquecidos para as próximas partidas.');};
    $('#flowResetAudio').onclick=async()=>{const values={};for(const key of ['pack','volume','movesVolume','capturesVolume','reviewVolume','interfaceVolume','alertVolume','clockVolume','resultVolume','puzzleVolume','ambientVolume','mute','disabled'])values[key]=defaults[key];await savePrefs(values);buildPrefs();area.querySelector('[data-tab="3"]').click();message('Preferências originais de áudio restauradas.');};
  };
  $('#settingsModal').addEventListener('close',()=>preview?.dispose());
  for(const id of ['promotionModal','confirmModal'])$('#'+id).addEventListener('close',()=>{
    if(busy||drag||mainMotion.busy||(id==='confirmModal'&&$('#confirmModal').returnValue==='yes'))return;
    for(const el of Object.values(mainMotion.tokens))mainMotion.returnDrag(el);
  });
  function quickSettings(){
    if(quick?.open)return;quick??=document.createElement('dialog');quick.id='flowQuick';quick.className='flowQuick';
    const field=(key,label,values)=>select(key,label,values,pref[key],'data-quick');
    quick.innerHTML='<form method="dialog" class="row"><h2>Configurações rápidas</h2><button aria-label="Fechar configurações rápidas" class="icon">×</button></form><div class="flowQuickGrid">'+field('flowMotion','Movimento',motionLabels)+field('squares','Tabuleiro',{green:'Jade original',walnut:'Nogueira',ice:'Ardósia',plum:'Ameixa',graphite:'Grafite',emerald:'Esmeralda',midnight:'Meia-noite',ivory:'Marfim',cup:'Torneio',custom:'Minhas cores'})+field('pieces','Peças',{lab:'Lab',flat:'Silhueta',ink:'Marfim e azul',entalhe:'Entalhe · marfim e grafite'})+field('pack','Pacote sonoro',{original:'Context Original',classic:'Clássico',wood:'Madeira',tournament:'Competitivo',digital:'Moderno',minimal:'Minimalista',silent:'Silencioso'})+field('flowDialogue','Comentários',{off:'Desativado',minimal:'Mínimo',balanced:'Normal',frequent:'Frequente'})+field('motionCharacter','Caráter visual',{precise:'Preciso',tactile:'Tátil',expressive:'Expressivo'})+field('tableAmbience','Ambiente',{none:'Sem ambiente',rain:'Chuva',soft:'Ruído suave'})+['volume','size','pieceScale'].map(k=>'<label>'+({volume:'Volume geral',size:'Tamanho do tabuleiro (%)',pieceScale:'Escala das peças (%)'}[k])+'<input type="range" min="'+(k==='volume'?0:65)+'" max="100" data-quick="'+k+'" value="'+pref[k]+'"></label>').join('')+['motion','mute','coords','legal','dialogue','shadows','edges'].map(k=>'<label class="checkPref"><input type="checkbox" data-quick="'+k+'" '+(pref[k]?'checked':'')+'>'+({motion:'Animações',mute:'Silenciar tudo',coords:'Coordenadas',legal:'Destinos legais',dialogue:'Comentários dos bots',shadows:'Sombra das peças',edges:'Contorno reforçado'}[k])+'</label>').join('')+'</div><div class="flowPreviewActions"><button id="flowQuickFlip">Girar tabuleiro</button><button id="flowQuickFocus">Modo de foco</button></div><p>Alterações são salvas imediatamente. Com relógio, lances são apresentados instantaneamente.</p><output id="flowQuickSaved" role="status"></output>';
    document.body.append(quick);quick.oninput=e=>{const el=e.target,key=el.dataset.quick;if(!key)return;const value=el.type==='checkbox'?el.checked:el.type==='range'?+el.value:el.value;if(!TableStyles.quickInput(key,value))queueSave(TableStyles.delta(key,value),$('#flowQuickSaved')).catch(()=>{});preview?.update();};
    $('#flowQuickFlip').onclick=()=>{if($('#mindWorkspace'))$('#mindFlip')?.click();else{flipped=!flipped;renderBoard();}};$('#flowQuickFocus').onclick=()=>{if($('#mindWorkspace'))$('#mindFocus')?.click();else focusMode(!document.body.classList.contains('focus4'));};
    TableStyles.mount(quick);previewBoard(quick,()=>TableStyles.previewOptions());quick.onclose=()=>{preview?.dispose();TableStyles.dispose();};quick.showModal();
  }
  function ensureQuick(){const target=$('#bottomPlayer');if(target&&!target.querySelector('#flowQuickButton')){const b=button('⚙',quickSettings,'icon');b.id='flowQuickButton';b.title='Configurações rápidas';b.setAttribute('aria-label','Configurações rápidas');target.append(b);}}
  const players=renderPlayers;renderPlayers=function(){players();ensureQuick();};
  addEventListener('mind:open',()=>{const target=$('.mindToolbar');if(target&&!$('#flowMindQuick')){const b=button('⚙',quickSettings);b.id='flowMindQuick';b.setAttribute('aria-label','Configurações rápidas');target.append(b);}});
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.target.isContentEditable||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||$('dialog[open]'))return;
    if(e.key.toLowerCase()==='r'){if($('#mindWorkspace'))$('#mindFlip')?.click();else if($('#portal').hidden){flipped=!flipped;renderBoard();}else return;e.preventDefault();}
    if(e.code==='Space'){if(e.target.closest('button,a,[role=button]'))return;if($('#mindWorkspace'))$('#mindCinema')?.click();else if(game?.aux==='study')autoReplay();else return;e.preventDefault();}
  });
  ensureQuick();return {quickSettings,previewBoard,save:queueSave,updatePreview(){preview?.update();},get pendingSave(){return saveQueue;}};
})();
