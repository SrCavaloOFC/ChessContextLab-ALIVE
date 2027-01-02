"use strict";
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const startFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const names = { p: "Peão", n: "Cavalo", b: "Bispo", r: "Torre", q: "Dama", k: "Rei" };
const files = "abcdefgh";
let game = null,
  health = null,
  side = "white",
  pool = { game_id: "random", filters: {} };
let flipped = false,
  ply = 0,
  selected = null,
  preview = false,
  busy = false,
  drag = null;
let poll, toastTimeout;
const board = $("#chessboard");
const moves = () => game?.history || [];
const live = () => game && !game.finished && !game.aux;
const canPlay = () =>
  game &&
  !busy &&
  !(typeof PuzzleCoach !== "undefined" && PuzzleCoach.active) &&
  !(typeof mainMotion !== "undefined" && mainMotion.busy && !game.pending) &&
  !game.finished &&
  game.mode !== "blindgame" &&
  (game.legal.length || (game.pending && pref.premove)) &&
  ply === moves().length;
const isWhite = (p) => p === p.toUpperCase();
const userPly = (i) =>
  game.local || i % 2 === ((game.initial.split(" ")[1] === "b") === (game.side === "black") ? 1 : 0);
const myEntry = () => game?.review?.entries.find((e) => e.ply === ply);
function position(i) {
  if (!game && plan.mode === "ending" && $("#endingID")) return dash.endings[+$("#endingID").value][2];
  return moves()[i - 1]?.fen || game?.initial || startFen;
}
const amount = (n, one, many) => String(n) + " " + (n === 1 ? one : many);
const countText = (n) => `${n.toLocaleString("pt-BR")} ${n === 1 ? "partida" : "partidas"}`;

