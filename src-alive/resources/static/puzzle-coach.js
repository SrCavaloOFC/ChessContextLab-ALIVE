"use strict";
// The coach presents the rejected line on a separate FLOW surface. Puzzle FEN,
// token, accepted prefix and scoring stay owned by the existing training APIs.
const PuzzleCoach = (() => {
  const q = s => document.querySelector(s);
  let catalogue = [], loading, view = null, stage = null, latestMove;
  const moving = new Set(), waiters = [];
  const safe = fn => (...args) => Promise.resolve().then(() => fn(...args)).catch(e => message(e.message));
  const owner = () => navigation + ':' + game?.aux + ':' + (game?.aux === 'puzzle' ? attempt?.token : task?.token);
  async function ready(force = false) {
    if (force) loading = null;
    if (!loading) loading = MindReview.ready().then(() => { catalogue = MindReview.state.catalogue; return catalogue; }).catch(e => { loading = null; throw e; });
    return loading;
  }
  function coach() {
    return catalogue.find(c => c.id === pref.mind?.coach) || catalogue.find(c => c.id === pref.mind?.puzzleCoach) || catalogue.find(c => c.id === 'helena') || catalogue[0];
  }
  const valid = v => !!v && v === view && v.note.isConnected && v.owner === owner() && !q('main').hidden;
  const portrait = c => c ? MindReview.portrait(c.id, 'explaining') : '';
  function settle() { if (!stage && !moving.size) for (const resolve of waiters.splice(0)) resolve(); }
  function cancelDelay(s) { clearTimeout(s.timer); s.resolveDelay?.(); s.resolveDelay = null; }
  function pause() {
    if (!stage) return;
    stage.run++; stage.playing = false; cancelDelay(stage); controls(stage);
  }
  function stop(reason = 'return') {
    const s = stage; if (!s) { settle(); return; }
    stage = null; s.run++; cancelDelay(s); s.motion.dispose(); s.resize.disconnect(); s.host.remove();
    if (s.aria === null) board.removeAttribute('aria-hidden'); else board.setAttribute('aria-hidden', s.aria);
    s.v.card.querySelector('[data-coach-demo-controls]')?.remove();
    s.v.card.querySelector('[data-coach-show]')?.removeAttribute('disabled');
    highlight(); settle();
    window.dispatchEvent(new CustomEvent('puzzle-coach:stop', {detail:{reason,key:s.v.key}}));
  }
  async function choose(id) {
    if (!catalogue.some(c => c.id === id)) throw Error('Treinador não encontrado.');
    await savePrefs({mind:{...pref.mind,coach:id,puzzleCoach:id,puzzleCoachChosen:true}});
    await ready(true); header(); welcome();
  }
  async function chooser() {
    await ready(true); stop('choose-coach');
    q('#puzzleCoachChooser')?.remove();
    const dialog = document.createElement('dialog'); dialog.id = 'puzzleCoachChooser';
    dialog.innerHTML = '<h2>Seu treinador padrão</h2><p>Ele vai mostrar a resposta adversária e acompanhar suas novas tentativas.</p><label>Treinador<select id="puzzleCoachSelect">'+catalogue.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+' · '+esc(c.specialty)+'</option>').join('')+'</select></label><div data-coach-preview></div><div class="pair"><button class="soft" data-coach-close>Manter atual</button><button class="primary" data-coach-confirm>Usar este treinador</button></div>';
    document.body.append(dialog); const select = dialog.querySelector('select'); select.value = coach()?.id || 'helena';
    const preview = () => { const c = catalogue.find(c=>c.id===select.value); dialog.querySelector('[data-coach-preview]').innerHTML = portrait(c)+'<h3>'+esc(c.name)+'</h3><p>'+esc(c.intro)+'</p><small>Treinador fictício do Context Coach. A análise continua baseada no tabuleiro e no motor.</small>'; };
    select.onchange = preview; preview(); dialog.querySelector('[data-coach-close]').onclick = () => dialog.close();
    dialog.querySelector('[data-coach-confirm]').onclick = safe(async () => { await choose(select.value); dialog.close(); });
    dialog.addEventListener('close',()=>dialog.remove(),{once:true}); dialog.showModal();
  }
  function welcome() {
    q('#puzzleCoachWelcome')?.remove();
    if (scene !== 'home' || q('#portal').hidden || pref.mind?.puzzleCoachChosen || !catalogue.length) return;
    const c = coach(), box = document.createElement('section'); box.id = 'puzzleCoachWelcome'; box.className = 'puzzleCoachWelcome';
    box.innerHTML = portrait(c)+'<div><div class="kicker">SEU TREINADOR PADRÃO</div><h2>'+esc(c.name)+'</h2><p>Você já tem um treinador para acompanhar os problemas. Ele mostrará no tabuleiro o que sua jogada permite ao adversário.</p><div class="pair"><button class="primary" data-coach-keep>Continuar com '+esc(c.name)+'</button><button class="soft" data-coach-choose>Escolher outro treinador</button></div></div>';
    q('#portal').prepend(box); box.querySelector('[data-coach-keep]').onclick = safe(()=>choose(c.id)); box.querySelector('[data-coach-choose]').onclick = safe(chooser);
  }
  function header() {
    if (!view?.note.isConnected) return;
    const c = coach(), h = view.card.querySelector('[data-coach-heading]');
    h.innerHTML = portrait(c)+'<div><div class="kicker">SEU TREINADOR</div><b>'+esc(c?.name||'Helena')+'</b><small>'+esc(c?.specialty||'Context Coach')+'</small></div><button class="text" data-coach-change>Trocar</button>';
    h.querySelector('button').onclick = safe(chooser);
    view.card.querySelector('[data-coach-intro]').textContent = c?.intro || 'Vamos observar juntos a resposta do adversário.';
  }
  function mount({note,feedback=null,key,deadline=null}) {
    if (!note) return;
    stop('feedback-changed');
    let card = note.closest('.puzzleCoachCard');
    if (!card) {
      card = document.createElement('section'); card.className = 'puzzleCoachCard'; card.setAttribute('aria-label','Orientação do treinador');
      card.innerHTML = '<div data-coach-heading></div><p data-coach-intro></p><div class="puzzleCoachSpeech"></div><div data-coach-actions></div>';
      note.before(card); card.querySelector('.puzzleCoachSpeech').append(note);
    }
    view = {note,feedback,key,deadline,card,owner:owner()}; header();
    const actions = card.querySelector('[data-coach-actions]'); actions.replaceChildren();
    if (feedback?.steps?.length) {
      const label = feedback.verdict==='uncertain'?'Mostrar análise provisória':'Mostrar a resposta no tabuleiro';
      const show = button(label,safe(()=>start(false)),'soft'); show.dataset.coachShow = ''; actions.append(show);
      const option = document.createElement('label'); option.className = 'puzzleCoachAuto'; option.innerHTML = '<input type="checkbox" data-coach-auto '+(pref.puzzleCoachAuto!==false?'checked':'')+'> Mostrar automaticamente em problemas sem relógio';
      option.querySelector('input').onchange = safe(e=>savePrefs({puzzleCoachAuto:e.target.checked})); actions.append(option);
      const notice = document.createElement('small'); notice.textContent = deadline ? 'O relógio continua. A demonstração é opcional neste treino cronometrado.' : feedback.source==='legal_board'?'Exemplo de resposta legal para entender a posição.':'Variante calculada: uma resposta possível, sujeita às demais defesas e trocas.'; actions.append(notice);
    }
    const target = view; ready().then(()=>{if(valid(target))header();}).catch(e=>message(e.message));
  }
  function align(s) {
    if (s !== stage) return;
    const r = board.getBoundingClientRect(), p = q('#arena').getBoundingClientRect();
    Object.assign(s.host.style,{left:r.left-p.left+'px',top:r.top-p.top+'px',width:r.width+'px',height:r.height+'px'});
  }
  function paint(s) {
    if (s !== stage) return;
    s.element.querySelector('.marks')?.remove();
    for (const cell of s.cells.values()) cell.classList.remove('coachFrom','coachTarget');
    const next = s.v.feedback.steps[s.at], previous = s.v.feedback.steps[s.at-1];
    const step = previous?.actor==='opponent'&&previous.capture ? previous : next || previous;
    if (step) {
      const color = step.actor==='opponent'?'#f47f74':'#f4ce75';
      s.element.insertAdjacentHTML('beforeend','<svg class="marks arrow" viewBox="0 0 8 8" data-coach-arrow="'+esc(step.uci)+'">'+arrowSVG(step.uci,color)+'</svg>');
      s.cells.get(step.from)?.classList.add('coachFrom'); s.cells.get(step.captureSquare||step.to)?.classList.add('coachTarget');
    }
    const output = s.v.card.querySelector('[data-coach-step]');
    if (output) output.textContent = (previous ? 'O que aconteceu: '+previous.description+' ' : '') + (next ? (next.actor==='opponent'?'Agora observe a resposta: ':'Acompanhe a continuação: ')+next.description : s.v.feedback.plainWhy);
    controls(s);
  }
  function controls(s) {
    const root = s.v.card.querySelector('[data-coach-demo-controls]'); if (!root) return;
    root.querySelector('output').textContent = s.at+' / '+s.v.feedback.steps.length;
    root.querySelector('[data-coach-prev]').disabled = s.at===0;
    root.querySelector('[data-coach-next]').disabled = s.at===s.v.feedback.steps.length;
    root.querySelector('[data-coach-play]').textContent = s.playing?'Pausar':'Reproduzir';
  }
  async function frame(s,at) {
    if (s !== stage || !valid(s.v)) return;
    const steps = s.v.feedback.steps, prior = s.at;
    at = Math.max(0,Math.min(steps.length,at)); s.at = at;
    const forward = at===prior+1, reverse = at===prior-1, move = forward?steps[at-1]:reverse?steps[prior-1]:null;
    const uci = move ? reverse?reverseMove(move.uci):move.uci : null;
    await s.motion.present([{fen:at?steps[at-1].fen:s.v.feedback.fen,uci,move,reverse,at,context:'coach:'+s.v.key,key:'coach:'+s.v.key+':'+(++s.serial),animate:!!move,sound:false}],{replace:true});
    if (s === stage) paint(s);
  }
  function delay(s,ms) { return new Promise(resolve=>{s.resolveDelay=resolve;s.timer=setTimeout(()=>{s.resolveDelay=null;resolve();},ms);}); }
  async function play(s) {
    pause(); if (s !== stage) return;
    const run = ++s.run; s.playing = true; controls(s);
    if (s.at===s.v.feedback.steps.length) await frame(s,0);
    while (s===stage && s.run===run && s.at<s.v.feedback.steps.length && valid(s.v)) {
      await delay(s,700); if (s!==stage||s.run!==run) return;
      await frame(s,s.at+1);
    }
    if (s!==stage||s.run!==run) return;
    s.playing = false; controls(s);
    if (s.automatic) { await delay(s,1600); if(s===stage&&s.run===run)stop('auto-complete'); }
  }
  async function start(automatic) {
    await ready(); const v = view;
    if (busy||!valid(v)||!v.feedback?.steps?.length) return;
    stop('replay');
    const host = document.createElement('div'); host.className = 'puzzleCoachStage'; host.innerHTML = '<div class="puzzleCoachBadge"><span>Demonstração do treinador · hipótese</span><button data-coach-exit>Voltar à tentativa</button></div><div id="puzzleCoachBoard" role="group" aria-label="Demonstração da sua jogada e da resposta adversária"></div>';
    q('#arena').append(host); const element=host.querySelector('#puzzleCoachBoard'),cells=new Map();
    for(let i=0;i<64;i++){const x=i%8,y=i>>3,sq=files[flipped?7-x:x]+(flipped?y+1:8-y),cell=document.createElement('div');cell.className='square'+((x+y)%2?' dark':'');cell.dataset.square=sq;cell.setAttribute('aria-label',sq);cell.innerHTML='<span class="coord">'+sq+'</span>';element.append(cell);cells.set(sq,cell);}
    const s={v,host,element,cells,at:0,serial:0,run:0,playing:false,automatic,flip:flipped,aria:board.getAttribute('aria-hidden')}; stage=s;board.setAttribute('aria-hidden','true');
    host.querySelector('[data-coach-exit]').onclick=()=>stop('retry');
    s.motion=new ContextMotionEngine.Surface({element,cells,piece:token5,getDuration:()=>ContextMotionEngine.duration(),onFrame:()=>paint(s)});
    s.resize=new ResizeObserver(()=>align(s));s.resize.observe(board);align(s);
    const controlsRoot=document.createElement('div');controlsRoot.dataset.coachDemoControls='';controlsRoot.innerHTML='<p data-coach-step role="status"></p><div class="puzzleCoachControls"><button class="soft" data-coach-prev aria-label="Etapa anterior">Anterior</button><button class="soft" data-coach-play>Pausar</button><button class="soft" data-coach-next aria-label="Próxima etapa">Próxima etapa</button><output aria-label="Etapa da demonstração"></output></div><button class="primary wide" data-coach-return>Voltar à minha tentativa</button>';
    v.card.append(controlsRoot);v.card.querySelector('[data-coach-show]').disabled=true;
    controlsRoot.querySelector('[data-coach-return]').onclick=()=>stop('retry');
    for(const [selector,delta] of [['[data-coach-prev]',-1],['[data-coach-next]',1]])controlsRoot.querySelector(selector).onclick=safe(async()=>{pause();await s.motion.wait();await frame(s,s.at+delta);});
    controlsRoot.querySelector('[data-coach-play]').onclick=safe(()=>s.playing?pause():play(s));
    highlight();await frame(s,0);await play(s);
  }
  function beginMove() { const action={owner:owner()};moving.add(action);latestMove=action;return action; }
  async function afterMove(action) {
    try { if(action===latestMove&&action.owner===owner()&&!busy&&valid(view)&&view.feedback?.verdict==='inferior'&&pref.puzzleCoachAuto!==false&&!view.deadline)await start(true); }
    catch(e){stop('error');message(e.message);}
    finally { moving.delete(action);settle(); }
  }
  const oldBoard=renderBoard;renderBoard=function(...args){if(stage&&(!valid(stage.v)||stage.flip!==flipped))stop('board-changed');return oldBoard(...args);};
  const oldAux=auxView;auxView=function(...args){stop('position-changed');view=null;return oldAux(...args);};
  const oldGo=go;go=async function(...args){stop('navigation');view=null;return oldGo(...args);};
  const oldDashboard=dashboard;dashboard=function(...args){const r=oldDashboard(...args);ready().then(welcome).catch(e=>message(e.message));return r;};
  const oldPrefs=savePrefs;savePrefs=async function(...args){await oldPrefs(...args);stage?.motion.refreshAppearance();header();welcome();};
  window.addEventListener('pagehide',()=>stop('pagehide'));
  return {mount,ready,chooser,beginMove,afterMove,stop,wait:()=>!stage&&!moving.size?Promise.resolve():new Promise(resolve=>waiters.push(resolve)),get active(){return !!stage;},get demonstration(){return stage?{index:stage.at,steps:stage.v.feedback.steps,key:stage.v.key,playing:stage.playing,fen:stage.at?stage.v.feedback.steps[stage.at-1].fen:stage.v.feedback.fen}:null;},get selected(){return coach()?.id||'helena';}};
})();
