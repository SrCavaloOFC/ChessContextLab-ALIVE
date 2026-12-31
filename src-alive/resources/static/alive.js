"use strict";
const routes5 = {
  journey: ["Journey", journey5],
  rivals: ["Rivals", rivals5],
  arena: ["Arena", arena5],
  universe: ["Universe", universe5],
  blind: ["Blind", blind5],
  notebook: ["Estudos", notebook5],
};
const tied5 = (nav) => nav === navigation && !$("#portal").hidden;
const short5 = (t) => new Date(typeof t === "number" ? t * 1000 : t).toLocaleDateString("pt-BR");
const score5 = (r) => r.wins + " V · " + r.draws + " E · " + r.losses + " D";
function stopScene5() {
  if (ambient5) {
    ambience5("none");
    $("#soundscape").value = "none";
  }
}
let flipbook5, tick5, cupTick5, chosenCup5, chosenRival5;
function clean5() {
  clearInterval(flipbook5);
  clearInterval(tick5);
  clearTimeout(cupTick5);
  stopScene5();
}
function hub5() {
  return `<div class="hub5">${Object.entries(routes5)
    .map(([k, [name]]) => linkTo(k, k === "journey" ? "Jornada" : name, null, k === scene ? "soft" : "text"))
    .join("")}</div>`;
}
function home5() {
  if (dash.active) return "";
  const r = dash.rival5;
  return `<section class="panel flow5"><div id="spot5"><div class="kicker">ARQUIVO</div>${linkTo("universe", "Ver clássicos", "books", "text")}</div><div class="rival5">${avatar(r?.bot ?? 0)}<div><div class="kicker">${r ? "SEU RIVAL" : "RIVALS"}</div><b>${r ? esc(dash.bots[r.bot].name) : "Escolha um rival"}</b><small>${r ? score5(r) : "Comece uma série local"}</small>${linkTo("rivals", "Ver confrontos", "next", "text")}</div></div><div><div class="kicker">JORNADA</div><b>${dash.stats.weak ? "Pratique " + esc(dash.themes[dash.stats.weak]) : dash.recent.length ? "Reveja suas decisões" : "Conheça a Academia"}</b>${linkTo("journey", "Minha jornada", "next", "text")}</div></section><div class="quick5">${linkTo("arena", dash.cup5 ? amount(dash.cup5, "competição em curso", "competições em curso") : "Arena", "award", "text")}${linkTo("blind", "Treinar percepção", "eye", "text")}${linkTo("notebook", "Estudos", "books", "text")}</div>`;
}
function miniature5(fen) {
  const m = parseFen(fen);
  return Array.from({ length: 64 }, (_, i) => {
    const p = m[files[i % 8] + (8 - (i >> 3))];
    return `<i style="${BoardSkins.cellStyle(pref.squares,i)}">${p ? piece(p) : ""}</i>`;
  }).join("");
}
const pair5 = (t) => esc(t.White || "?") + " × " + esc(t.Black || "?");
async function spot5() {
  const el = $("#spot5");
  if (!el) return;
  const nav = navigation;
  let r;
  try { r = await request4("spot"); }
  catch (e) {
    if (tied5(nav) && el.isConnected) message(e.message);
    return;
  }
  if (!r || !el.isConnected || !tied5(nav)) return;
  let index = 0,
    paused = !speed() || pref.motionStyle !== "full";
  el.innerHTML = `<button class="miniBoard5" aria-label="Pausar ou reproduzir o destaque" title="Pausar ou reproduzir">${miniature5(r.frames[0])}</button><div><div class="kicker">CLÁSSICO · ${esc(r.tags.Date?.slice(0, 4))}</div><b>${pair5(r.tags)}</b>${linkTo("universe", "Explorar", "next", "text")}</div>`;
  const m = el.firstElementChild;
  function setPaused() {
    m.setAttribute("aria-pressed", String(!paused));
    clearInterval(flipbook5);
    if (!paused)
      flipbook5 = setInterval(() => {
        if (!el.isConnected || $("#portal").hidden) return clearInterval(flipbook5);
        if (
          !document.hidden &&
          !$("dialog[open]") &&
          m.getBoundingClientRect().bottom > 0 &&
          m.getBoundingClientRect().top < innerHeight
        )
          m.innerHTML = miniature5(r.frames[++index % r.frames.length]);
      }, 2300);
  }
  m.onclick = () => {
    paused = !paused;
    setPaused();
  };
  setPaused();
}
function scheduleLabel5(d) {
  return d.state === "done"
    ? "Concluído"
    : d.due * 1000 <= Date.now()
      ? "Disponível"
      : "Rever em " + short5(d.due);
}
function schedule5(d) {
  return `<select class="delay5" aria-label="Agendar exercício ${d.id}" data-delay="${d.id}">${selectList({ "": "Ajustar revisão…", now: "Reativar agora", later: "Amanhã", week: "Daqui a 7 dias", done: "Concluir" }, "")}</select>`;
}
async function journey5() {
  const nav = navigation,
    d = await request4("journey");
  if (nav !== navigation) return;
  const row = (i) =>
    `<button data-node="${i}"><b>${esc(d.nodes[i].name)}</b><small>${d.nodes[i].status}</small></button>`;
  panel(
    "Context Journey",
    "Seu mapa de treino. Selecione uma habilidade para conferir as evidências.",
    hub5() +
      `<section class="panel map5"><div><div class="kicker">HABILIDADES · ACESSO LIVRE</div><div class="tree5">${[[0], [1, 2, 6], [3, 4, 7], [5, 9, 8]].map((level) => "<div>" + level.map(row).join("") + "</div>").join("")}</div><small>As ligações sugerem caminhos de estudo. Todas as áreas ficam abertas.</small></div><div id="node5"></div></section>` + MindCurriculum.journeySection(d.mind),
    linkTo("coach", d.due ? "Rever exercícios" : "Context Coach", "award"),
  );
  function chooseNode(i) {
    const x = d.nodes[i];
    $$("[data-node]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.node === i)));
    const list = x.examples
      .map(
        (e) =>
          `<div class="line4"><span>${e.game ? `<button class="text" data-game="${esc(e.game)}">${esc(e.label)}</button>` : esc(e.label)}<small>${short5(e.stamp)}</small></span>${e.ok ? "Atingido" : "Praticar"}</div>`,
      )
      .join("");
    $("#node5").innerHTML =
      `<div class="kicker">${i === d.focus ? "FOCO SUGERIDO" : "MINHA JORNADA"}</div><h2>${x.name}</h2><p>${x.why}</p><strong class="large">${x.yes} <small>de ${x.n}</small></strong><p>${x.status} · ${x.sample}</p><p>30 dias · ${x.periods[0].join(" / ")}<br>30 anteriores · ${x.periods[1].join(" / ")}</p>${x.theme ? `<button class="primary" data-theme="${x.theme}">Treinar ${x.name.toLowerCase()}</button>` : linkTo(x.target, "Continuar", "play", "primary")}<div class="history5">${list}</div><details><summary>Como interpretamos os dados</summary><p>Começamos pelos fundamentos. Depois, priorizamos áreas com menos da metade de êxitos em pelo menos cinco tentativas nos últimos 30 dias. Em seguida usamos o menor índice entre as áreas praticadas, com um acerto e uma falha de ajuste para suavizar amostras pequenas. Consolidação exige dez registros e 75% de êxito. O mapa não mede Elo.</p></details>`;
  }
  for (const b of $$("[data-node]")) b.onclick = () => chooseNode(+b.dataset.node);
  chooseNode(d.focus);
  window.dispatchEvent(new Event("mind:journey"));
}
const botOptions5 = () => Object.fromEntries(dash.bots.map((b) => [b.id, b.name + " · " + b.level]));
async function rivals5() {
  const nav = navigation,
    bot = chosenRival5 ?? dash.rival5?.bot ?? 0;
  chosenRival5 = null;
  const d = await request4("rival", { bot });
  if (nav !== navigation) return;
  const b = dash.bots[bot];
  const entry = (g, label) =>
    g
      ? `<button class="entry" data-game="${esc(g.id)}"><span><b>${label || { win: "Vitória", draw: "Empate", loss: "Derrota" }[g.result]}</b><small>${short5(g.stamp)} · ${g.n} meios-lances${g.accuracy == null ? "" : " · " + g.accuracy + "% de precisão"}</small></span>${icon("next")}</button>`
      : "";
  panel(
    "Context Rivals",
    "O histórico conta partidas com resultado contra o perfil escolhido.",
    hub5() +
      `<div class="dashGrid"><div class="panel card"><div class="portrait5">${avatar(bot)}<div><div class="kicker">${esc(b.temper)}</div><h2>${esc(b.name)}</h2><b>${esc(b.style)}</b></div></div><p>${esc(b.description)}</p><h2>${score5(d)}</h2><p>Maiores sequências · ${d.streak} vitórias e ${d.down} derrotas</p><div class="mini4"><button data-bot="${bot}" class="primary">Jogar</button><button id="fav5" class="soft">${pref.rival5 === bot ? "Desafixar" : "Fixar rival"}</button>${linkTo("arena", "Criar série", "award", "text")}</div><p>${entry(d.first, "Primeiro encontro")}${entry(d.firstWin, "Primeira vitória")}${entry(d.longest, "Partida mais longa")}${entry(d.best, "Maior precisão")}</p></div>${tile("Últimos confrontos", d.recent.map((g) => entry(g)).join("") || "<p>Nenhum resultado até aqui. Encerrar manualmente deixa o placar intacto.</p>")}</div>`,
    optionField("Adversário", "rivalList5", botOptions5(), bot),
  );
  $("#rivalList5").onchange = () => {
    chosenRival5 = +$("#rivalList5").value;
    go("rivals");
  };
  $("#fav5").onclick = async () => {
    await savePrefs({ rival5: pref.rival5 === bot ? -1 : bot });
    if (nav === navigation) {
      chosenRival5 = bot;
      go("rivals");
    }
  };
  $(".mini4 [data-go=arena]").onclick = () => {
    chosenRival5 = bot;
    chosenCup5 = "new";
  };
}
const arenaCall5 = (op, id, more = {}) => request4("arena", { op, id, ...more });
async function arena5() {
  const nav = navigation,
    all = await arenaCall5("list");
  if (nav !== navigation) return;
  const selected =
    chosenCup5 === "new"
      ? null
      : all.find((c) => c.id === chosenCup5) || all.find((c) => !c.champions.length) || all[0];
  chosenCup5 = null;
  panel(
    "Context Arena",
    "Competições salvas neste computador. Uma vitória vale um ponto, um empate vale meio.",
    hub5() +
      `${seasons5(all)}<div class="arena5"><div class="panel card" id="cup5"></div><div><button id="newCup5" class="soft wide">${icon("plus")} Nova competição</button>${all.map((c) => `<button class="entry" data-cup="${c.id}"><span><b>${esc(c.name)}</b><small>${short5(c.stamp)} · ${esc(c.season)} ${c.champions.length ? "Concluída" : c.running ? "Jogando" : "Em andamento"}</small></span>${icon("next")}</button>`).join("")}</div></div>`,
  );
  function setup() {
    const el = $("#cup5"),
      opt = botOptions5();
    chosenCup5 = null;
    clearTimeout(cupTick5);
    el.innerHTML = `<h2>Formato da competição</h2><div class="pair">${input4("cupName5", "Nome", 'maxlength="60" placeholder="Copa Context"')}${optionField("Formato", "format5", { series: "Série · 4 partidas", group: "Todos contra todos · 4 participantes" }, "series")}</div><div class="pair">${optionField("Primeiro rival", "a5", opt, chosenRival5 ?? dash.rival5?.bot ?? 0)}${optionField("Seu relógio", "time5", { "0+0": "Livre", "3+2": "3 + 2", "10+0": "10 min", "30+0": "30 min", "60+30": "60 + 30" }, "0+0")}</div><div hidden class="pair" id="others5">${optionField("Segundo rival", "b5", opt, 1)}${optionField("Terceiro rival", "c5", opt, 2)}</div><div class="pair">${optionField("Temporada opcional", "season5", { none: "Independente", week: "Semana atual", month: "Mês atual", custom: "Circuito personalizado" }, "none")}<label hidden id="circuit5">Nome do circuito<input maxlength="48" id="seasonName5"></label></div><p>Cores definidas pela tabela. Partidas entre bots usam busca de até 80 ms por lance nos perfis comuns. Você pode pausar e retomar. Empates em pontos dividem o título.</p><button id="create5" class="primary">Criar competição</button>`;
    chosenRival5 = null;
    $("#season5").onchange = () => ($("#circuit5").hidden = $("#season5").value !== "custom");
    $("#format5").onchange = () => ($("#others5").hidden = $("#format5").value === "series");
    $("#create5").onclick = async (ev) => {
      const b = ev.currentTarget;
      b.disabled = true;
      try {
        const c = await arenaCall5("create", null, {
          bots: ($("#others5").hidden ? ["a"] : ["a", "b", "c"]).map((id) => +$("#" + id + "5").value),
          season: $("#season5").value,
          seasonName: $("#seasonName5").value,
          name: $("#cupName5").value,
          clock: $("#time5").value,
        });
        if (tied5(nav)) {
          tone("arena");
          chosenCup5 = c.id;
          go("arena");
        }
      } finally {
        b.disabled = false;
      }
    };
  }
  function draw(c) {
    chosenCup5 = c.id;
    clearTimeout(cupTick5);
    const i = c.games.findIndex((m) => !m.result),
      m = c.games[i],
      root = $("#cup5");
    root.innerHTML = `<div class="kicker">${esc(c.season)} ${m ? "RODADA " + m.round : "RESULTADO"} · ${c.clock === "0+0" ? "LIVRE" : c.clock}</div><h2>${esc(c.name)}</h2><table><thead><tr><th>Participante</th><th>J</th><th>V</th><th>E</th><th>Pts</th></tr></thead><tbody>${c.table.map((p) => `<tr><td>${esc(p.label)}${p.id === -1 && p.label !== "Você" ? " · você" : ""}</td><td>${p.played}</td><td>${p.wins}</td><td>${p.draws}</td><td><b>${p.points.toLocaleString("pt-BR")}</b></td></tr>`).join("")}</tbody></table>${m ? `<p>${esc(m.white)} × ${esc(m.black)} · <span id="cupN5">${m.n}</span> meios-lances</p><button class="primary" id="nextCup5">${m.player ? "Jogar rodada" : c.running ? "Pausar confronto" : "Executar confronto"}</button><p>${m.player ? "Sem desfazer ou reiniciar. Encerrar sem resultado mantém a rodada pendente." : "As duas cores fazem lances reais. O confronto entra na fila local."}</p>` : `<h3>Primeiro lugar · ${esc(c.champions.join(", "))}</h3>`}${c.error ? "<p>" + esc(c.error) + "</p>" : ""}<div class="matches5">${c.games.map((g, k) => `<div class="line4"><span>${g.round} · ${esc(g.white)} × ${esc(g.black)}<small>${g.result || "Pendente"}</small></span>${g.result ? `<div><button class="text" data-match="${k}">Rever</button><button class="text" data-pgn="${k}">PGN</button></div>` : ""}</div>`).join("")}</div>`;
    const valid = () => tied5(nav) && chosenCup5 === c.id;
    async function refresh(op = "view") {
      const d = await arenaCall5(op, c.id);
      if (!valid()) return;
      if (op === "view" && d.running && !d.games[i].result) {
        $("#cupN5").textContent = d.games[i].n;
        cupTick5 = setTimeout(() => refresh(), 700);
      } else draw(d);
    }
    if (
      c.champions.length &&
      c.table.some((p) => p.id === -1 && p.points === c.table[0].points) &&
      !sessionStorage.getItem("title" + c.id)
    ) {
      sessionStorage.setItem("title" + c.id, "1");
      tone("champion");
    }
    if (c.running) cupTick5 = setTimeout(() => refresh(), 700);
    if (m)
      $("#nextCup5").onclick = async (ev) => {
        const b = ev.currentTarget;
        b.disabled = true;
        clearTimeout(cupTick5);
        try {
          if (m.player) await act("start", { mode: "bot", cup: c.id, roundID: i });
          else await refresh(c.running ? "pause" : "run");
        } finally {
          b.disabled = false;
        }
      };
    for (const b of root.querySelectorAll("[data-match],[data-pgn]"))
      b.onclick = async () => {
        const index = +(b.dataset.match ?? b.dataset.pgn),
          g = c.games[index];
        if (g.game && b.dataset.match) return show(await api("state?id=" + g.game));
        const t = await arenaCall5("pgn", c.id, { index });
        if (!valid()) return;
        if (b.dataset.pgn) return download(t.pgn, "arena-" + (index + 1) + ".pgn");
        await openStudy(startFen, null, t.moves);
      };
  }
  $("#newCup5").onclick = setup;
  for (const b of $$("[data-cup]"))
    b.onclick = () => {
      chosenCup5 = b.dataset.cup;
      go("arena");
    };
  selected ? draw(selected) : setup();
}

const historic5 = {
  "The Immortal Game": [
    "Gambito e desenvolvimento",
    "Acompanhe as duas torres brancas. Antes de cada captura das negras, conte quantas peças ainda ajudam o rei em e8.",
  ],
  "The Opera Game": [
    "Peças ativas",
    "Compare as peças desenvolvidas depois de 8.Cc3. Observe como Morphy abre a coluna d e usa a diagonal a3–f8.",
  ],
  "Third Rosenwald Trophy - Game of the Century": [
    "Iniciativa com as negras",
    "Pare depois de 17.Rf1. Localize a dama preta e procure respostas com tempo antes de decidir como salvá-la.",
  ],
  "Hoogovens - Kasparov's Immortal": [
    "O rei exposto",
    "Antes do 24º lance das brancas, trace a rota da torre da coluna d. Depois siga as casas de fuga do rei preto.",
  ],
};
const bios5 = {
  "Adolf Anderssen": [
    "Adolf_Anderssen",
    "Mestre alemão. Venceu os torneios internacionais de Londres de 1851 e 1862.",
  ],
  "Paul Morphy": [
    "Paul_Morphy",
    "Enxadrista norte-americano de Nova Orleans. Sua breve carreira competitiva se concentrou no fim da década de 1850.",
  ],
  "Robert James Fischer": [
    "Bobby_Fischer",
    "Bobby Fischer foi o 11º campeão mundial. Tinha 13 anos quando enfrentou Donald Byrne na partida deste acervo.",
  ],
  "Donald Byrne": [
    "Donald_Byrne",
    "Professor universitário e mestre internacional dos Estados Unidos, também representou o país em Olimpíadas de Xadrez.",
  ],
  "Lionel Kieseritzky": [
    "Lionel_Kieseritzky",
    "Mestre germano-báltico radicado em Paris. Jogou com as negras na partida conhecida como Imortal.",
  ],
  "Garry Kasparov": [
    "Garry_Kasparov",
    "Conquistou o título mundial em 1985. Continuou como campeão da linhagem clássica de 1993 a 2000.",
  ],
  "Veselin Topalov": [
    "Veselin_Topalov",
    "Grande mestre búlgaro e campeão mundial da FIDE em 2005. Jogou com as negras em Wijk aan Zee em 1999 contra Kasparov.",
  ],
};
function profile5(name, list, era) {
  const bio = Object.hasOwn(bios5, name) ? bios5[name] : null;
  const stats = new Map();
  for (const r of list) {
    const k = r.tags.Opening || "Sem abertura identificada";
    stats.set(k, (stats.get(k) || 0) + 1);
  }
  const period =
    era === "early"
      ? "No século XIX, o gambito e a mobilização rápida das peças oferecem duas maneiras de estudar a iniciativa."
      : "Nos dois clássicos do século XX, a dama ou uma torre ficam em risco. Investigue o que cada jogador obtém em troca.";
  return `<aside class="author5"><div class="kicker">${esc(name || "GUIA DE LEITURA")}</div><p>${bio ? esc(bio[1]) : era === "all" ? "Selecione um jogador para consultar seu recorte. Os desafios reconstroem escolhas históricas. Outras jogadas podem ser boas." : period}</p>${bio ? `<small>Fonte biográfica · en.wikipedia.org/wiki/${bio[0]}</small>` : ""}${
    name
      ? `<p>Na seleção · ${[...stats]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([k, n]) => esc(k) + " (" + n + ")")
          .join(", ")}</p><small>O recorte não caracteriza todo o estilo do jogador.</small>`
      : ""
  }</aside>`;
}
async function universe5() {
  const nav = navigation,
    rows = await request4("universe");
  if (nav !== navigation) return;
  const people = [...new Set(rows.flatMap((r) => [r.tags.White, r.tags.Black]))].filter(Boolean).sort();
  panel(
    "Context Universe",
    "Do arquivo local · até 100 partidas anteriores a 2000, em ordem cronológica.",
    hub5() +
      `<div class="pair">${optionField("Período", "era5", { all: "Todos", early: "Até 1900", late: "1901 a 1999" }, "all")}${optionField("Jogador ou dupla", "person5", { "": "Todos", ...Object.fromEntries(people.map((p) => [p, p])) }, "")}</div><section class="panel card" id="catalog5"></section>`,
    linkTo("library", "Biblioteca", "books"),
  );
  const draw = () => {
    const name = $("#person5").value,
      era = $("#era5").value;
    const filtered = rows.filter(
      (r) =>
        (!name || [r.tags.White, r.tags.Black].includes(name)) &&
        (era === "all" || era === (+r.tags.Date?.slice(0, 4) <= 1900 ? "early" : "late")),
    );
    const el = $("#catalog5");
    el.innerHTML = filtered.length
      ? profile5(name, filtered, era) +
        `<div class="kicker">${esc(name || "LINHA DO TEMPO")} · ${countText(filtered.length)}</div>` +
        filtered
          .map((r) => {
            const t = r.tags,
              guide = Object.hasOwn(historic5, t.Event)
                ? historic5[t.Event]
                : [t.Opening, "Pause antes de cada troca e estime o saldo de material."];
            return `<article class="period5"><strong>${esc(t.Date?.slice(0, 4))}</strong><div><small>${esc(t.Site)} · ${esc(t.Event)}</small><h2>${pair5(t)}</h2><p>${esc(guide[0])} · ${esc(guide[1])}</p><details><summary>Ficha e fonte</summary><p>${esc([t.Date, t.Opening, t.Result].filter(Boolean).join(" · "))}</p><small>${esc(t.Source || "PGN local")} · #${r.id}</small></details></div><div><button class="soft" data-study5="${r.id}">Estudar</button>${Object.hasOwn(historic5, t.Event) ? `<button class="text" data-lesson5="${8 + Object.keys(historic5).indexOf(t.Event)}">Desafio</button>` : ""}<button class="text" data-context5="${r.id}">Jogar Context</button></div></article>`;
          })
          .join("")
      : "Nenhuma partida neste recorte.";
    for (const b of $$("[data-lesson5]")) b.onclick = () => lessonPage(+b.dataset.lesson5);
    for (const b of $$("[data-study5]"))
      b.onclick = () => {
        tone("discover");
        openStudy(startFen, null, rows.find((r) => r.id === +b.dataset.study5).moves);
      };
    for (const b of $$("[data-context5]"))
      b.onclick = () => {
        pool = { game_id: +b.dataset.context5, filters: {} };
        updatePool();
        openSetup("context");
      };
  };
  $("#era5").onchange = $("#person5").onchange = draw;
  draw();
}
async function notebook5() {
  const nav = navigation,
    notes = await request4("notes");
  if (nav !== navigation) return;
  panel(
    "Estudos",
    "Últimos 100 estudos deste perfil. Abra uma linha para explorar uma alternativa.",
    hub5() +
      `<section class="panel card">${notes.map((n, i) => `<button class="entry" data-study-note="${i}" data-study-id="${n.id}"><span><b>${esc(n.name)}</b><small>${short5(n.stamp)} · ${n.line.length} meios-lances · ${n.marks.length} marcações</small><p>${esc(n.note)}</p></span>${icon("next")}</button>`).join("") || "<p>Abra o laboratório, explore uma posição e escolha Guardar estudo. Suas setas e comentários ficam junto da linha.</p>"}</section>`,
    linkTo("analysis", "Novo estudo", "plus", "primary"),
  );
  for (const b of $$("[data-study-note]"))
    b.onclick = async () => {
      const n = notes[+b.dataset.studyNote];
      await openStudy(n.fen, null, n.line);
      if (nav !== navigation || game?.aux !== "study") return;
      await studyJump(n.line.length);
      if (nav !== navigation || game?.aux !== "study") return;
      marks = n.marks;
      paintMarks();
      $("#nameStudy5").value = n.name;
      $("#commentStudy5").value = n.note;
      const el = document.createElement("p");
      el.textContent = n.note;
      $(".studio h2").parentElement.after(el);
    };
}
function book5(s) {
  $(".studio").insertAdjacentHTML(
    "beforeend",
    `<details><summary>Guardar estudo</summary>${input4("nameStudy5", "Título", 'maxlength="64"')}<textarea id="commentStudy5" aria-label="Comentário do estudo" maxlength="1500" placeholder="O que deseja lembrar?"></textarea><p>Salva a linha até a posição atual e suas marcações.</p><button id="saveStudy5" class="soft">Salvar estudo</button>${linkTo("notebook", "Meus estudos", "books", "text")}</details>`,
  );
  $("#saveStudy5").onclick = async (ev) => {
    const b = ev.currentTarget;
    b.disabled = true;
    try {
      await request4("newNote", {
        name: $("#nameStudy5").value,
        note: $("#commentStudy5").value,
        fen: s.initial,
        line: s.all.slice(0, s.index),
        marks,
      });
      message("Estudo salvo no seu perfil.");
    } finally {
      b.disabled = false;
    }
  };
}
function modal5(title, body) {
  const el = document.createElement("dialog");
  el.className = "sheet5";
  el.setAttribute("aria-label", title);
  el.innerHTML = `<div class="row"><h2>${esc(title)}</h2><button class="icon" aria-label="Fechar">${icon("close")}</button></div>${body}`;
  el.querySelector("button").onclick = () => el.close();
  el.addEventListener(
    "close",
    () => {
      if (el.contains($("#toast"))) document.body.append($("#toast"));
      el.remove();
    },
    { once: true },
  );
  document.body.append(el);
  el.showModal();
  return el;
}
function result5(g, out, el) {
  el.append(button("Context Studio", () => studio5(game, ply), "text"));
  if (!g.chess960 && g.history.length) el.append(button("Multiverse", () => tree5(game), "text"));
  if (g.mask)
    out.insertAdjacentHTML(
      "beforeend",
      `<p>Às cegas · ${g.aids ? amount(g.aids, "ajuda", "ajudas") : "sem ajuda"} · resultados separados</p>`,
    );
  if (g.cup)
    el.append(
      button(
        "Tabela da Arena",
        () => {
          chosenCup5 = g.cup;
          go("arena");
        },
        "soft",
      ),
    );
  if (g.duel5)
    el.append(
      button(
        "Rivals · " + score5(g.duel5),
        () => {
          chosenRival5 = g.bot;
          go("rivals");
        },
        "text",
      ),
    );
  if (g.reveal5?.length) {
    let common = 0;
    while (common < g.history.length && g.history[common].uci === g.reveal5[common]) common++;
    const both = common < Math.min(g.reveal5.length, g.history.length);
    const text = both
      ? "Primeiro desvio no meio-lance " +
        (common + 1) +
        " · " +
        g.history[common].san +
        " no treino, " +
        g.reveal5[common] +
        " na origem."
      : amount(common, "meio-lance em comum", "meios-lances em comum") + ".";
    const p = document.createElement("p");
    p.textContent = text;
    p.append(
      button(
        "Estudar original",
        async () => {
          await openStudy(g.initial, game, g.reveal5);
          if (game?.aux === "study") await studyJump(common);
        },
        "text",
      ),
    );
    out.append(p);
  }
  if (g.comparison5) {
    out.insertAdjacentHTML("beforeend", '<div id="compare5"></div>');
    compare5(g);
  }
}
function compare5(g) {
  const el = $("#compare5"),
    c = g.comparison5;
  if (!c || !el) return;
  function row(name, entry) {
    return `<p>${name} · ${esc(entry.san || "sem lance")} · ${esc(entry.result)}<small>${entry.label ? esc([entry.before + " → " + entry.after, entry.label, entry.loss != null ? entry.loss + " cp" : null, entry.depth ? "prof. " + entry.depth : null].filter(Boolean).join(" · ")) : "Análise ausente para este lance"}</small></p>`;
  }
  el.innerHTML = `<b>Multiverse · ponto de partida ${c.ply}</b>${row("Original", c.old)}${row("Alternativa", c.new)}<button class="text" data-game="${esc(c.parent)}">Voltar à origem</button>`;
}
async function tree5(g) {
  const rows = await request4("tree", { id: g.id });
  if (game?.id !== g.id) return;
  const active = rows.find((r) => r.id === g.id),
    v = Math.max(1, Math.min(ply || 1, g.history.length));
  const sel = Object.fromEntries(g.history.map((h, i) => [i + 1, i + 1 + " · antes de " + h.san]));
  const modal = modal5(
    "Context Multiverse",
    `<p>Volte ao instante anterior a um lance. Você assume a cor da vez e joga uma alternativa contra o Stockfish. A partida de origem permanece intacta.</p><div class="row">${optionField("Meio-lance", "fork5", sel, v)}<button id="branch5" class="primary">Jogar alternativa</button></div><div id="lines5"></div>${active.parent ? `<details><summary>Editar esta linha</summary>${input4("title5", "Nome", 'maxlength="55" value="' + esc(active.name) + '"')}<textarea aria-label="Comentário da linha" id="note5" maxlength="1000">${esc(active.note)}</textarea><label class="checkPref"><input id="star5" type="checkbox" ${active.star ? "checked" : ""}> Favorita</label><button id="update5" class="soft">Salvar linha</button></details>` : ""}<button id="rav5" class="soft">Exportar PGN com variantes</button>`,
  );
  const descend = (parent, n) =>
    rows
      .filter((r) => r.parent === parent)
      .map(
        (r) =>
          `<button style="padding-left:${Math.min(n, 6) * 15 + 8}px" data-line5="${r.id}" class="entry ${r.id === g.id ? "chosen" : ""}"><span><b>${n ? "↳ " + r.ply + " · " : ""}${r.star ? "★ " : ""}${esc(r.name || "Alternativa")}</b><small>${esc(r.first || "Sem lance")} · ${esc(r.result)} · ${short5(r.stamp)} · ${esc(r.note)}</small></span>${icon("next")}</button>` +
          descend(r.id, n + 1),
      )
      .join("");
  $("#lines5").innerHTML = descend(null, 0);
  for (const b of $$("[data-line5]"))
    b.onclick = async () => {
      modal.close();
      show(await api("state?id=" + b.dataset.line5));
    };
  $("#branch5").onclick = () => {
    const fork = +$("#fork5").value;
    modal.close();
    act("start", { mode: "branch", parent: g.id, fork });
  };
  if ($("#update5"))
    $("#update5").onclick = async () => {
      await request4("editBranch", {
        id: g.id,
        name: $("#title5").value,
        note: $("#note5").value,
        star: $("#star5").checked,
      });
      if (modal.open) {
        modal.close();
        modal.remove();
        tree5(g);
      }
    };
  $("#rav5").onclick = async () =>
    download((await request4("exportTree", { id: g.id })).pgn, "multiverse.pgn");
}
async function blind5() {
  const nav = navigation,
    stats = await request4("blindStats");
  if (nav !== navigation) return;
  const fog = `<div class="panel card"><h2>Jogar às cegas</h2><p>Enfrente um bot por notação. Você escolhe quais peças ficam visíveis e pode começar com uma FEN.</p>${linkTo("blindgame", "Configurar partida", "board", "primary")}${stats.map((s, i) => `<div class="line4"><span>${i ? "Com ajuda" : "Sem ajuda"}</span><b>${s.win} V · ${s.draw} E · ${s.loss} D · ${s.open} manuais</b></div>`).join("")}</div>`;

  panel(
    "Context Blind",
    "Observe, cubra o tabuleiro e recupere o que viu. Sem rating.",
    hub5() +
      `<div class="dashGrid"><section class="panel card">${[
        ["flash", "Visão relâmpago", "Veja uma posição e responda sobre material ou xeques."],
        ["memory", "Memória posicional", "Recoloque as peças de um final em um tabuleiro vazio."],
        ["reconstruct", "Sequência", "Leia os lances, guarde a posição e reconheça a última jogada."],
      ]
        .map(
          ([mode, t, p]) =>
            `<button data-blind="${mode}" class="entry"><span><b>${t}</b><small>${p}</small></span>${icon("play")}</button>`,
        )
        .join("")}</section>${fog}</div>`,
    optionField(
      "Tempo de observação",
      "seconds5",
      Object.fromEntries([3, 5, 10, 15, 30].map((t) => [t, t + " segundos"])),
      10,
    ),
  );
  for (const b of $$("[data-blind]")) b.onclick = () => observe5(b.dataset.blind, +$("#seconds5").value);
}
function allows5() {
  return game?.aux === "task" && task?.phase === "answer" && ["investigate", "memory"].includes(task.kind);
}
const fen5 = (set, color) =>
  Array.from({ length: 8 }, (_, r) =>
    [...files]
      .map((f) => set[f + (8 - r)] || "1")
      .join("")
      .replace(/1+/g, (s) => s.length),
  ).join("/") +
  " " +
  color +
  " - - 0 1";