function message(text) {
  const toast = $("#toast");
  ($("dialog[open]") || document.body).append(toast);
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => (toast.hidden = true), 3800);
}
function button(text, run, cls = "") {
  const b = document.createElement("button");
  b.type = "button";
  b.className = cls;
  b.textContent = text;
  b.onclick = run;
  return b;
}
async function api(path, body) {
  const request =
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: {
            "X-Chess-Lab": "1",
            "Content-Type": body instanceof File ? "application/octet-stream" : "application/json",
          },
          body: body instanceof File ? body : JSON.stringify(body),
        };
  let res, data;
  try { res = await fetch("/api/" + path, request); }
  catch { throw Error("Falha de comunicação com o servidor. Tente novamente."); }
  try { data = await res.json(); }
  catch { throw Error("O servidor retornou uma resposta inválida. Tente novamente."); }
  if (!res.ok) throw Error(data?.error || "O servidor não respondeu.");
  return data;
}
function confirmAction(title, text, yes, run) {
  const d = $("#confirmModal");
  $("#question").textContent = title;
  $("#explain").textContent = text;
  $("#yes").textContent = yes;
  d.returnValue = "";
  d.onclose = () => {
    if (d.returnValue === "yes") run();
  };
  d.showModal();
}
function parseFen(fen) {
  const result = {};
  fen
    .split(" ")[0]
    .split("/")
    .forEach((row, r) => {
      let c = 0;
      for (const p of row) {
        if (/[1-8]/.test(p)) c += Number(p);
        else result[files[c++] + (8 - r)] = p;
      }
    });
  return result;
}
function xy(square) {
  const x = files.indexOf(square[0]),
    y = 8 - Number(square[1]);
  return flipped ? [7 - x, 7 - y] : [x, y];
}
function cells(from) {
  return game.legal.filter((m) => m.startsWith(from));
}
function highlight() {
  const targets = selected && pref.legal ? cells(selected).map((m) => m.slice(2, 4)) : [];
  for (const s of board.children) {
    if (!s.dataset.square) continue;
    const sq = s.dataset.square,
      valid = targets.includes(sq);
    s.classList.toggle("selected", sq === selected);
    s.classList.toggle("target", valid && !s.dataset.piece);
    s.classList.toggle("capture", valid && !!s.dataset.piece);
  }
}
function renderPlayers() {
  if(game?.aux){if(game.aux==='task')return taskPlayers();auxPlayers();return;}
  for(const [id,white] of [['topPlayer',flipped],['bottomPlayer',!flipped]]){
    const container=$('#'+id),me=(game?.side||side)==='random'?null:white===((game?.side||side)==='white');
    if(!container.querySelector('.identity .side'))container.innerHTML='<div class="identity"><span class="avatar"></span><b></b><span class="side"><i class="chip"></i><span></span></span></div><div class="turnTag"><span class="dot"></span><span class="turnText"></span></div>';
    const identity=container.querySelector('.identity');identity.querySelector('.avatar').classList.toggle('you',!!me);
    const name=game?.bot!=null&&!me?dash.bots[game.bot].name:!me&&['engine','ending','branch','odds','custom'].includes(game?.mode)?'Stockfish':me===null?(white?'Brancas':'Negras'):me?'Você':'Adversário';
    identity.querySelector('b').textContent=name;identity.querySelector('.chip').classList.toggle('white',white);identity.querySelector('.side>span').textContent=me===null?'':white?'Brancas':'Negras';
    const turn=live()&&ply===moves().length&&white===(position(ply).split(' ')[1]==='w'),tag=container.querySelector('.turnTag');tag.hidden=!turn;
    tag.querySelector('.turnText').textContent=game?.local?'Vez de jogar':me?'Sua vez':game?.error?'Em pausa':game?.flow_phase==='waiting'?'Preparando jogada':game?.flow_phase==='computing'?'Calculando…':'Vez do adversário';
    const avatarNode=identity.querySelector('.avatar');const html=icon(me?'user':'eye');if(avatarNode.dataset.base!==String(me)){avatarNode.innerHTML=html;avatarNode.dataset.base=String(me);delete avatarNode.dataset.art;}
    playerExtras(container,white,me);
    if(id==='bottomPlayer'&&!container.querySelector('#flip')){const flip=button('',()=>{flipped=!flipped;selected=null;renderBoard();});flip.id='flip';flip.innerHTML=icon('flip')+'<span>Girar</span>';flip.setAttribute('aria-label','Girar tabuleiro');container.append(flip);}
  }
}
function select(sq, dragged = false) {
  if (!canPlay()) return;
  if (game.pending) {
    queueMove(sq);
    return;
  }
  const choices = selected ? cells(selected).filter((m) => m.slice(2, 4) === sq) : [];
  if (choices.length > 1 && pref.autoqueen)
    return sendMove(
      choices.find((x) => x.endsWith("q")),
      dragged,
    );
  if (choices.length > 1) {
    const div = $("#promotion");
    div.replaceChildren();
    for (const uci of choices) {
      const type = uci[4],
        b = button("", () => {
          $("#promotionModal").close();
          sendMove(uci);
        });
      b.innerHTML = piece(game.side === "white" ? type.toUpperCase() : type);
      b.title = names[type];
      b.setAttribute("aria-label", names[type]);
      div.append(b);
    }
    $("#promotionModal").showModal();
  } else if (choices.length === 1) sendMove(choices[0], dragged);
  else {
    if (selected && !cells(sq).length && selected !== sq) {
      tone("illegal");
      const bad = squareEl(sq);
      bad.classList.add("invalid4");
      setTimeout(() => bad.classList.remove("invalid4"), 420);
    }
    selected = selected !== sq && cells(sq).length ? sq : null;
    highlight();
  }
}
board.onpointerdown = (e) => {
  const cell = e.target.closest(".square");
  if (!cell || !canPlay() || e.button !== 0 || !e.isPrimary) return;
  e.preventDefault();
  board.setPointerCapture(e.pointerId);
  drag = {
    id: e.pointerId,
    from: cell.dataset.square,
    x: e.clientX,
    y: e.clientY,
    token: pref.drag && cell.matches(".mine") ? cell.querySelector(".piece") : null,
    moved: false,
  };
};
board.onpointermove = (e) => {
  if (!drag?.token || drag.id !== e.pointerId) return;
  const x = e.clientX - drag.x,
    y = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(x, y) < 5) return;
  if (!drag.moved) {
    selected = drag.from;
    highlight();
    drag.moved = true;
    mainMotion.holdDrag(drag.token);
  }
  drag.token.style.transform = `translate(${x}px,${y}px)`;
  $(".square.hover")?.classList.remove("hover");
  document.elementFromPoint(e.clientX, e.clientY)?.closest(".square")?.classList.add("hover");
};
function drop(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const item = drag;
  drag = null;
  const to = e.type === "pointerup" ? document.elementFromPoint(e.clientX, e.clientY)?.closest(".square")?.dataset.square : null;
  const valid = item.moved && !game.pending && to && cells(item.from).some((m) => m.slice(2, 4) === to);
  if (item.token && !valid) mainMotion.returnDrag(item.token);
  $(".square.hover")?.classList.remove("hover");
  if (item.moved && !game.pending && (!to || !cells(item.from).some((m) => m.slice(2, 4) === to))) {
    tone("illegal");
    selected = null;
    highlight();
    return;
  }
  if (e.type === "pointerup" && to && (item.moved || (pref.click && to === item.from)))
    select(to, item.moved);
  else {
    selected = null;
    highlight();
  }
}
board.onpointerup = board.onpointercancel = board.onlostpointercapture = drop;
board.onclick = (e) => {
  if (e.detail === 0 && e.target.dataset.square) select(e.target.dataset.square);
};
board.oncontextmenu = (e) => e.preventDefault();

