"use strict";
let cursorSquare = "e2",
  navigation = 0,
  task,
  hiddenMoves = false,
  focusFull = false;
const request4 = (cmd, body = {}) => api("experience", { cmd, ...body });
const input4 = (id, label, attrs = "") => `<label>${label}<input id="${id}" ${attrs}></label>`;
const localFields = `<div class="pair" id="localNames">${input4("nameW", "Brancas", 'maxlength="32" placeholder="Jogador 1"')}${input4("nameB", "Negras", 'maxlength="32" placeholder="Jogador 2"')}</div>`;
function extendSetup(mode, bot) {
  let content = "";
  if (mode === "blindgame")
    content =
      optionField("Adversário", "fogBot5", botOptions5(), 0) +
      optionField("Ocultar", "mask5", { all: "Todas as peças", white: "Brancas", black: "Negras" }, "all") +
      input4("fogStart5", "FEN opcional", 'maxlength="170" placeholder="Posição inicial"');
  if (mode === "odds")
    content = optionField(
      "Retirar do tabuleiro",
      "omit5",
      Object.fromEntries(
        ["a2", "b1", "c1", "a1", "d1", "a7", "b8", "c8", "a8", "d8"].map((s) => [
          s,
          names[parseFen(startFen)[s].toLowerCase()] + " · " + s + " · " + (s[1] < 3 ? "Brancas" : "Negras"),
        ]),
      ),
      "b8",
    );
  if (mode === "custom")
    content = input4("custom5", "FEN inicial", 'maxlength="170" value="' + startFen + '"');
  if (mode === "real")
    content = input4(
      "realLevel",
      "Seu rating no Lichess · opcional",
      'type="number" placeholder="Faixa de ±150 pontos" min="100" max="4000"',
    );
  if (mode === "local") content = localFields;
  if (mode === "bot")
    content =
      optionField(
        "Dificuldade",
        "adaptive",
        {
          fixed: "Fixa · " + dash.bots[bot].level,
          normal: "Adaptativa",
          slow: "Adaptativa lenta",
          fast: "Adaptativa rápida",
          above: "Um nível acima",
          below: "Um nível abaixo",
        },
        "fixed",
      ) +
      '<small id="adaptHelp">O modo adaptativo escolhe outro perfil antes do jogo.</small><button class="text" id="duels">Ver confrontos com ' +
      esc(dash.bots[bot].name) +
      '</button><div id="botPast"></div>';
  if (mode === "chess960")
    content =
      optionField(
        "Adversário",
        "variantBot",
        {
          local: "Duas pessoas",
          ...Object.fromEntries(dash.bots.map((b) => ["b" + b.id, b.name + " · " + b.level])),
        },
        "local",
      ) +
      localFields +
      input4("index960", "Posição · 0 a 959", 'type="number" min="0" max="959" placeholder="Sortear"');
  $("#clockField").insertAdjacentHTML("afterbegin", content);
  if ($("#duels"))
    $("#duels").onclick = async () => {
      const el = $("#botPast"),
        rows = await request4("matchups", { bot });
      const won = rows.filter(
        (g) => (g.result === "1-0" && g.side === "white") || (g.result === "0-1" && g.side === "black"),
      );
      el.innerHTML = rows.length
        ? `<small>${rows.length} confrontos recentes · ${won.length} vitórias</small>` +
          rows
            .slice(0, 8)
            .map(
              (g) =>
                `<button class="text" data-game="${esc(g.id)}">${esc(g.date.slice(0, 10))} · ${esc(g.result)} · ${g.accuracy ?? "—"}% de precisão</button>`,
            )
            .join("")
        : "<small>Seu primeiro resultado aparecerá aqui.</small>";
    };
  const toggle = () => {
    const local = mode === "local" || $("#variantBot")?.value === "local";
    if ($("#localNames")) $("#localNames").hidden = !local;
    if (mode !== "ending") $("#colors").hidden = $("#colors").previousElementSibling.hidden = local;
  };
  if ($("#variantBot")) $("#variantBot").onchange = toggle;
  if (mode === "local" || mode === "chess960") queueMicrotask(toggle);
}
function extraPlan() {
  const data = {};
  if ($("#fogBot5"))
    Object.assign(data, {
      bot: +$("#fogBot5").value,
      mask: $("#mask5").value,
      fen: $("#fogStart5").value.trim(),
    });
  if ($("#omit5")) data.omit = $("#omit5").value;
  if ($("#custom5")) data.fen = $("#custom5").value.trim();
  if ($("#realLevel")) data.level = $("#realLevel").value;
  if ($("#adaptive") && $("#adaptive").value !== "fixed") data.adaptive = $("#adaptive").value;
  if ($("#index960")) {
    data.index960 = $("#index960").value === "" ? null : +$("#index960").value;
    data.local = $("#variantBot").value === "local";
    if (!data.local) data.bot = +$("#variantBot").value.slice(1);
  }
  if ($("#nameW")) Object.assign(data, { white: $("#nameW").value, black: $("#nameB").value });
  return data;
}
function division(r) {
  return ["Bronze", "Prata", "Ouro", "Platina", "Diamante", "Mestre", "Titã"][
    [600, 1000, 1400, 1800, 2200, 2600].filter((n) => r >= n).length
  ];
}
function weeklyStrip() {
  if (!pref.weekly) return "";
  const [n, k] = dash.weekly;
  return `<div class="strip4"><div><b>${icon("award")} ${division(dash.stats.rate)}</b><span>Divisão tática</span></div><div><b>${n ? (k || 0) + " de " + n + " acertos" : "Comece com um problema"}</b><span>Últimos 7 dias</span></div><div><b>${dash.due + dash.due5} para revisar</b><span>${dash.drills} exercícios pessoais</span></div>${linkTo(dash.due ? "spaced" : "coach", dash.due ? "Revisar" : "Context Coach", "next", "text")}</div>`;
}
function focusMode(on) {
  const body = document.body;
  body.classList.toggle("focus4", on);
  if (quiet5() && ambient5) {
    ambience5("none");
    $("#soundscape").value = "none";
  }
  $("#focusBtn").textContent = on ? "Sair do foco" : "Concentração";
  $("#focusBtn").setAttribute("aria-pressed", on);
  if (!on) {
    if (focusFull && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    focusFull = false;
    hiddenMoves = false;
  }
  $("#listBtn").hidden = !on;
  $("#listBtn").textContent = hiddenMoves ? "Ver lances" : "Ocultar lances";
  $(".moves").hidden = on && hiddenMoves;
}
$("#focusBtn").onclick = () => focusMode(!document.body.classList.contains("focus4"));
$("#listBtn").onclick = () => {
  hiddenMoves = !hiddenMoves;
  focusMode(true);
};
$("#fullBtn").onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else {
    await document.documentElement.requestFullscreen();
    focusFull = true;
    focusMode(true);
  }
};
document.addEventListener(
  "fullscreenchange",
  () => ($("#fullBtn").textContent = document.fullscreenElement ? "Sair da tela cheia" : "Tela cheia"),
);
function updateGameTools() {
  if (game.cup) $("#restart").disabled = $("#undo").disabled = true;
  if (game.finished) stopScene5();
  $(".focusTools").hidden = game.finished;
  $("#listBtn").hidden = !document.body.classList.contains("focus4");
  $("#summary4").hidden = !game.finished;
  if (game.finished) {
    focusMode(false);
    return;
  }
  const list = [];
  if (game.clock) list.push("Relógio contínuo · sem espera estética · apresentação instantânea");
  if (game.local && ply === moves().length)
    $("#turn").textContent =
      (game.side === "white" ? "Brancas" : "Negras") + " jogam" + (moves().at(-1)?.check ? " · Xeque" : "");
  if (game.chess960) list.push("Chess960 #" + game.index960 + " · Roque no quadrado da torre");
  if (game.cup) list.push("Arena · partida oficial da série");
  if (game.mode === "branch" && !moves().length) list.push("Explore outro lance nesta posição.");
  if (game.adaptation) list.push(game.adaptation);
  if(typeof FlowBots!=='undefined'){const text=FlowBots.line(game);if(text)list.push(text);}
  $("#liveNote").textContent = list.join(" · ");
  $("#finish").lastChild.textContent = pref.autoReview ? "Encerrar e analisar" : "Encerrar e salvar";
}
function renderSummary() {
  const out = $("#summary4"),
    g = game,
    m = g.comparison;
  // O fim da análise pode chegar entre pointerdown e click. Mantenha os controles.
  if (out.dataset.resultId === g.id && $("#annotate4")) {
    out.hidden = false;
    return;
  }
  out.dataset.resultId = g.id;
  out.hidden = false;
  const label = g.local
    ? g.result === "1-0"
      ? (g.names?.White ? g.names.White + " venceu" : "Vitória das brancas")
      : g.result === "0-1"
        ? (g.names?.Black ? g.names.Black + " venceu" : "Vitória das negras")
        : g.result === "*"
          ? "Partida encerrada"
          : "Empate"
    : { win: "Vitória", loss: "Derrota", draw: "Empate" }[winState()] || "Treino encerrado";
  out.innerHTML = `<div class="kicker">${esc(modes[g.mode])} · ${esc(g.result)}</div><h2>${esc(label)}</h2><p>${fmt(g.duration)} · ${amount(moves().length, "meio-lance", "meios-lances")}</p><div class="mini4"></div>`;
  const el = out.querySelector(".mini4");
  out.insertAdjacentHTML(
    "beforeend",
    `<details id="annotate4"><summary>${g.annotation[0] ? "★ " : ""}Favorita e comentários</summary><label class="checkPref"><input type="checkbox" id="favorite4" ${g.annotation[0] ? "checked" : ""}> Favorita</label><textarea id="notes4" maxlength="2000" aria-label="Comentário">${esc(g.annotation[1])}</textarea><button class="text" id="saveNotes">Salvar anotação</button></details>`,
  );
  $("#saveNotes").onclick = async () => {
    g.annotation = await request4("annotate", {
      id: g.id,
      star: $("#favorite4").checked,
      note: $("#notes4").value,
    });
    if (game?.id === g.id && out.dataset.resultId === g.id) {
      game.annotation = g.annotation;
      $("#annotate4 summary").textContent = (g.annotation[0] ? "★ " : "") + "Favorita e comentários";
      message("Anotação salva.");
    }
  };
  if (g.rematch)
    el.append(button(g.cup ? "Revanche amistosa" : "Revanche", () => act("start", g.rematch), "soft"));
  el.append(
    button("Revisar", () => jump(0), "soft"),
    button("Salvar PGN", async () => download((await api("pgn", { id: g.id })).pgn, "partida.pgn"), "soft"),
  );
  if (!g.chess960 && !["branch", "ending", "custom", "odds", "blindgame"].includes(g.mode) && moves().length)
    el.append(
      button(
        "Context Espelho",
        () =>
          act("start", {
            mode: "mirror",
            mirror: g.id,
            side: g.side,
            base: g.clock?.base || 0,
            inc: g.clock?.inc || 0,
          }),
        "text",
      ),
    );
  el.append(button("Início", () => go("home"), "text"));
  result5(g, out, el);
  const ev = g.evidence;
  if (ev) {
    const note = document.createElement("details");
    note.innerHTML = `<summary>Partida original · ${esc(ev.title)}</summary><p>${ev.reached ? "Você alcançou esta posição." : "A posição não ocorreu no seu treino. A avaliação vale apenas para a partida original."}</p><p>${esc(ev.why)}</p><small>Stockfish 17.1 · prof. ${ev.depth} · ponto de vista de quem joga</small><p>${esc(ev.lines)}</p>`;
    if (ev.reached) note.append(button("Ir à posição", () => jump(ev.mode==='mystery'?ev.ply-1:ev.ply), "text"));
    if (ev.mode==='mystery'&&ev.reached&&ev.played) note.append(button('Analisar minha decisão no MIND',()=>MindReview.open(g,ev.ply),'text'));
    out.append(note);
  }
  if (m)
    out.insertAdjacentHTML(
      "beforeend",
      `<p>Original ${esc(m.result)} · ${m.common} meios-lances em comum. ${m.old ? "Primeiro desvio de " + esc(m.old) + " para " + esc(m.new) + "." : ""}</p>`,
    );
}
function enrichReview(r) {
  const area = $("#reviewTools"),
    e = myEntry(),
    g = game;
  const key = r.entries
    .filter((e) => e.missed || ["mistake", "blunder"].includes(e.level))
    .sort((a, b) => (b.loss ?? 9999) - (a.loss ?? 9999));
  if (key.length) {
    const block = document.createElement("div");
    block.className = "key4";
    block.innerHTML = "<b>Momentos decisivos</b>";
    for (const k of key.slice(0, 4))
      block.append(
        button(
          Math.ceil(k.ply / 2) + (k.ply % 2 ? ". " : "… ") + k.played + " · " + (k.missed || k.label),
          () => jump(k.ply),
          "text",
        ),
      );
    area.append(block);
  }
  if (e && !g.chess960) {
    const box = document.createElement("div");
    box.className = "key4";
    if (e.why)
      box.innerHTML = `<b>${esc(e.phase)} · ${esc(e.before)} → ${esc(e.after)}</b><p>${esc(e.why)}</p>`;
    box.append(
      button(
        "Transformar em exercício",
        async (ev) => {
          const b = ev.currentTarget;
          b.disabled = true;
          b.textContent = "Conferindo com Stockfish…";
          try {
            await request4("exercise", { id: g.id, ply: e.ply });
            b.textContent = "Salvo no Context Coach";
            message("Exercício validado e salvo.");
          } catch (err) {
            b.disabled = false;
            b.textContent = "Tentar novamente";
            message(err.message);
          }
        },
        "soft",
      ),
    );
    box.prepend(button("Investigar a posição", () => investigate5(g.id, e.ply), "text"));
    area.prepend(box);
  }
  if (g.archived)
    area.append(
      button(
        "Análises anteriores · " + g.archived,
        async () => {
          const data = await request4("archives", { id: g.id });
          if (game !== g) return;
          const box = document.createElement("div");
          box.className = "key4";
          data.forEach((row) =>
            box.append(
              button(
                new Date(row.stamp * 1000).toLocaleDateString("pt-BR") +
                  " · " +
                  row.review.engine +
                  " · " +
                  row.review.accuracy +
                  "% · Salvar JSON",
                () => download(JSON.stringify(row.review, null, 2), "analise.json"),
                "text",
              ),
            ),
          );
          area.append(box);
        },
        "text",
      ),
    );
}
board.addEventListener("keydown", (e) => {
  if (!e.target.dataset.square || e.altKey) return;
  const dif = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
  if (!dif) return;
  e.stopPropagation();
  e.preventDefault();
  const cells = $$("#chessboard .square"),
    i = cells.indexOf(e.target),
    x = (i % 8) + dif[0],
    y = Math.floor(i / 8) + dif[1];
  if (x < 0 || x > 7 || y < 0 || y > 7) return;
  const next = cells[y * 8 + x];
  e.target.tabIndex = -1;
  next.tabIndex = 0;
  cursorSquare = next.dataset.square;
  next.focus();
});
function lookup() {
  const dialog = $("#lookup"),
    q = $("#queryTool"),
    results = $("#foundTools");
  const fold = (s) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const targets = new Map([
    ...$$("nav button").map((b) => [b.id, b.title]),
    ...Object.entries(routes5).map(([id, v]) => [id, "Context " + v[0]]),
    ...available.map(([id, ico, t]) => [id, t]),
  ]);
  q.value = "";
  q.oninput = () => {
    results.replaceChildren();
    for (const [id, title] of targets)
      if (fold(title).includes(fold(q.value)))
        results.append(
          button(
            title,
            () => {
              dialog.close();
              go(id);
            },
            "soft",
          ),
        );
    if (!results.childNodes.length) results.textContent = "Nenhum resultado.";
  };
  q.onkeydown = (e) => {
    if (e.key === "Enter") results.querySelector("button")?.click();
  };
  q.oninput();
  dialog.showModal();
  q.focus();
}
$("#findTool").onclick = lookup;
document.addEventListener("keydown", (e) => {
  if ($("dialog[open]")) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    return lookup();
  }
  if ((e.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) || !live() || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key.toLowerCase() === "f") $("#focusBtn").click();
  if (e.key === "Escape") {
    if (queued || selected) {
      queued = selected = null;
      highlight();
      paintMarks();
    } else focusMode(false);
  }
});
async function coachPage() {
  const nav = navigation;
  panel("Context Coach", "Consultando seu histórico local…", "");
  const c = await request4("coach");
  if (nav !== navigation) return;
  const counts = c.counts
    .map(([label, n]) => `<div class="line4"><span>${esc(label)}</span><b>${n}</b></div>`)
    .join("");
  const examples = c.examples
    .map(
      (e) =>
        `<button class="entry" data-example="${esc(e.id)}" data-ply="${e.ply}"><span><b>Investigar · ${esc(e.category)}</b><small>${esc(e.date)} · antes do lance ${e.ply}</small></span>${icon("next")}</button>`,
    )
    .join("");
  const drills = c.drills
    .map(
      (d) =>
        `<button class="entry" data-drill="${d.id}"><span><b>Exercício ${d.id} · ${esc(d.date)}</b><small>${scheduleLabel5(d)} · ${d.attempts ? d.correct + " acertos em " + d.attempts + " tentativas" : "Sem tentativas"}</small></span>${icon("play")}</button>${schedule5(d)}`,
    )
    .join("");
  panel(
    "Context Coach",
    "Últimas 100 partidas analisadas · xadrez padrão individual",
    `<div class="dashGrid"><div>${tile(
      "Padrões observados",
      `<strong class="large">${c.mistakes}</strong><p>Erros ou oportunidades em ${c.moves} decisões de ${c.games} partidas.</p>
    ${counts}${c.games < 5 ? "<p>Ainda há poucos dados para identificar tendências. Jogue e analise mais partidas.</p>" : ""}
    ${c.theme ? `<button class="primary" data-theme="${esc(c.theme)}">Treinar ${esc(dash.themes[c.theme])}</button>` : linkTo("play", "Jogar uma partida", "play", "primary")}`,
    )}
    ${tile("Momentos para rever", examples || "<p>Após a análise, seus erros e oportunidades aparecerão aqui.</p>")}</div>
    <div>${tile("Fila de revisão", `<p>${c.due[0]} agendados · ${c.due[2] || 0} disponíveis agora</p>${c.due[2] ? linkTo("spaced", "Iniciar revisão", "clock", "primary") : c.due[1] ? "<p>Próxima revisão em " + new Date(c.due[1] * 1000).toLocaleString("pt-BR") + "</p>" : ""}<small>Sem alteração do rating. Intervalos de 1, 3, 7, 14 e 30 dias, ajustados pelo tempo, dicas e erros.</small>`)}
    ${tile("Exercícios pessoais", drills || "<p>Selecione seu lance em uma partida analisada e use <b>Transformar em exercício</b>. O Stockfish verificará a posição antes de salvá-la.</p>")}
    ${tile("Context Decision", "<p>Nem toda posição tem uma combinação. Escolha um lance sem conhecer o tema.</p>" + linkTo("decision", "Começar", "board", "soft"))}</div></div>`,
    linkTo("history", "Histórico", "history"),
  );
  for (const b of $$("[data-drill]")) b.onclick = () => decisionPage(+b.dataset.drill);
  for (const b of $$("[data-example]")) b.onclick = () => investigate5(b.dataset.example, +b.dataset.ply);
  for (const s of $$("[data-delay]"))
    s.onchange = async () => {
      if (!s.value) return;
      await request4("postpone", { id: +s.dataset.delay, op: s.value });
      if (nav === navigation) coachPage();
    };
}
async function academyPage() {
  const nav = navigation,
    all = await request4("academy");
  if (nav !== navigation) return;
  panel(
    "Academia Chess Context",
    `${dash.lessons.length} de ${all.length} aulas concluídas · Escolha qualquer tema`,
    `<div class="botGrid">${all.map((a) => `<button class="panel botCard lesson4" data-lesson="${a.id}"><div class="kicker">${String(a.id + 1).padStart(2, "0")} · ${esc(a.topic)}</div><h2>${esc(a.title)}</h2><div class="row">${dash.lessons.includes(a.topic) ? "Rever aula " + icon("check") : "Praticar " + icon("next")}</div></button>`).join("")}</div>`,
  );
  for (const b of $$("[data-lesson]")) b.onclick = () => lessonPage(+b.dataset.lesson);
}
function taskPlayers() {
  const turn = game.initial.split(" ")[1] === "w" ? "Brancas" : "Negras";
  $("#topPlayer").textContent = task.title;
  $("#bottomPlayer").textContent = task.phase
    ? task.phase === "answer"
      ? "Sua resposta"
      : task.phase === "watch"
        ? "Observe"
        : "Conferência"
    : game.legal.length
      ? turn + " jogam"
      : "Posição final";
  finishFlip();
}
function prepareTask(data, title, content) {
  task = { ...data, title };
  const color = data.fen.split(" ")[1] === "w" ? "white" : "black";
  auxView("task", data.fen, data.fen, data.legal || [], color);
  flipped = orientation(color);
  clearMarks();
  $("#extra").innerHTML = `<div class="task4">${content}<div role="status" id="taskNote"></div></div>`;
  renderBoard();
}
async function lessonPage(id) {
  const nav = navigation,
    x = await request4("lesson", { id });
  if (nav !== navigation) return;
  prepareTask(
    { ...x, kind: "lesson" },
    x.topic,
    `<div class="kicker">ACADEMIA · ${String(id + 1).padStart(2, "0")}</div><h2>${esc(x.title)}</h2><p>${esc(x.text)}</p><b>${esc(x.goal)}</b><p>${linkTo("academy", "Todas as aulas", "books", "text")}${id >= 8 ? linkTo("universe", "Ver partidas", "books", "text") : ""}</p>`,
  );
}
async function decisionPage(id = null) {
  const nav = navigation,
    d = await request4("decide", { id });
  if (nav !== navigation) return;
  prepareTask(
    d,
    id ? "Exercício pessoal" : "Context Decision",
    `<div class="kicker">DECISÃO · SEM RATING</div><h2>Qual é seu lance?</h2><p>${id ? "Posição da sua partida." : "Posição da biblioteca local."} Compare ameaças e planos antes de mover. A busca considera alternativas.</p>${linkTo("coach", "Context Coach", "award", "text")}`,
  );
  if(typeof PuzzleCoach!=='undefined')PuzzleCoach.mount({note:$('#taskNote'),key:task.token+':'+(task.revision||0)});
}
async function submitTask(uci, deeper=false) {
  if (busy) return;
  if (task.kind === "opening") return openingPage([...task.moves, uci]);
  const lesson = task.kind === "lesson",
    old = task,
    box = $("#taskNote");
  box.textContent = lesson ? "Conferindo…" : "Comparando as candidatas com Stockfish…";
  busy = true;
  try {
    // A decision token identifies one immutable FEN until acceptance. Unlike
    // multi-ply puzzles, its feedback revision does not change the position.
    // A manual retry after a lost response must still reach the cached result.
    const r = await request4(lesson ? "lesson" : "judge", { id: task.id, token: task.token, uci, deeper });
    if (old !== task || game?.aux !== "task") return;
    const ok = lesson ? r.ok : r.verdict === "accepted",
      uncertain = r.verdict === "uncertain";
    if(!lesson&&r.revision!==undefined)task.revision=r.revision;
    box.innerHTML = `<b>${ok ? (lesson ? "Objetivo cumprido" : "Decisão aceita") : uncertain ? "Análise inconclusiva" : lesson ? "Tente novamente" : "Alternativa inferior"}</b><p>${esc(r.feedback?.plainWhy||r.why)}</p>`;
    if (r.ref&&ok)
      for (const [k, line] of [
        ["Sua linha", r.actual],
        ["Referência", r.ref],
      ])
        box.insertAdjacentHTML(
          "beforeend",
          `<div class="key4"><b>${k} · ${esc(line.text)} · prof. ${line.depth}</b><p>${esc(line.san)}</p></div>`,
        );
    if(!ok&&!lesson&&r.actual?.san)box.insertAdjacentHTML('beforeend','<details><summary>Ver a variante da sua jogada</summary><p>'+esc(r.actual.san)+'</p><small>Variante calculada · profundidade '+r.actual.depth+'.</small></details>');
    if (ok) {
      game.legal = [];
      const fen = r.fen || (await api("study", { fen: old.fen, moves: [uci] })).fen;
      game.initial = fen;
      game.last = { uci };
      renderBoard(uci);
      if (lesson)
        box.append(
          button("Repetir aula", () => lessonPage(task.id), "soft"),
          button(
            "Continuar contra Stockfish",
            () =>
              act("start", {
                mode: "custom",
                side: old.fen.split(" ")[1] === "w" ? "white" : "black",
                fen: old.fen,
              }),
            "text",
          ),
        );
      else
        box.append(
          button("Outra decisão", () => decisionPage(), "primary"),
          button("Analisar posição", () => openStudy(old.fen, null, [uci]), "soft"),
        );
      busy = false;
      await mainMotion.wait();
      if (task === old && game?.aux === "task") tone(ok ? "right" : "wrong");
    }
    if(!ok&&!lesson){box.append(document.createTextNode(' Tente outra jogada desta mesma posição.'));if(uncertain)box.append(button('Analisar mais esta jogada',()=>submitTask(uci,true),'soft'));}
    if(!lesson&&typeof PuzzleCoach!=='undefined')PuzzleCoach.mount({note:box,feedback:ok?null:r.feedback,key:task.token+':'+(task.revision||0)});
  } finally {
    if (task === old) busy = false;
    highlight();
  }
}
async function openingPage(moves = []) {
  if (busy) return;
  const nav = navigation;
  busy = true;
  try {
    const r = await request4("explore", { moves });
    if (nav !== navigation) return;
    const opts = r.options
      .map((o) => {
        const sum = o.w + o.t + o.l;
        return `<button class="entry" data-nextmove="${o.uci}"><b>${esc(o.san)}</b><span class="freq4"><span>${o.n} partidas</span><small>${sum ? [o.w, o.t, o.l].map((n) => percent(n, sum)).join(" / ") : "Resultado ausente"}</small></span>${icon("next")}</button>`;
      })
      .join("");
    busy = false;
    prepareTask(
      { kind: "opening", fen: r.fen, moves, legal: r.options.map((o) => o.uci) },
      "Explorador de aberturas",
      `<div class="kicker">BIBLIOTECA LOCAL</div><h2>${r.total} com continuação</h2>
      <p>${moves.length ? esc(r.san) : "Posição inicial"}</p>
      <small>Vitórias das brancas / empates / vitórias das negras entre resultados conhecidos. Frequência não mede qualidade.</small>
      <div class="mini4"><button class="text" id="upLine" ${moves.length ? "" : "disabled"}>← Voltar</button><button class="text" id="resetLine">Início da linha</button></div>
      <div class="options4">${opts || "<p>Fim das linhas disponíveis.</p>"}</div>
      <details><summary>Meu repertório · ${r.saved.length}</summary>${moves.length ? optionField("Minha cor", "repSide", { white: "Brancas", black: "Negras" }, "white") + input4("repNote", "Comentário", 'maxlength="500"') + '<button class="soft" id="saveLine">Guardar linha</button>' : ""}
      ${r.saved.map((o, i) => `<button class="entry" data-line4="${i}"><span>${o.side === "white" ? "Brancas" : "Negras"} · ${esc(o.line)}<small>${esc(o.note)}</small></span></button>`).join("")}</details>`,
    );
    $("#upLine").onclick = () => openingPage(moves.slice(0, -1));
    $("#resetLine").onclick = () => openingPage([]);
    for (const b of $$("[data-nextmove]")) b.onclick = () => openingPage([...moves, b.dataset.nextmove]);
    for (const b of $$("[data-line4]"))
      b.onclick = () => openingPage(r.saved[+b.dataset.line4].line.split(" "));
    if ($("#saveLine"))
      $("#saveLine").onclick = async () => {
        await request4("saveLine", { moves, side: $("#repSide").value, note: $("#repNote").value });
        if (nav === navigation) {
          await openingPage(moves);
          message("Linha guardada no repertório.");
        }
      };
  } finally {
    busy = false;
  }
}