board.addEventListener("click", (e) => {
  const sq = e.target.closest(".square")?.dataset.square;
  if (!sq || !allows5()) return;
  if (task.kind === "memory") {
    if (task.brush === "-") delete task.set[sq];
    else task.set[sq] = task.brush;
    game.initial = fen5(task.set, task.fen.split(" ")[1]);
  } else {
    const sym = prevSet[sq];
    if (!sym || sym.toLowerCase() === "k" || isWhite(sym) !== (game.side === "white"))
      return message("Marque apenas peças suas, exceto o rei.");
    task.picks = task.picks.includes(sq) ? task.picks.filter((s) => s !== sq) : [...task.picks, sq];
    $("#targets5").textContent = task.picks.join(" · ") || "Nenhuma casa marcada";
  }
  renderBoard();
});
async function investigate5(id, ply) {
  const nav = navigation,
    d = await request4("investigate", { id, ply });
  if (nav !== navigation) return;
  prepareTask(
    { ...d, phase: "answer", picks: [] },
    "Context Coach",
    `<div class="kicker">INVESTIGAÇÃO · ${d.fen.split(" ")[1] === "w" ? "BRANCAS" : "NEGRAS"}</div><h2>Quais peças suas estão atacadas e sem defesa?</h2><p>Marque todas, exceto o rei. Conte também o controle das peças cravadas. Se não encontrar nenhuma, confira sem marcar.</p><p id="targets5">Nenhuma casa marcada</p><button id="check5" class="primary">Conferir</button>${linkTo("coach", "Sair", "next", "text")}`,
  );
  $("#check5").onclick = () => answer5(task.picks);
}
async function observe5(kind, seconds) {
  const nav = navigation,
    d = await request4("blind", { kind });
  if (nav !== navigation) return;
  prepareTask(
    { ...d, phase: "watch", set: {}, brush: "K" },
    "Context Blind",
    `<div class="kicker">OBSERVE · ${esc(d.number)}</div><h2 id="time5">${seconds} s</h2><p>${d.line ? esc(d.line.join("  ")) : "Memorize as peças e suas casas."}</p><button id="hide5" class="soft">Estou pronto</button>`,
  );
  const t = task,
    end = performance.now() + seconds * 1000;
  clearInterval(tick5);
  function hide() {
    clearInterval(tick5);
    if (nav !== navigation || task !== t || game?.aux !== "task") return;
    t.phase = "answer";
    game.initial = fen5({}, t.fen.split(" ")[1]);
    clearMarks();
    renderBoard();
    const tools = `<div class="palette">${[..."KQRBNPkqrbnp-"].map((p) => `<button class="${p === "K" ? "chosen" : ""}" aria-label="${p === "-" ? "Apagar" : names[p.toLowerCase()] + (isWhite(p) ? " branco" : " preto")}" data-brush="${p}">${p === "-" ? icon("close") : piece(p)}</button>`).join("")}</div><button class="primary" id="check5">Conferir</button>`;
    $(".task4").innerHTML =
      `<h2>${esc(d.ask || "Reconstrua a posição")}</h2>${kind === "memory" ? tools : d.choices.map((x) => `<button class="soft" data-choice5="${esc(x)}">${esc(x)}</button>`).join(" ")}<div id="taskNote" role="status"></div>`;
    for (const b of $$("[data-brush]"))
      b.onclick = () => {
        $(".palette .chosen")?.classList.remove("chosen");
        b.classList.add("chosen");
        t.brush = b.dataset.brush;
      };
    for (const b of $$("[data-choice5]")) b.onclick = () => answer5(b.dataset.choice5);
    if ($("#check5")) $("#check5").onclick = () => answer5(task.set);
  }
  $("#hide5").onclick = hide;
  tick5 = setInterval(() => {
    if (nav !== navigation || task !== t || game?.aux !== "task") {
      clearInterval(tick5);
      return;
    }
    const n = Math.ceil((end - performance.now()) / 1000);
    if (n <= 0) hide();
    else $("#time5").textContent = n + " s";
  }, 180);
}
async function answer5(value) {
  const t = task,
    nav = navigation;
  if (t.phase !== "answer") return;
  t.phase = "checking";
  let r;
  try {
    r = await request4("answer", { value, token: t.token });
  } catch (e) {
    t.phase = "answer";
    throw e;
  }
  if (nav !== navigation || task !== t || game?.aux !== "task") return;
  t.phase = "done";
  game.initial = r.fen;
  renderBoard();
  const coach = t.kind === "investigate";
  $(".task4").innerHTML =
    `<div class="kicker">${r.ok ? "RESPOSTA CERTA" : "COMPARE COM A POSIÇÃO"}</div><h2>${esc(typeof r.answer === "string" ? r.answer : coach ? r.answer.join(", ") || "Nenhum alvo" : "Posição original")}</h2><p>${esc(r.why)}</p>${coach ? '<button class="primary" id="retry5">Tentar outro lance</button>' : linkTo("blind", "Novo desafio", "play", "primary")}${linkTo("journey", "Ver jornada", "study", "text")}${coach ? `<button class="text" data-game="${esc(t.game)}">Voltar à partida</button>` : ""}`;
  if (coach)
    $("#retry5").onclick = async (ev) => {
      const b = ev.currentTarget;
      b.disabled = true;
      try {
        const d = await request4("exercise", { id: t.game, ply: t.ply });
        if (task === t && nav === navigation) await decisionPage(d.id);
      } finally {
        b.disabled = false;
      }
    };
}