function renderMoves(scroll=true){
  const box=$('#moveList'),context=game.id+'|'+game.initial,old=box.scrollTop;
  if(box.dataset.context!==context){box.replaceChildren();box.dataset.context=context;box._flowRows=new Map();box._flowMoves=new Map();}
  const entries=new Map((game.review?.entries||[]).map(e=>[e.ply,e]));
  const offset=game.initial.split(' ')[1]==='b'?1:0,total=moves().length;
  for(const [i,row] of box._flowRows)if(i>Math.floor((total-1+offset)/2)){row.remove();box._flowRows.delete(i);}
  moves().forEach((m,i)=>{
    const rowIndex=Math.floor((i+offset)/2);let row=box._flowRows.get(rowIndex);
    if(!row){row=document.createElement('div');row.className='moveRow';row.dataset.row=rowIndex;const n=document.createElement('span');n.textContent=rowIndex+(+game.initial.split(' ')[5]||1)+'.';row.append(n);if(!i&&offset)row.append(document.createElement('span'));box.append(row);box._flowRows.set(rowIndex,row);}
    let b=box._flowMoves.get(i+1);if(!b){b=button('',()=>jump(i+1));b.dataset.ply=i+1;row.append(b);box._flowMoves.set(i+1,b);}
    const entry=entries.get(i+1),signature=[m.uci,m.san,entry?.label,entry?.level,entry?.missed].join('|');
    if(b.dataset.signature!==signature){b.textContent=m.san;b.title=entry?entry.label+(entry.missed?' · '+entry.missed:''):'';if(entry){const mark=document.createElement('span');mark.className=entry.level;mark.textContent=entry.missed?'◆':{best:'★',good:'✓',inaccuracy:'?!',mistake:'?',blunder:'??'}[entry.level];b.append(mark);}b.dataset.signature=signature;}
    b.classList.toggle('current',i+1===ply);
  });
  for(const [i,b] of box._flowMoves)if(i>total){b.remove();box._flowMoves.delete(i);}
  const current=box.querySelector('.current');if(scroll&&current){const d=current.getBoundingClientRect().top-box.getBoundingClientRect().top;if(d<0||d+current.offsetHeight>box.clientHeight)box.scrollTop+=d-box.clientHeight/2;}else box.scrollTop=scroll?0:old;
  $('#counter').textContent=ply+' de '+total;for(const b of $$('[data-step]'))b.disabled=busy||(['first','prev'].includes(b.dataset.step)?ply===0:ply===total);
}
function jump(n) {
  if (!game || busy) return;
  if (game.aux) {
    if (game.aux === "study") studyJump(n);
    return;
  }
  const prev = ply;
  ply = Math.min(Math.max(0, n), moves().length);
  selected = null;
  preview = false;
  render(ply === prev + 1 ? moves()[prev].uci : ply === prev - 1 ? reverseMove(moves()[ply].uci) : null);
}
$$("[data-step]").forEach(
  (b) =>
    (b.onclick = () =>
      jump({ first: 0, prev: ply - 1, next: ply + 1, last: moves().length }[b.dataset.step])),
);
document.addEventListener("keydown", (e) => {
  if (
    !game ||
    $("#portal").hidden === false ||
    (e.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) ||
    $("dialog[open]") ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey
  )
    return;
  if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
    e.preventDefault();
    const i = game.aux === "study" ? study.index : ply;
    jump(
      {
        ArrowLeft: i - 1,
        ArrowRight: i + 1,
        Home: 0,
        End: game.aux === "study" ? study.all.length : moves().length,
      }[e.key],
    );
  }
});

