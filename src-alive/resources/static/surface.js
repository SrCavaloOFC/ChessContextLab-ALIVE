"use strict";
// O estado vem da FEN. Nós por casa e SVGs por peça sobrevivem a cada posição.
const surface = new Map(),
  shapes = new Map();
let turnBoard,
  cachedPosition = "",
  cachedLabels = "",
  prevTokens = {},
  prevSet = {};
function token5(p, family = activePieceFamily) {
  const key=family+':'+p;
  if (!shapes.has(key)) {
    const template = document.createElement("template");
    template.innerHTML = piece(p,family);
    shapes.set(key, template.content.firstElementChild);
  }
  return shapes.get(key).cloneNode(true);
}
function grid5() {
  if (surface.size && turnBoard === flipped) return;
  for (let i = 0; i < 64; i++) {
    const x = i % 8,
      y = i >> 3,
      sq = files[flipped ? 7 - x : x] + (flipped ? y + 1 : 8 - y);
    let el = surface.get(sq);
    if (!el) {
      el = document.createElement("button");
      el.type = "button";
      el.className = "square" + ((x + y) % 2 ? " dark" : "");
      el.dataset.square = sq;
      el.tabIndex = -1;
      el.setAttribute("aria-label", sq);
      surface.set(sq, el);
    }
    el.querySelectorAll(".coord").forEach((n) => n.remove());
    if (!x) el.insertAdjacentHTML("beforeend", `<span class="coord rank">${sq[1]}</span>`);
    if (y === 7) el.insertAdjacentHTML("beforeend", `<span class="coord file">${sq[0]}</span>`);
    board.append(el);
  }
  turnBoard = flipped;
}
let flowFrameSerial=0;
const mainMotion=new ContextMotionEngine.Surface({element:board,cells:surface,piece:token5,getDuration:()=>live()&&game?.clock?0:ContextMotionEngine.duration(),onFrame:decorateBoard5,onIdle:()=>{if(mainMotion.current)decorateBoard5(mainMotion.current,mainMotion.set,mainMotion.tokens);}});
function decorateBoard5(frame,set,tokens){
  const old=prevSet;prevSet=set;prevTokens=tokens;cachedPosition=frame.fen.split(' ')[0];
  const can=!!canPlay(),from=frame.move?.uci?.slice(0,2),to=frame.move?.uci?.slice(2,4),king=frame.move?.check||(!frame.at&&game?.check);
  for(const [sq,cell] of surface){
    const p=set[sq];if(p)cell.dataset.piece=p;else delete cell.dataset.piece;
    cell.setAttribute('aria-label',p?sq+' · '+names[p.toLowerCase()]+' · '+(isWhite(p)?'brancas':'negras'):sq);
    cell.classList.toggle('target5',!!(allows5()&&task.picks?.includes(sq)));
    cell.classList.toggle('mine',!!(p&&can&&isWhite(p)===(game?.side==='white')));
    cell.classList.toggle('last',sq===from||sq===to);cell.classList.toggle('check',king===sq);cell.classList.toggle('mate5',king===sq&&!!frame.move?.san?.includes('#'));
    cell.tabIndex=(can||allows5())&&sq===cursorSquare?0:-1;
  }
  paintMarks();highlight();
}
function renderBoard(animate=null){
  mask5();const at=preview?ply-1:ply,fen=position(at),last=moves()[at-1]||game?.last;
  const focus=board.contains(document.activeElement)?document.activeElement.dataset.square:null,rotated=turnBoard!==flipped;
  grid5();
  const context=game?.aux==='puzzle'?'puzzle:'+attempt?.token:game?.aux==='study'?'study:'+navigation+':'+study?.initial:game?.aux==='task'?'task:'+task?.id+':'+task?.token:game?.id||'start';
  const history=game?.aux==='puzzle'?(attempt?.frames||[]):game?.aux==='study'?(study?.records||[]):moves();
  const frameAt=game?.aux==='puzzle'?(attempt?.done.length||0):game?.aux==='study'?(study?.index||0):at;
  const requested=mainMotion.requested,same=requested?.context===context;
  const liveArrival=same&&requested.live===true&&frameAt>requested.at;
  const make=(m,n,uci,play=true)=>({fen:m?.fen||fen,move:m||last,uci,context,at:n,key:context+':'+(++flowFrameSerial),animate:play,live:!!game&&!game.finished&&!game.aux,sound:!!uci&&(liveArrival||!game?.finished||pref.flowReviewSound===true)});
  if(rotated||!same){mainMotion.present([make({fen,...last},frameAt,null,false)],{replace:true});}
  else if(requested.fen!==fen||requested.at!==frameAt){
    if(animate&&frameAt>requested.at&&history.length>=frameAt&&(requested.at===0||history[requested.at-1]?.fen===requested.fen)){
      mainMotion.present(history.slice(requested.at,frameAt).map((m,i)=>make(m,requested.at+i+1,m.uci)));
    }else{
      const f=make({fen,...last},frameAt,animate,!!animate);f.reverse=frameAt<requested.at;if(f.reverse&&animate){f.move=history[requested.at-1];f.sound=pref.flowReviewSound===true;}else if(!animate&&frameAt>0&&(game?.finished||game?.aux==='study')){f.sound=!!last&&pref.flowReviewSound===true;}mainMotion.present([f],{replace:true});
    }
  }else {decorateBoard5(mainMotion.current||requested,mainMotion.set,mainMotion.tokens);if(game?.finished)requested.live=false;}
  if(focus&&rotated)surface.get(focus)?.focus({preventScroll:true});
  const key=[game?.id,game?.revision,game?.pending,game?.finished,game?.aux,game?.side,at,side,flipped,fen,pref.avatar,pref.name,pref.adv,pref.taken,pref.expressions,game?.flow_phase].join('|');
  if(key!==cachedLabels||game?.aux){renderPlayers();cachedLabels=key;}
}