function seasons5(list) {
  const groups = new Map();
  for (const c of list) {
    if (!c.season) continue;
    const s = groups.get(c.season) || { plays: 0, complete: 0, titles: 0, score: 0, n: 0 };
    const user = c.table.find((p) => p.id === -1);
    s.plays++;
    s.complete += Number(!!c.champions.length);
    s.titles += Number(c.champions.length > 0 && user.points === c.table[0].points);
    s.score += user.points;
    s.n += user.played;
    groups.set(c.season, s);
  }
  if (!groups.size) return "";
  return `<details class="panel seasons5"><summary>Temporadas · ${groups.size}</summary><p>Até 100 competições mais recentes. A data agrupa as copas e você pode terminá-las quando quiser. Primeiros lugares compartilhados contam como título.</p>${[...groups].map(([k, s]) => `<div class="line4"><span>${esc(k)} · ${s.complete} de ${s.plays} concluídas</span><b>${s.titles} títulos · ${s.score.toLocaleString("pt-BR")} pontos em ${s.n} partidas</b></div>`).join("")}</details>`;
}
let revealUntil5 = 0,
  peekTimer5,
  blindId5;
function mask5() {
  if (live() && game.mask && performance.now() >= revealUntil5) {
    if (board.dataset.mask5 !== game.mask) {
      board.dataset.mask5 = game.mask;
      board.setAttribute("aria-hidden", "true");
    }
  } else if (board.dataset.mask5) {
    delete board.dataset.mask5;
    board.removeAttribute("aria-hidden");
  }
}
function fog5() {
  const active = live() && !!game.mask;
  $("#fog5").hidden = !active;
  if (!active || blindId5 !== game.id) {
    clearTimeout(peekTimer5);
    revealUntil5 = 0;
    blindId5 = game?.id;
    $("#san5").value = "";
    mask5();
  }
  if (!active) return;
  const locked = busy || game.pending || ply !== moves().length || !!game.error;
  $("#san5").disabled = $("#peek5").disabled = $("#fog5 .primary").disabled = locked;
  $("#help5").textContent =
    (game.aids ? amount(game.aids, "ajuda", "ajudas") : "Sem ajuda") +
    " · " +
    { all: "Peças ocultas", white: "Brancas ocultas", black: "Negras ocultas" }[game.mask];
}
$("#fog5").onsubmit = async (e) => {
  e.preventDefault();
  if (!live() || !game.mask || busy || game.pending) return;
  const input = $("#san5"),
    notation = input.value.trim();
  if (!notation) return;
  const count = moves().length;
  await act("move", { notation });
  if (moves().length > count) {
    input.value = "";
  } else input.select();
};
$("#peek5").onclick = async () => {
  const n = game.aids;
  await act("peek");
  if (!live() || !game.mask || game.aids === n) return;
  clearTimeout(peekTimer5);
  revealUntil5 = performance.now() + 3000;
  mask5();
  peekTimer5 = setTimeout(() => {
    revealUntil5 = 0;
    mask5();
  }, 3000);
};
enableScene5();
// Later deferred modules extend dashboard, preferences and navigation. Start
// only after all of them have executed, including on a warm-cache reload.
if (document.readyState === "complete") boot();
else document.addEventListener("DOMContentLoaded", boot, { once: true });