function chart(scores) {
  const box = $("#evaluation");
  const count = scores.length - 1,
    x = (i) => (100 * i) / count;
  const points = scores
    .map((s, i) => {
      const y = 10 - 9 * Math.tanh((s.cp ?? (s.mate > 0 ? 10000 : -10000)) / 400);
      return x(i) + "," + y;
    })
    .join(" ");
  box.innerHTML = `<svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-label="Avaliação por posição"><path stroke="#ffffff42" d="M0 10H100" stroke-width=".4"/><polygon points="0,10 ${points} 100,10" fill="#76e1c422"/><polyline points="${points}" stroke="#76e1c4" stroke-width=".55" fill="none"/><path stroke="#fff" stroke-width=".5" d="M${x(preview ? ply - 1 : ply)} 0v20"/></svg>`;
  box.onclick = (e) =>
    jump(Math.round(((e.clientX - box.getBoundingClientRect().left) / box.clientWidth) * count));
  box.title =
    (game.local ? "Avaliação das brancas. " : "Avaliação a seu favor acima da linha central. ") +
    "Clique para navegar.";
}
function renderReview() {
  const r = game.review,
    t = game.source,
    status = $("#analysisState"),
    box = $("#detail");
  $("#result").textContent = game.message;
  reviewMore();
  $("#match").textContent =
    `${t.White || "?"} × ${t.Black || "?"} · ${t.Date?.match(/^[0-9]{4}/)?.[0] || "Sem data"}`;
  $("#again").disabled = game.progress !== null || !moves().some((_, i) => userPly(i + 1));
  $("#evaluation").replaceChildren();
  box.replaceChildren();
  status.replaceChildren();
  if (game.progress !== null) {
    const bar = document.createElement("progress");
    bar.max = moves().length + 1;
    bar.value = game.progress;
    status.append(
      game.queued_review ? "Na fila de revisão" : `Analisando posições · ${bar.value}/${bar.max}`,
      bar,
    );
    return;
  }
  if (game.analysis_error) {
    const err = document.createElement("div");
    err.className = "alert";
    err.textContent = game.analysis_error;
    status.append(err);
  }
  if (!r) {
    if (!game.analysis_error)
      status.append(
        $("#again").disabled ? "Você não fez lances." : "Clique em reanalisar para retomar a análise.",
      );
    return;
  }
  enrichReview(r);
  const totals = (type) => r.entries.filter((e) => e.level === type).length;
  const missed = r.entries.filter((e) => e.missed);
  const summary = document.createElement("div");
  summary.className='legacyClassificationSummary';
  summary.innerHTML = `★ ${amount(totals("best"), "melhor", "melhores")} · ${amount(totals("inaccuracy"), "imprecisão", "imprecisões")} · ${amount(totals("mistake"), "erro", "erros")} · ${amount(totals("blunder"), "capivarada", "capivaradas")}<br>Média sem mates: ${r.average === null ? "—" : r.average.toLocaleString("pt-BR") + " cp"} · Prof. alvo ${r.depth}`;
  status.append(summary);
  if (r.accuracy != null)
    status.append(
      (game.local ? "Precisão conjunta " : "Precisão estimada ") +
        r.accuracy.toLocaleString("pt-BR") +
        "%" +
        (r.seconds ? " · " + r.seconds + " s" : ""),
    );
  if (missed.length) {
    status.append(
      button(
        `${amount(missed.length, "oportunidade", "oportunidades")} · Ver próxima →`,
        () => jump((missed.find((e) => e.ply > ply) || missed[0]).ply),
        "text",
      ),
    );
  }
  chart(r.scores);
  const e = myEntry();
  const current = r.scores[ply].text;
  if (!e) {
    box.textContent = `${ply ? "Após " + moves()[ply - 1].san : "Início"} · Avaliação para você: ${current}`;
    if (r.entries.length) {
      const last = r.entries.at(-1);
      const next = r.entries.find((e) => e.ply > ply);
      box.append(
        document.createElement("br"),
        button(
          next ? "Ver seu próximo lance →" : "Ver seu último lance →",
          () => jump((next || last).ply),
          "text",
        ),
      );
    }
    return;
  }
  const loss = e.loss === null ? "Mate" : "Perda de " + e.loss + " cp";
  box.innerHTML = `<div class="row"><strong class="${e.level}">${e.label}</strong><span>${loss} · Prof. ${e.depth}</span></div>
    <div class="row"><span>${game.local ? (ply % 2 ? "Brancas" : "Negras") : "Você"} · <b>${esc(e.played)}</b> · Melhor: <b class="best">${esc(e.best)}</b></span>
    <span title="Avaliação para você, antes e depois do lance">${esc(e.before || r.scores[ply - 1].text)} → ${esc(e.after || current)}</span></div>`;
  if (e.missed) {
    const tag = document.createElement("div");
    tag.className = "missed";
    tag.textContent = e.missed;
    box.append(tag);
  }
  const line = document.createElement("div");
  line.className = "line";
  line.textContent = e.line;
  box.append(
    line,
    button(
      preview ? "Voltar ao lance jogado" : "Ver melhor lance no tabuleiro",
      () => {
        preview = !preview;
        renderBoard();
        renderReview();
      },
      "text",
    ),
  );
}
function render(animate = null) {
  if (game?.aux) {
    renderBoard(animate);
    return;
  }
  $("#extra").hidden = true;
  $("#meter").hidden = true;
  $("#startPanel").hidden = !!game;
  $("#gamePanel").hidden = !game;
  $("#library").disabled = $("#history").disabled = !!live() || busy;
  renderBoard(animate);
  fog5();
  if (!game) return;
  $("#gamePanel").classList.toggle("done", game.finished);
  $("#live").hidden = $("#liveActions").hidden = game.finished;
  $("#review").hidden = $("#postActions").hidden = !game.finished;
  if (game.finished) {
    renderReview();
    renderSummary();
    compare5(game);
  } else {
    $("#turn").textContent =
      ply !== moves().length
        ? "Posição anterior"
        : game.error
          ? "Partida em pausa"
          : busy || game.pending
            ? "Vez do adversário"
            : moves().at(-1)?.check
              ? "Sua vez · Xeque"
              : "Sua vez de jogar";
    $("#engineError").hidden = !game.error;
    $("#errorText").textContent = game.error;
    $("#undo").disabled = busy || !moves().some((_, i) => userPly(i + 1));
    $("#finish").disabled = $("#restart").disabled = $("#retry").disabled = busy;
  }
  updateGameTools();
  $("#resign").hidden = game.finished;
  if (game.pending) $("#undo").disabled = true;
  $("#resign").disabled = busy;
  renderMoves();
  syncTime();
}
function track() {
  clearTimeout(poll);
  if (game?.pending) {
    pendingReply(game.id);
    return;
  }
  if (!game?.finished || game.progress === null) return;
  const id = game.id;
  poll = setTimeout(async () => {
    try {
      const data = await api("state?id=" + id);
      if (game?.id !== id) return;
      game = data;
      if (game.progress === null) {
        preview = false;
        render();
        updateHealth();
        refreshDashboard(true);
      } else {
        renderReview();
        track();
      }
    } catch (e) {
      message(e.message);
      track();
    }
  }, 550);
}
function show(data, orient = true, animate = null) {
  busy = false;
  game = data;
  clearMarks();
  queued = null;
  $("#portal").hidden = true;
  $("main").hidden = false;
  preview = false;
  selected = null;
  if (orient) flipped = game?.local ? pref.rotate && game.side === "black" : orientation(game?.side || side);
  ply = moves().length;
  render(animate);
  track();
}
async function recoverGameAction(context, nav, action) {
  try {
    let id = context;
    if (action === "start") id = (await api("dashboard")).active?.id;
    if (!id || navigation !== nav || game?.id !== context) return false;
    const state = await api("state?id=" + encodeURIComponent(id));
    if (navigation !== nav || game?.id !== context || (id === context && state.revision < game.revision)) return false;
    show(state, action === "start");
    if (state.finished) endSound();
    return true;
  } catch { return false; }
}
async function act(action, data = {}) {
  if (busy) return;
  busy = true;
  const context = game?.id, nav = navigation;
  const previousCount = moves().length;
  try {
    render();
    const result = await api(action, { id: game?.id, revision: game?.revision, defer: true, ...data });
    busy = false;
    show(result, action === "start", action === "move" ? result.history[previousCount]?.uci : null);
    if (action === "start" || action === "restart") {
      tone("start");
      window.scrollTo(0, 0);
    }
    if (game.finished && action !== "reanalyse") endSound();
  } catch (e) {
    await recoverGameAction(context, nav, action);
    message(e.message);
  } finally {
    busy = false;
    render();
  }
}
async function sendMove(uci, dragged = false, confirmed = false) {
  if (!canPlay()) return;
  if (pref.confirmMove && !confirmed)
    return confirmAction("Confirmar lance?", uci, "Jogar", () => sendMove(uci, dragged, true));
  selected = null;
  clearMarks();
  if (game.aux) {
    const coaching = typeof PuzzleCoach !== "undefined" ? PuzzleCoach.beginMove() : null;
    const token = mainMotion.tokens[uci.slice(0, 2)], ticket = token && mainMotion.drags.get(token);
    const nav = navigation;
    try {
      if (game.aux === "task") return await submitTask(uci);
      if (game.aux === "puzzle") return await puzzleMove(uci);
      if (game.aux === "study") return await studyMove(uci);
    } catch (e) {
      if (navigation === nav) message(e.message);
    } finally {
      if (ticket) await mainMotion.returnDrag(token, ticket);
      if (coaching) await PuzzleCoach.afterMove(coaching);
    }
    return;
  }
  busy = true;
  const context = game.id, revision = game.revision, nav = navigation;
  try {
    const result = await api("move", { id: context, revision, uci, defer: true });
    if (game?.id !== context || navigation !== nav || game.revision > result.revision) return;
    game = result;
    ply = moves().length;
    busy = false;
    if (game.local && pref.rotate && !game.finished) flipped = game.side === "black";
    render(game.local && pref.rotate ? null : uci);
    track();
    await mainMotion.wait();
    if (game?.id !== context || navigation !== nav) return;
    if (game.finished) endSound();
  } catch (e) {
    if (game?.id !== context || navigation !== nav) return;
    mainMotion.cancel("move-error");
    await recoverGameAction(context, nav, "move");
    if (game?.id !== context || navigation !== nav) return;
    busy = false;
    message(e.message);
    render();
  }
}
$("#start").onclick = () => act("start", { side, ...pool, ...gamePlan() });
$("#undo").onclick = () => act("undo");
$("#retry").onclick = () => act("continue").then(updateHealth);
$("#restart").onclick = () =>
  confirmAction(
    "Reiniciar partida?",
    "Os lances deste treino serão descartados. A partida e a cor continuam as mesmas.",
    "Reiniciar",
    () => act("restart"),
  );