function showFiches(ids, epoch) {
  const target = $("#fiches");
  if (!ids.length) return;
  const reveal = button(
    "Revelar fichas para estudo",
    async () => {
      const data = await request4("fiches", { ids });
      if (epoch !== searchEpoch || !$("#libraryModal").open) return;
      target.replaceChildren(button("Ocultar fichas", () => showFiches(ids, epoch), "text"));
      for (const row of data) {
        const t = row.tags,
          item = document.createElement("section");
        item.className = "catalogEntry";
        item.innerHTML = `<b>#${row.id} · ${esc(t.White || "?")} × ${esc(t.Black || "?")}</b><small>${[t.Date, t.Opening, t.Result].filter(Boolean).map(esc).join(" · ")}</small>`;
        const actions = document.createElement("div");
        actions.className = "mini4";
        actions.append(
          button(
            "Reproduzir",
            async () => {
              if (dash.attempt && !dash.attempt.result)
                return message("Conclua o problema antes de entrar na análise.");
              $("#libraryModal").close();
              clearTimeout(poll);
              await openStudy(startFen, null, row.moves);
              if (game?.aux === "study" && study?.all.join() === row.moves.join()) autoReplay();
            },
            "text",
          ),
          button(
            "Context Espelho",
            () => {
              $("#libraryModal").close();
              openSetup("mirror");
              if (plan.mode === "mirror") plan.imported = row.id;
            },
            "text",
          ),
          button(
            "PGN",
            async () =>
              download((await request4("exportGame", { id: row.id })).pgn, "biblioteca-" + row.id + ".pgn"),
            "text",
          ),
        );
        item.append(actions);
        target.append(item);
      }
    },
    "text",
  );
  target.replaceChildren(reveal);
}
let replayTimer = 0;
function stopReplay() {
  if (replayTimer && game?.aux === "study") {
    studyEpoch++;
    busy = false;
    mainMotion.cancel("replay-stop");
    renderBoard();
  }
  clearTimeout(replayTimer);
  replayTimer = 0;
  const b = $("#autoReplay");
  if (b) b.textContent = "Reproduzir";
}
function autoReplay() {
  if (replayTimer) return stopReplay();
  if (editing || !study?.all.length || busy || game?.aux !== "study") return;
  const next = () => {
    const current = study;
    const at = study.index === study.all.length ? 0 : study.index + 1;
    const b = $("#autoReplay");
    if (!b) return stopReplay();
    b.textContent = "Pausar";
    replayTimer = setTimeout(() => {
      if (game?.aux !== "study" || current !== study || busy || editing || !$("#autoReplay"))
        return stopReplay();
      const rec = current.records[at - 1];
      if (!rec) return stopReplay();
      const fen = rec.fen;
      // A busca de lances legais mantém o mesmo caminho usado pela navegação manual.
      studyJump(at)
        .then(() => mainMotion.wait())
        .then(() => {
          if (!replayTimer || game?.aux !== "study" || study.fen !== fen || at >= study.all.length)
            return stopReplay();
          next();
        })
        .catch((err) => {
          stopReplay();
          message(err.message);
        });
    }, 1050);
  };
  if (study.index === study.all.length) studyJump(0).then(next);
  else next();
}
document.addEventListener(
  "pointerdown",
  (e) => {
    if (!e.target.closest("#autoReplay")) stopReplay();
  },
  true,
);
document.addEventListener(
  "keydown",
  (e) => {
    if (e.target.id !== "autoReplay") stopReplay();
  },
  true,
);
