"use strict";
let studyEpoch = 0;
let tacticEpoch = 0;
let studySearching = false;
function cancelStudySearch() {
  if (!studySearching) return;
  studySearching = false; searchToken++;
  api("stop", {}).catch(() => {});
}
let puzzleRequest = {},
  puzzleWait = false,
  study = null,
  studyArrow = "",
  branch = [],
  original = null,
  returnGame = null,
  editTool = null,
  editing = false,
  searchToken = 0;
function puzzlePage(mode = "rated") {
  setNav("puzzles");
  const s = dash.stats;
  panel(
    "Problemas",
    dash.bank.toLocaleString("pt-BR") + " posições na biblioteca local · Base Lichess CC0",
    `<div class="dashGrid">${tile(
      "Preparar treino",
      (dash.attempt && (!dash.attempt.result||dash.attempt.result==='wrong')
        ? linkTo("resumePuzzle", "Continuar problema", "play", "soft wide")
        : "") +
        `<div class="formStack">
 ${dash.due ? linkTo("spaced", "Revisar agora · " + dash.due, "clock", "soft wide") : ""}
 ${optionField("Modalidade", "puzzleMode", { rated: "Competitivo", free: "Livre", race: "Corrida tática", survival: "Sobrevivência", weak: "Treino de fraquezas" }, mode)}
 ${optionField("Tema", "theme", { "": "Mistos", ...dash.themes }, "")}
 <div class="pair">${optionField("Dificuldade", "band", { any: "Todas", easy: "Até 1199", medium: "1200 a 1799", hard: "1800 ou mais" }, "any")}
 ${optionField("Coleção", "collection", { "": "Todas", errors: "Erros anteriores", favorites: "Favoritos" }, "")}</div>
 ${optionField("Tempo", "puzzleLimit", { 0: "Sem limite", 60: "1 minuto", 180: "3 minutos", 300: "5 minutos", 600: "10 minutos" }, mode === "race" ? 180 : 0)}
 <div class="pair" id="sessionRow">${optionField("Sessão", "batchSize", { 0: "Livre", 5: "5 problemas", 10: "10 problemas", 25: "25 problemas", 50: "50 problemas", custom: "Personalizada" }, 0)}<label id="setAmount" hidden>Quantidade<input type="number" id="manualSize" min="1" max="500" value="15"></label></div>
 <label id="livesRow" hidden>Limite de erros<input type="number" min="1" max="10" id="lives" value="3"></label>
 <label class="checkPref"><input type="checkbox" id="autoNext">Avançar depois de um acerto</label>
 <p id="puzzleHelp"></p><button class="wide primary" id="solve">${icon("play")} Iniciar treino</button>
 </div>`,
    )}
 <div>${tile("Rating tático", `<strong class="large">${s.rate}</strong><small>Recorde · ${s.peak} pontos</small>${graph(s.curve)}<p>${s.solved} resolvidos · ${percent(s.solved, s.total)} de acerto</p>`)}
 ${tile("Importar problemas", '<p>Use o CSV descompactado com o cabeçalho da base do Lichess.</p><input id="puzzleCSV" type="file" accept=".csv" hidden><button class="soft wide" id="csvButton">Importar CSV</button><small id="csvResult"></small>')}</div></div>`,
    linkTo("stats", "Estatísticas", "stats"),
  );
  const change = () => {
    const key = $("#puzzleMode").value,
      series = ["race", "survival"].includes(key);
    $("#band").parentNode.parentNode.hidden = series;
    $("#theme").parentNode.hidden = series || key === "weak";
    $("#livesRow").hidden = key !== "survival";
    $("#sessionRow").hidden = series;
    $("#batchSize").onchange = () => ($("#setAmount").hidden = $("#batchSize").value !== "custom");
    $("#puzzleHelp").textContent = {
      rated:
        "Somente a primeira tentativa conta. Dicas reduzem o ganho. Mostrar a solução equivale a abandonar.",
      free: "Prática sem efeito sobre o rating.",
      race: "Some acertos até o fim do tempo. Sem limite, encerre quando quiser.",
      survival: "A dificuldade aumenta ao longo da série. Escolha o limite de erros.",
      weak: s.weak ? "Tema sugerido · " + dash.themes[s.weak] : "Você ainda não registrou erros.",
    }[key];
    $("#solve").disabled = key === "weak" && !s.weak;
  };
  $("#puzzleMode").onchange = change;
  change();
  $("#solve").onclick = () =>
    startPuzzle({
      mode: $("#puzzleMode").value,
      theme: $("#theme").value,
      band: $("#band").value,
      source: $("#collection").value,
      limit: +$("#puzzleLimit").value,
      size: $("#sessionRow").hidden
        ? 0
        : +($("#batchSize").value === "custom" ? $("#manualSize").value : $("#batchSize").value),
      auto: $("#autoNext").checked,
      lives: +$("#lives").value,
    });
  $("#csvButton").onclick = () => $("#puzzleCSV").click();
  $("#puzzleCSV").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const status = $("#csvResult"),
      btn = $("#csvButton");
    btn.disabled = true;
    status.textContent = "Importando…";
    const timer = setInterval(async () => {
      const r = await api("csv");
      if (r.added != null) status.textContent = r.added + r.ignored + r.duplicate + " registros lidos…";
    }, 900);
    try {
      const r = await api("csv", file);
      status.textContent = `Novos ${r.added} · Duplicados ${r.duplicate} · Ignorados ${r.ignored}`;
      await refreshDashboard();
      if ($(".heading p"))
        $(".heading p").textContent = dash.bank.toLocaleString("pt-BR") + " posições na biblioteca local";
    } finally {
      btn.disabled = false;
      clearInterval(timer);
      e.target.value = "";
    }
  };
}
async function startPuzzle(d, confirmed = false) {
  if (dash.active) return resume();
  if (dash.attempt && !dash.attempt.result && !confirmed) {
    if (d.mode === "daily" && dash.attempt.day === (d.day || dash.today) && dash.attempt.mode === "daily")
      return displayAttempt(dash.attempt);
    return confirmAction(
      "Trocar de problema?",
      "A tentativa atual será encerrada por abandono.",
      "Trocar",
      () => startPuzzle(d, true),
    );
  }
  if (!d.next) puzzleRequest = d.pid || d.retry ? { mode: "free" } : d;
  if (busy) return;
  busy = true;
  let a;
  try {
    a = await api("tactic/start", d);
  } finally {
    busy = false;
  }
  if (!d.next) puzzleRequest = { ...puzzleRequest, mode: a.mode };
  displayAttempt(a);
  tone("start");
}
function puzzleTime() {
  if (!attempt?.deadline || puzzleWait || !$("#puzzleTimer") || attempt.series?.ended) return;
  const left = attempt.deadline - attempt.now - (Date.now() - attempt.received) / 1000;
  $("#puzzleTimer").textContent = fmt(left);
  if (left <= 10 && lowFlag !== attempt.token) {
    lowFlag = attempt.token;
    tone("low");
  }
  if (left <= 0 && !busy && !attempt.result) {
    puzzleWait = true;
    tacticAction("state").finally(() => (puzzleWait = false));
  } else if (left <= 0 && attempt.result && attempt.series && !busy) {
    puzzleWait = true;
    tacticAction("state").finally(() => (puzzleWait = false));
  }
}
async function tacticAction(cmd, more = {}) {
  if (busy) return;
  const previous = attempt;
  const nav = navigation;
  const ticket=++tacticEpoch;
  busy = true;
  try {
    const a = await api("tactic/" + cmd, { ...more, token: previous.token, revision:previous.revision||0 });
    if (ticket!==tacticEpoch||navigation!==nav||game?.aux !== "puzzle" || previous.token !== attempt.token||(a.revision||0)<(attempt.revision||0)) return;
    busy = false;
    displayAttempt(a, cmd === "move" ? a.done.at(-1) : null);
    await mainMotion.wait();
    if (ticket!==tacticEpoch||game?.aux !== "puzzle" || attempt?.token !== a.token) return a;
    if(cmd==='move'&&a.feedback?.verdict==='inferior')tone('wrong');
    if ((a.result && !previous.result)||(a.gradedResult&&!previous.gradedResult)) {
      if (a.result === "solved") tone(a.completed ? "daily" : "right");
      if (a.result === "wrong" || a.result === "timeout") tone("wrong");
      if (a.delta > 0) setTimeout(() => tone("rise"), 320);
      if (a.completed && pref.notify) message("Desafio de hoje concluído.");
      await refreshDashboard(true);
      if (
        a.result === "solved" &&
        puzzleRequest.auto &&
        !a.session?.end &&
        !a.series?.ended &&
        a.mode !== "daily"
      )
        setTimeout(() => {
          if (game?.aux === "puzzle" && attempt?.token === a.token && !busy && !$("dialog[open]"))
            $("#advance")?.click();
        }, 1250);
    }
    return a;
  } catch(error) {
    // Recover authoritative progress after a lost response, without repeating
    // a mutating move or dropping an already accepted pair of plies.
    if(ticket===tacticEpoch&&navigation===nav&&game?.aux==='puzzle'&&attempt?.token===previous.token){
      try{const current=await api('tactic/state',{});if(ticket===tacticEpoch&&navigation===nav&&game?.aux==='puzzle'&&current?.token===previous.token&&(current.revision||0)>=(attempt.revision||0))displayAttempt(current);}catch{}
    }
    throw error;
  } finally {
    if(ticket===tacticEpoch&&navigation===nav&&game?.aux==='puzzle'&&attempt?.token===previous.token)busy = false;
  }
}
async function puzzleMove(uci) {
  const msg = $("#puzzleNote");
  if (msg) msg.textContent = "Verificando a continuação…";
  try {
    await tacticAction("move", { uci });
  } catch (e) {
    message(e.message);
    if (msg) msg.textContent = "Tente novamente.";
  }
}
function auxView(type, initial, current, legal, player, check) {
  clearTimeout(poll);
  $("#portal").hidden = true;
  $("main").hidden = false;
  $("#startPanel").hidden = $("#gamePanel").hidden = true;
  $("#extra").hidden = false;
  $("#meter").hidden = true;
  preview = false;
  selected = null;
  queued = null;
  ply = 0;
  game = { aux: type, side: player, initial: current, legal, history: [], check, finished: false };
}
function auxPlayers() {
  const white = game.initial.split(" ")[1] === "w";
  $("#topPlayer").innerHTML =
    `<div class="identity"><span class="chip ${white ? "white" : ""}"></span><b>${game.aux === "puzzle" && attempt.result ? "Fim da tentativa" : (white ? "Brancas" : "Negras") + " jogam"}</b></div><small>${game.aux === "puzzle" ? modes[attempt.mode] : "Análise livre"}</small>`;
  $("#bottomPlayer").innerHTML =
    game.aux === "puzzle"
      ? "<small>Botão direito para anotar</small>"
      : "<small>Teste variantes sem alterar a partida</small>";
  finishFlip();
}
function displayAttempt(a, animation = null) {
  const newBoard = attempt?.token !== a.token;
  attempt = { ...a, received: Date.now() };
  dash.attempt = attempt;
  setNav(a.mode === "daily" ? "daily" : "puzzles");
  const sideToMove = a.fen.split(" ")[1] === "w" ? "white" : "black";
  auxView("puzzle", a.fen, a.current, a.legal, sideToMove, a.check);
  if (a.done.length) game.last = { uci: a.done.at(-1), check: a.check };
  if (newBoard) {
    flipped = orientation(sideToMove);
    clearMarks();
    window.scrollTo(0, 0);
  }
  const r = a.result,
    series = a.series;
  const verdict = {
    solved: a.gradedResult&&a.gradedResult!=='solved'?"Resolvido com auxílio · sem pontos adicionais":"Problema resolvido",
    timeout: "Tempo esgotado",
    wrong: "Lance insuficiente",
    abandoned: "Tentativa encerrada",
    assisted: "Estudo com auxílio",
  }[r];
  const messageText = a.feedback?.plainWhy || a.feedback?.why || (a.uncertain
    ? "Alternativa inconclusiva. Precisa de análise adicional. Tente outra linha ou use a análise livre, sem penalidade por este lance."
    : r
      ? r === "wrong"
        ? "O motor encontrou uma continuação superior."
        : ""
      : a.hint
        ? "Dica · " + a.hint
        : a.done.length
          ? "Encontre a continuação."
          : "Encontre o melhor lance.");
  const next = a.session?.end
    ? "Concluir sessão"
    : a.mode === "spaced"
      ? "Fila de revisão"
      : series
        ? series.ended
          ? "Nova série"
          : "Próximo"
        : a.mode === "daily"
          ? "Calendário"
          : "Próximo";
  $("#extra").innerHTML = `<div class="card puzzleBody">
 <div class="row"><div class="kicker">${modes[a.mode]}</div><button id="favorite" title="Favoritar" aria-label="Favoritar" class="icon ${a.favorite ? "chosen" : ""}">${icon("star")}</button></div>
 <h2 class="${r === "solved" ? "best" : r === "wrong" ? "blunder" : ""}">${verdict || (a.feedback?.verdict==='inferior'?'Tente novamente deste lance':a.uncertain?'Análise inconclusiva':a.mate ? "Mate em até " + a.mate : "Sua vez")}</h2>
 ${series ? `<div class="metricRow">${series.ended ? "Fim da série" : "Série"} · ${series.solved} acertos · ${series.errors} erros</div>` : ""}
 ${a.session ? `<div class="metricRow">${a.session.end ? "Sessão encerrada" : "Sessão"} · ${a.session.completed} de ${a.session.size} · ${a.session.correct} acertos</div>` : ""}
 <div class="metricRow">${a.day && a.mode === "daily" ? a.day : "Problema #" + esc(a.id)} <strong>${a.rating} <span id="puzzleTimer"></span></strong></div>
 ${a.mode === "rated" && a.eligible === false && !r && !a.gradedResult ? "<small>Treino assistido ou já praticado · Sem alteração no rating</small>" : ""}
 ${!r&&a.gradedResult?'<div class="metricRow" id="puzzleGrade">Pontuação desta tentativa <b>'+(a.competitive?(a.delta>0?'+':'')+a.delta+' · '+a.ratingAfter:'Sem alteração')+'</b></div><small>Esta pontuação fica fixa neste problema. Novos erros, dicas ou a solução não descontam mais pontos. Concluir com auxílio não dá pontos.</small>':''}
 <p id="puzzleNote">${esc(messageText)}</p>
 ${a.uncertain&&a.rejectedMove?'<button id="puzzleDeeper" class="soft">Analisar mais esta jogada</button>':''}
 ${a.note && !a.feedback ? `<small>${esc(a.note)}</small>` : ""}
 ${a.feedback?.actual?.san?`<details><summary>Ver a variante da sua jogada</summary><p>${esc(a.feedback.actual.san)}</p><small>Variante calculada · profundidade ${a.feedback.depth}. Não é uma demonstração de todas as defesas.</small></details>`:''}
 ${
   r
     ? `<div class="metricRow">${a.gradedResult==='wrong'?'Pontuação da primeira tentativa':'Rating interno'} <b>${a.competitive ? (a.delta > 0 ? "+" : "") + a.delta + " · " + a.ratingAfter : "Sem alteração"}</b></div>
 <p>${a.themes
   .split(" ")
   .map((t) => dash.themes[t])
   .filter(Boolean)
   .join(" · ")}</p>`
     : ""
 }
 ${a.san ? `<p><b>${esc(a.san)}</b></p><button id="puzzleLine" class="text">Reproduzir solução</button>` : ""}
 ${r && r!=='wrong' ? `<button id="advance" class="primary wide">${next} ${icon("next")}</button>` : ""}
 <div class="pair">${r ? '<button class="soft" id="retryPuzzle">'+(r==='wrong'?'Continuar desta posição':'Refazer')+'</button>' : '<button class="soft" id="hint">Dica</button>'}
 ${!a.san ? '<button class="soft" id="reveal">Solução</button>' : '<button class="soft" id="inspectPuzzle">Analisar</button>'}</div>
 ${!a.san ? '<button class="text" id="inspectPuzzle">Analisar com Stockfish</button>' : ""}
 ${a.url ? `<a target="_blank" rel="noreferrer" href="${esc(a.url)}">Partida original ↗</a>` : ""}
 <button class="text" id="leavePuzzle">${!r ? "Encerrar treino" : "Voltar aos problemas"}</button></div>`;
  renderBoard(animation);
  if (!newBoard && a.hint) paintMarks();
  $("#favorite").onclick = () => tacticAction("favorite");
  if ($("#hint")) $("#hint").onclick = () => tacticAction("hint");
  if($('#puzzleDeeper'))$('#puzzleDeeper').onclick=()=>tacticAction('move',{uci:a.rejectedMove,deeper:true});
  if ($("#reveal"))
    $("#reveal").onclick = () =>
      !a.result
        ? confirmAction("Mostrar solução?", "A solução conta como ajuda: −15 pontos se ainda não houve penalidade neste problema. Você poderá continuar para praticar, sem ganhar pontos.", "Ver solução", () =>
            tacticAction("reveal"),
          )
        : tacticAction("reveal");
  if ($("#retryPuzzle")) $("#retryPuzzle").onclick = () => r==='wrong'?tacticAction('resume'):startPuzzle({ retry: true, mode: "free" });
  if ($("#advance"))
    $("#advance").onclick = () =>
      a.session?.end
        ? go("puzzles")
        : a.mode === "spaced"
          ? go("coach")
          : a.mode === "daily"
            ? go("daily")
            : startPuzzle(
                series
                  ? {
                      mode: a.mode,
                      next: !series.ended,
                      limit: series.limit,
                      lives: series.lives || 3,
                      auto: puzzleRequest.auto,
                    }
                  : a.session
                    ? { ...a.session.options, next: true }
                    : puzzleRequest.mode
                      ? { ...puzzleRequest, mode: a.mode }
                      : { mode: a.mode },
              );
  $("#inspectPuzzle").onclick = async () => {
    const run = async () => {
      if (!r) await tacticAction("assist");
      openStudy(a.current, null, [], a.token);
    };
    if (!r)
      return confirmAction(
        "Analisar com auxílio?",
        "A tentativa será encerrada sem alterar o rating.",
        "Analisar",
        run,
      );
    run();
  };
  if ($("#puzzleLine")) $("#puzzleLine").onclick = () => openStudy(a.fen, null, a.solution, a.token);
  $("#leavePuzzle").onclick = () =>
    !r
      ? confirmAction(
          "Encerrar treino?",
          "A tentativa em aberto contará como abandono.",
          "Encerrar",
          async () => {
            await tacticAction("abandon");
            go("puzzles");
          },
        )
      : go("puzzles");
  puzzleTime();
  if(typeof PuzzleCoach!=='undefined')PuzzleCoach.mount({note:$('#puzzleNote'),feedback:a.feedback,key:a.token+':'+(a.revision||0),deadline:a.deadline});
}
async function openStudy(fen, context = null, line = [], backToken = null, metadata = {}) {
  if (dash.active && !context) return resume();
  if (dash.attempt && !dash.attempt.result) {
    const a = await api("tactic/assist", { token: dash.attempt.token });
    dash.attempt = a;
  }
  clearMarks();
  setNav("analysis");
  returnGame = context;
  studyArrow = "";
  const nav = navigation,
    epoch = ++studyEpoch;
  const data = await api("study", { fen, moves: line, chess960:!!metadata.chess960 });
  const initial = await api("study", { fen, chess960:!!metadata.chess960 });
  if (nav !== navigation || epoch !== studyEpoch) return;
  editing = false;
  editTool = null;
  study = { ...initial, ...metadata, backToken, fen:initial.fen, index: 0, all: line.slice(), records: data.history };
  original = { ...study, all: line.slice(), records: data.history.slice() };
  branch = [];
  flipped = orientation(initial.side);
  window.scrollTo(0, 0);
  paintStudy();
}
function paintStudy(animation = null) {
  auxView("study", study.initial, study.fen, editing ? [] : study.legal, study.side, study.check);
  game.last = study.records[study.index - 1];
  renderBoard(animation);
  const s = study;
  const arrows = [
    ["first", 0],
    ["prev", s.index - 1],
    ["next", s.index + 1],
    ["last", s.all.length],
  ];
  $("#extra").innerHTML = `<div class="card studio">
 <div class="row"><h2>Laboratório</h2>${returnGame || s.backToken ? '<button class="text" id="backReview">Voltar</button>' : ""}</div>
 <small>${s.result === "*" ? "Avaliações pela perspectiva das brancas." : s.result}</small>
 <div class="row"><button class="primary" id="evaluate" ${s.result !== "*" || editing ? "disabled" : ""}>${icon("study")} Analisar</button><button class="soft" id="edit">${editing ? "Cancelar" : "Editor"}</button></div>
 <div id="lines"></div>
 <div class="studyMoves">${s.records.map((r, i) => `<button data-jump="${i + 1}" class="${s.index === i + 1 ? "chosen" : ""}">${esc(r.san)}</button>`).join("")}</div>
 <div class="timeline">${arrows.map(([key, n]) => `<button data-jump="${n}" aria-label="${key}" ${editing || n === s.index || n < 0 || n > s.all.length ? "disabled" : ""}>${icon(key)}</button>`).join("")}</div>
 <div class="row"><button id="resetLine" class="text">Linha original</button><button class="text" id="undoBranch" ${branch.length ? "" : "disabled"}>Variante anterior</button></div>
 <div id="editArea"></div>
 <details ${editing ? "open" : ""}><summary>FEN e PGN</summary>
 <textarea id="fen" aria-label="FEN" rows="2">${esc(s.fen)}</textarea>
 <div class="pair"><button id="loadFen" class="soft">Abrir FEN</button><button id="copyFen" class="soft">Copiar FEN</button></div>
 <textarea id="pgnText" aria-label="PGN" placeholder="Cole seu PGN ou carregue um arquivo"></textarea>
 <div class="row"><button id="loadPGN" class="text">Ler PGN</button><button id="filePGN" class="text">Arquivo</button><button id="savePGN" class="text">Exportar PGN</button></div><input id="studyPGN" type="file" accept=".pgn" hidden></details>
 </div>`;
  if (!editing) book5(s);
  if (s.all.length && !editing)
    $(".studio .timeline").after(
      Object.assign(button(replayTimer ? "Pausar" : "Reproduzir", autoReplay, "text"), { id: "autoReplay" }),
    );
  if ($("#backReview"))
    $("#backReview").onclick = () => {
      if (returnGame) {
        const saved = returnGame;
        returnGame = null;
        show(saved);
      } else displayAttempt(dash.attempt);
    };
  for (const b of $$("[data-jump]")) b.onclick = () => studyJump(+b.dataset.jump);
  $("#evaluate").onclick = analyseStudy;
  $("#resetLine").onclick = () => {
    branch = [];
    restoreBranch(original);
  };
  $("#undoBranch").onclick = () => restoreBranch(branch.pop());
  $("#edit").onclick = () => {
    editing = !editing;
    editTool = "P";
    paintStudy();
  };
  $("#loadFen").onclick = () => openStudy($("#fen").value, returnGame, [], s.backToken);
  $("#copyFen").onclick = async () => {
    await navigator.clipboard.writeText($("#fen").value);
    message("FEN copiada");
  };
  $("#loadPGN").onclick = async () => {
    const pgn = $("#pgnText").value;
    if (!pgn) return;
    const obj = await api("study", { pgn });
    await openStudy(
      obj.initial,
      returnGame,
      obj.history.map((x) => x.uci),
      s.backToken,
      {originalPgn:pgn,originalAll:obj.history.map(x=>x.uci),chess960:obj.chess960},
    );
  };
  $("#filePGN").onclick = () => $("#studyPGN").click();
  $("#studyPGN").onchange = async (e) => {
    if (e.target.files[0]) {
      $("#pgnText").value = await e.target.files[0].text();
      $("#loadPGN").click();
    }
  };
  $("#savePGN").onclick = async () =>
    download(s.originalPgn&&JSON.stringify(s.all)===JSON.stringify(s.originalAll)?s.originalPgn:(await api("study", { fen: s.initial, moves: s.all, chess960:!!s.chess960, export: true })).pgn, "variante.pgn");
  if (editing) editorPanel();
}
function restoreBranch(obj) {
  if (!obj) return;
  editing = false;
  study = { ...obj, all: obj.all.slice(), records: obj.records.slice() };
  studyArrow = "";
  paintStudy();
}
async function loadBranch(all, index, animation) {
  const source = study,
    nav = navigation,
    token = ++studyEpoch;
  const obj = await api("study", { fen: source.initial, moves: all, chess960:!!source.chess960 });
  const at =
    index === all.length ? obj : await api("study", { fen: source.initial, moves: all.slice(0, index), chess960:!!source.chess960 });
  if (nav !== navigation || token !== studyEpoch || source !== study || game?.aux !== "study" || editing)
    return;
  study = { ...study, ...at, all, index, records: obj.history };
  busy = false;
  studyArrow = "";
  paintStudy(animation);
}
async function studyMove(uci) {
  if (busy || editing) return;
  busy = true;
  try {
    if (study.index < study.all.length) branch.push(study);
    const all = [...study.all.slice(0, study.index), uci];
    await loadBranch(all, all.length, uci);
    await mainMotion.wait();
  } finally {
    busy = false;
  }
}
function studyJump(n) {
  if (editing || !study || busy) return;
  n = Math.max(0, Math.min(n, study.all.length));
  if (n === study.index) return;
  const a =
    n === study.index + 1 ? study.all[n - 1] : n === study.index - 1 ? reverseMove(study.all[n]) : null;
  return loadBranch(study.all, n, a);
}
async function analyseStudy() {
  const id = ++searchToken,
    ref = study,
    target = $("#lines");
  const b = $("#evaluate");
  studySearching = true;
  b.textContent = "Cancelar busca";
  b.onclick = () => api("stop", {});
  target.textContent = "Stockfish analisando…";
  try {
    const obj = await api("study", {
      fen: study.initial,
      moves: study.all.slice(0, study.index),
      search: true,
      chess960:!!study.chess960,
    });
    if (study !== ref || id !== searchToken || game?.aux !== "study") return;
    target.replaceChildren();
    if (obj.table) {
      const p = document.createElement("p");
      p.textContent = obj.table;
      target.append(p);
    }
    for (const line of obj.lines || []) {
      const entry = button(
        "",
        () => {
          branch.push(study);
          const all = study.all.slice(0, study.index).concat(line.moves);
          loadBranch(all, study.index + 1, line.moves[0]);
        },
        "pv",
      );
      entry.innerHTML = `<strong>${line.text} · Prof. ${line.depth}</strong> ${esc(line.san)}`;
      entry.onmouseenter = () => {
        studyArrow = line.moves[0];
        paintMarks();
      };
      target.append(entry);
    }
    studyArrow = obj.lines?.[0].moves[0];
    paintMarks();
    meter(obj.lines?.[0], "para as brancas");
  } catch (e) {
    if (id === searchToken && target.isConnected) target.textContent = e.message;
  } finally {
    if (id === searchToken) {
      studySearching = false;
      b.textContent = "Analisar";
      b.onclick = analyseStudy;
    }
  }
}
function editorPanel() {
  const obj = parseFen(study.fen);
  const area = $("#editArea");
  area.innerHTML = `<div class="palette">${[..."KQRBNPkqrbnp-"].map((p) => `<button data-tool="${p}" title="${names[p.toLowerCase()] || "Apagar"}" class="${editTool === p ? "chosen" : ""}">${p === "-" ? icon("close") : piece(p)}</button>`).join("")}</div>
 <div class="pair">${optionField("Lado", "editTurn", { w: "Brancas", b: "Negras" }, study.fen.split(" ")[1])}<label>Roque<input id="rights" value="-" maxlength="4"></label></div><div class="pair"><button class="soft" id="emptyBoard">Limpar</button><button class="primary" id="applyEdit">Aplicar</button></div>`;
  for (const t of $$("[data-tool]"))
    t.onclick = () => {
      editTool = t.dataset.tool;
      $(".palette .chosen")?.classList.remove("chosen");
      t.classList.add("chosen");
    };
  function redraw() {
    const pos =
      Array.from({ length: 8 }, (_, i) =>
        [...files]
          .map((f) => obj[f + (8 - i)] || "1")
          .join("")
          .replace(/1+/g, (r) => r.length),
      ).join("/") +
      " " +
      $("#editTurn").value +
      " " +
      ($("#rights").value || "-") +
      " - 0 1";
    $("#fen").value = pos;
    game.initial = pos;
    game.check = null;
    renderBoard();
  }
  area.onchange = redraw;
  $("#emptyBoard").onclick = () => {
    for (const k in obj) delete obj[k];
    redraw();
  };
  $("#applyEdit").onclick = () => {
    redraw();
    $("#loadFen").click();
  };
  board.editSquare = (sq) => {
    if (editTool === "-") delete obj[sq];
    else obj[sq] = editTool;
    redraw();
  };
}
board.addEventListener("click", (e) => {
  if (game?.aux === "study" && editing) {
    const sq = e.target.closest(".square")?.dataset.square;
    if (sq) board.editSquare(sq);
  }
});