$("#finish").onclick = () => finishPrompt(false);
$("#resign").onclick = () => finishPrompt(true);
$("#again").onclick = () => act("reanalyse");
$("#new").onclick = () => go("play");
$("#training").onclick = () => go("training");
$("#original").onclick = () => {
  const t = game.source,
    dl = $("#tags");
  dl.replaceChildren();
  for (const [key, value] of Object.entries({
    Biblioteca: "#" + game.number,
    Brancas: t.White,
    Negras: t.Black,
    Evento: t.Event,
    Local: t.Site,
    Data: t.Date,
    Rodada: t.Round,
    Abertura: t.Opening,
    "Rating das brancas": t.WhiteElo,
    "Rating das negras": t.BlackElo,
    "Meios-lances no registro": game.source_length || "",
    Seleção: game.evidence?.title || (game.mode === "mystery" ? "Sorteio livre" : ""),
    ECO: t.ECO,
    "Resultado original": t.Result,
    "Seu treino": game.result === "*" ? "Manual" : game.result,
    "Adversário com motor": game.engine_from
      ? `A partir de ${Math.ceil(game.engine_from / 2)}${game.engine_from % 2 ? "." : "…"} ${moves()[game.engine_from - 1].san}`
      : "Não houve",
    Análise: game.review?.engine,
    Fonte: t.Source,
  })) {
    if (!value) continue;
    const dt = document.createElement("dt"),
      dd = document.createElement("dd");
    dt.textContent = key;
    dd.textContent = value;
    dl.append(dt, dd);
  }
  $("#sourceModal").showModal();
};
$$("[data-color]").forEach(
  (b) =>
    (b.onclick = () => {
      side = b.dataset.color;
      flipped = orientation(side);
      $$("[data-color]").forEach((el) => el.setAttribute("aria-pressed", String(el === b)));
      renderBoard();
    }),
);

let filters = {},
  filtered = 0,
  loading = false;
function updatePool() {
  let name = "Biblioteca completa · " + countText(health?.total || 0);
  if (pool.game_id !== "random") name = "Partida #" + pool.game_id;
  else if (Object.values(pool.filters).some(Boolean)) name = "Seleção · " + countText(pool.total);
  $("#selection").textContent = name;
}
function pager(box, page, more, change) {
  box.replaceChildren();
  if (!more && !page) return;
  for (const [delta, name, title] of [
    [-1, "prev", "Página anterior"],
    [1, "next", "Página seguinte"],
  ]) {
    const b = button("", () => change(page + delta), "icon");
    b.innerHTML = icon(name);
    b.disabled = delta < 0 ? !page : !more;
    b.setAttribute("aria-label", title);
    box.append(b);
  }
}
function choose(id) {
  pool = { game_id: id, filters: { ...filters }, total: filtered };
  $("#libraryModal").close();
  openSetup("context");
  updatePool();
}
let searchEpoch = 0;
async function search(page = 0) {
  const epoch = ++searchEpoch;
  $("#randomGame").disabled = true;
  $("#fiches").replaceChildren();
  $("#results").replaceChildren();
  const params = Object.fromEntries(new FormData($("#filters")));
  try {
    const res = await api("games?" + new URLSearchParams({ ...params, page }));
    if (epoch !== searchEpoch) return;
    filters = params;
    filtered = res.total;
    $("#count").textContent = countText(filtered);
    $("#randomGame").disabled = !filtered;
    pager($("#libPager"), page, (page + 1) * 12 < filtered, search);
    showFiches(res.ids, epoch);
    for (const id of res.ids) $("#results").append(button("#" + id, () => choose(id)));
  } catch (e) {
    $("#count").textContent = e.message;
    $("#libPager").replaceChildren();
  }
}
$("#filters").onsubmit = (e) => {
  e.preventDefault();
  search();
};
$("#filters").onreset = () => setTimeout(() => search(), 0);
$("#filters").oninput = () => {
  ++searchEpoch;
  $("#randomGame").disabled = true;
  $("#results").replaceChildren();
  $("#fiches").replaceChildren();
  $("#count").textContent = "Clique em Buscar";
  $("#libPager").replaceChildren();
};
$("#pool").onclick = $("#library").onclick = () => {
  $("#libraryModal").showModal();
  for (const el of $$("#filters input")) el.value = pool.filters[el.name] || "";
  search();
};
$("#randomGame").onclick = () => choose("random");
$("#upload").onclick = () => $("#pgn").click();
$("#pgn").onchange = async (e) => {
  if (loading) return;
  const input = e.target,
    log = $("#importStatus"),
    reports = [];
  const files = Array.from(input.files);
  loading = true;
  $("#upload").disabled = true;
  try {
    for (const f of files) {
      const showProgress = (text) => {
        log.textContent = [...reports, f.name + " · " + text].join("\n");
      };
      showProgress("Importando…");
      let current = true;
      const timer = setInterval(async () => {
        try {
          const result = await api("import");
          if (current && result.added !== undefined)
            showProgress(`${result.added + result.duplicate + result.ignored} registros lidos…`);
        } catch {
          /* o envio principal exibe erros */
        }
      }, 1000);
      try {
        const r = await api("import", f);
        reports.push(
          `${f.name} · ${amount(r.added, "nova", "novas")}, ${amount(r.duplicate, "duplicada", "duplicadas")}, ${amount(r.ignored, "ignorada", "ignoradas")}.`,
        );
      } catch (err) {
        reports.push(f.name + " · " + err.message);
      } finally {
        current = false;
        clearInterval(timer);
      }
    }
    log.textContent = reports.join("\n");
    await updateHealth();
    await search();
  } finally {
    input.value = "";
    loading = false;
    $("#upload").disabled = false;
  }
};
let historyOrder = 0,
  typing;
async function past(page = 0) {
  try {
    const order = ++historyOrder;
    const res = await api(
      "history?" +
        new URLSearchParams({
          page,
          q: $("#historyQ").value,
          mode: $("#mode4").value,
          result: $("#result4").value,
          star: +$("#star4").checked,
        }),
    );
    if (order !== historyOrder) return;
    $("#batch4").disabled = !res.games.length;
    $("#batch4").onclick = async () =>
      download((await request4("batch", { ids: res.games.map((g) => g.id) })).pgn, "partidas.pgn");
    if ($("#pastPuzzles").classList.contains("chosen")) return;
    const box = $("#past");
    box.replaceChildren();
    if (!res.games.length) box.textContent = "Você ainda não concluiu nenhum treino.";
    for (const item of res.games) {
      const b = button("", async () => {
        try {
          const data = await api("state?id=" + item.id);
          $("#historyModal").close();
          setNav("history");
          show(data);
          window.scrollTo(0, 0);
        } catch (err) {
          message(err.message);
        }
      });
      const title = document.createElement("strong"),
        info = document.createElement("span");
      title.textContent =
        (item.star ? "★ " : "") + (modes[item.mode] || "Context") + " · " + (item.white || "Brancas") + " × " + (item.black || "Negras");
      info.className = "note";
      info.textContent = `${new Date(item.date).toLocaleDateString("pt-BR")} · ${item.side === "white" ? "Brancas" : "Negras"} · ${Math.ceil(item.plies / 2)} lances · ${item.message}`;
      b.append(title, info);
      box.append(b);
    }
    pager($("#pastPager"), page, res.more, past);
    box.scrollTop = 0;
  } catch (e) {
    message(e.message);
  }
}
async function priorPuzzles(page = 0) {
  const res = await api("attempts?page=" + page);
  if (!$("#pastPuzzles").classList.contains("chosen")) return;
  const labels = {
    solved: "Resolvido",
    wrong: "Erro",
    timeout: "Tempo esgotado",
    assisted: "Com auxílio",
    abandoned: "Abandono",
  };
  const area = $("#past");
  area.replaceChildren();
  for (const a of res.items) {
    const b = button("", async () => {
      $("#historyModal").close();
      await refreshDashboard();
      startPuzzle({ mode: "free", pid: a.pid });
    });
    const name = document.createElement("strong"),
      info = document.createElement("span");
    name.textContent = "#" + a.pid + " · " + labels[a.result] + " · " + modes[a.mode];
    info.className = "note";
    const points = a.competitive ? (a.delta > 0 ? "+" : "") + a.delta + " → " + a.rating : "Sem alteração";
    info.textContent =
      new Date(a.stamp * 1000).toLocaleDateString("pt-BR") +
      " · " +
      a.difficulty +
      " · " +
      a.seconds.toLocaleString("pt-BR") +
      " s · " +
      points;
    b.append(name, info);
    area.append(b);
  }
  if (!res.items.length) area.textContent = "Suas tentativas aparecerão aqui.";
  pager($("#pastPager"), page, res.more, priorPuzzles);
  area.scrollTop = 0;
}
function chooseHistory(puzzles) {
  $("#historySearch").hidden = puzzles;
  if (!puzzles) {
    const menu = $("#mode4");
    if (!menu.options.length)
      menu.innerHTML = selectList(
        Object.fromEntries(
          [
            "",
            "context",
            "reaction",
            "tactical",
            "mirror",
            "real",
            "mystery",
            "masters",
            "defense",
            "chaos",
            "turnaround",
            "local",
            "chess960",
            "blindgame",
            "odds",
            "custom",
            "branch",
            "bot",
            "engine",
            "ending",
          ].map((k) => [k, modes[k] || "Modalidades"]),
        ),
        "",
      );
    $("#historySearch").oninput = () => {
      clearTimeout(typing);
      typing = setTimeout(() => past(0), 140);
    };
  }
  $("#pastGames").classList.toggle("chosen", !puzzles);
  $("#pastPuzzles").classList.toggle("chosen", puzzles);
  $("#historyHelp").textContent = puzzles
    ? "Selecione um problema para refazer no modo livre."
    : "Selecione um treino encerrado para abrir a revisão.";
  $("#past").replaceChildren();
  $("#pastPager").replaceChildren();
  if (puzzles) priorPuzzles();
  else past();
}
$("#pastGames").onclick = () => chooseHistory(false);
$("#pastPuzzles").onclick = () => chooseHistory(true);
$("#history").onclick = () => {
  $("#historyModal").showModal();
  chooseHistory(false);
};
const options = $("#options");
async function updateHealth(probe = false) {
  try {
    health = await api(probe === true ? "probe" : "health", probe === true ? {} : undefined);
    $("#engineName").textContent = health.engine || "Motor indisponível";
    $("#engineBadge").classList.toggle("offline", !health.engine);
    $("#status").textContent = health.engine || health.error || "Motor indisponível";
    $("#start").disabled = health.total === 0 && ["context", "reaction"].includes(plan.mode);
    updatePool();
  } catch (e) {
    message(e.message);
  }
}
options.oninput = () => {
  $("#level").value = options.elements.skill.value + " / 20";
  $("#depth").value = options.elements.depth.value;
};
$("#settings").onclick = $("#engineBadge").onclick = () => {
  if (!health) return;
  for (const [k, v] of Object.entries(health.settings)) {
    const field = options.elements[k];
    [field.min, field.max] = health.limits[k];
    field.value = v;
  }
  buildPrefs();
  $("#tableDir").value = pref.syzygy || "";
  $("#tableCount").textContent =
    (health.table_count || 0) + " arquivos detectados. A cobertura depende da posição.";
  $("#limits").textContent =
    `Até ${health.limits.threads[1]} threads e 16 a 4096 MB. A busca para ao atingir a profundidade ou o tempo por posição.`;
  options.oninput();
  $("#settingsModal").showModal();
};
$("#test").onclick = async () => {
  $("#test").disabled = true;
  $("#status").textContent = "Verificando…";
  await updateHealth(true);
  $("#test").disabled = false;
};
options.onsubmit = async (e) => {
  e.preventDefault();
  try {
    await savePrefs({
      syzygy: $("#tableDir").value.trim(),
      engine_path: $("#enginePath").value,
      preset: $("#preset").value,
    });
    await updateHealth();
    health.settings = await api(
      "settings",
      Object.fromEntries([...new FormData(options)].map(([k, v]) => [k, Number(v)])),
    );
    $("#settingsModal").close();
    updateHealth();
    message("Configurações salvas");
  } catch (err) {
    message(err.message);
  }
};
$$(".close").forEach((b) => (b.onclick = () => b.closest("dialog").close()));
$$("dialog").forEach((d) =>
  d.addEventListener("close", () => {
    $("#toast").hidden = true;
    document.body.append($("#toast"));
  }),
);
