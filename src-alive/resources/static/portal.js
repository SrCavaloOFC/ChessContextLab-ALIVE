"use strict";
let dash,
  scene = "home",
  plan = { mode: "context" },
  lastAwards,
  attempt,
  month = 0;
const modes = {
  blindgame: "Às cegas",
  branch: "Context Multiverse",
  odds: "Odds Chess",
  custom: "Posição livre",
  spaced: "Revisão espaçada",
  local: "Duas pessoas",
  chess960: "Chess960",
  real: "Context Real",
  defense: "Context Defesa",
  chaos: "Context Caos",
  turnaround: "Context Reviravolta",
  masters: "Context Mestres",
  mystery: "Context Mistério",
  mirror: "Context Espelho",
  context: "Context Original",
  reaction: "Context Reação",
  tactical: "Context Tático",
  bot: "Bots",
  engine: "Stockfish",
  ending: "Treino de finais",
  rated: "Competitivo",
  free: "Livre",
  daily: "Desafio diário",
  race: "Corrida tática",
  survival: "Sobrevivência",
  weak: "Treino de fraquezas",
};
const esc = (t) =>
  String(t ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const selectList = (data, value) =>
  Object.entries(data)
    .map(
      ([k, v]) =>
        `<option value="${esc(k)}" ${String(value) === String(k) ? "selected" : ""}>${esc(v)}</option>`,
    )
    .join("");
const optionField = (label, id, data, value) =>
  `<label>${label}<select id="${id}">${selectList(data, value)}</select></label>`;
function linkTo(route, text, ico, cls = "soft") {
  return `<button data-go="${route}" class="${cls}">${ico ? icon(ico) : ""}${esc(text)}</button>`;
}
function avatar(index = 0, mood = null) {
  const n = Number(index) % 32;
  const colors = ["#79dac4", "#ffc379", "#88baf8", "#d5a4ed", "#91d792", "#ffa99a", "#8fcdd7", "#f0d779"];
  const c = colors[n % 8],
    dark = "#182830";
  const head = [
    `<path d="M13 24L12 10L25 18Q32 14 39 18L52 10L51 24V41Q32 59 13 41Z"/>`,
    `<rect x="11" y="15" width="42" height="35" rx="14"/><circle cx="32" cy="10" r="4"/><path d="M32 10V17" stroke="${c}" stroke-width="3"/>`,
    `<path d="M8 19L24 21L32 9L40 21L56 19L49 42L32 52L15 42Z"/>`,
    `<path d="M12 19L32 10L52 19V41L32 53L12 41Z"/><path d="M6 25H12V39H6ZM52 25H58V39H52Z"/>`,
  ][Math.floor(n / 8)];
  const eyes = [
    `<circle cx="24" cy="32" r="3"/><circle cx="40" cy="32" r="3"/>`,
    `<path d="M21 30L28 33M36 33L43 30" fill="none" stroke="${c}" stroke-width="3"/>`,
    `<rect x="22" y="28" width="4" height="8" rx="2"/><rect x="38" y="28" width="4" height="8" rx="2"/>`,
    `<path d="M20 33Q24 26 28 33M36 33Q40 26 44 33" fill="none" stroke="${c}" stroke-width="3"/>`,
  ][mood ?? n % 4];
  return `<svg class="face" viewBox="0 0 64 64" fill="${c}" aria-hidden="true"><rect width="64" height="64" fill="${dark}" rx="17"/><circle cx="32" cy="32" r="31" opacity=".12"/>${head}<rect x="16" y="24" width="32" height="16" rx="8" fill="${dark}"/>${eyes}<path d="M28 44q4 ${n % 2 ? 3 : -1} 8 0" fill="none" stroke="${dark}" stroke-width="2"/></svg>`;
}
function download(data, name) {
  const el = document.createElement("a");
  el.download = name;
  el.href = URL.createObjectURL(new Blob([data], { type: "text/plain;charset=utf-8" }));
  el.click();
  setTimeout(() => URL.revokeObjectURL(el.href), 10000);
}
async function savePrefs(data) {
  const value = await api("prefs", data);
  pref = { ...defaults, ...value };
  dash.profile = value;
  applyPrefs();
}
let dashboardSequence5 = 0;
async function refreshDashboard(notify = false) {
  const ticket = ++dashboardSequence5;
  const prior = dash?.stats?.rate;
  const data = await api("dashboard");
  if (dash && ticket !== dashboardSequence5) return data;
  dash = data;
  $("#library").disabled = $("#history").disabled = !!data.active && !data.active.finished;
  pref = { ...defaults, ...dash.profile };
  applyPrefs();
  if (notify && prior != null && division(prior) !== division(data.stats.rate) && pref.notify)
    tone("division");
  const count = Object.keys(data.stats.awards).length;
  if (notify && pref.notify && lastAwards != null && count > lastAwards && !live()) {
    message("Nova conquista no seu perfil");
    tone("award");
  }
  lastAwards = count;
  return data;
}
function setNav(id) {
  clean5();
  scene = id;
  document.body.classList.remove("menuOpen");
  for (const b of $$("nav button")) {
    b.classList.toggle("active", b.id === id);
    if (b.id === id) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
  $("#crumb").textContent =
    $("#" + id)?.title || (routes5[id] ? "Context " + routes5[id][0] : modes[id] || "Treino");
}
function panel(title, subtitle, content, action = "") {
  if (typeof cancelStudySearch === "function") cancelStudySearch();
  if (typeof ContextMotionEngine !== "undefined") ContextMotionEngine.cancelAll("navigation");
  $("#portal").hidden = false;
  $("main").hidden = true;
  $("#meter").hidden = true;
  $("#portal").innerHTML =
    `<div class="heading"><div><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>${content}`;
  window.scrollTo(0, 0);
}
function tile(title, body, cls = "") {
  return `<section class="panel card ${cls}"><h2>${title}</h2>${body}</section>`;
}
function formatDate(day) {
  return new Date(day + "T12:00:00").toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}
const percent = (n, t) => (t ? Math.round((n * 100) / t) + "%" : "—");
function graph(series) {
  const lo = Math.min(1200, ...series) - 10,
    hi = Math.max(1200, ...series) + 10;
  const list = [1200, ...series],
    points = list
      .map((x, i) => [(i * 300) / Math.max(1, list.length - 1), 65 - (60 * (x - lo)) / (hi - lo)].join(","))
      .join(" ");
  return series.length
    ? `<svg class="spark" viewBox="0 0 300 70" preserveAspectRatio="none"><path d="M0 12H300M0 35H300M0 58H300" stroke="currentColor" opacity=".13"/><polygon points="0,70 ${points} 300,70" fill="var(--accent)" opacity=".09"/><polyline fill="none" stroke="var(--accent)" stroke-width="2" points="${points}"/></svg>`
    : '<p class="empty">Seu gráfico começa após a primeira tentativa competitiva.</p>';
}
function actions(list) {
  return `<div class="actionGrid">${list.map(([route, ico, title, desc]) => `<button class="panel choice" data-go="${route}"><span class="stamp">${icon(ico)}</span><span><b>${title}</b><small>${desc}</small></span>${icon("next")}</button>`).join("")}</div>`;
}
function latest() {
  return (
    dash.recent
      .map(
        (m) =>
          `<button class="entry" data-game="${m.id}"><span class="chip ${m.side}"></span><span><b>${esc(m.white)} × ${esc(m.black)}</b><small>${modes[m.mode] || "Context"} · ${esc(m.message)} · ${new Date(m.date).toLocaleDateString("pt-BR")}</small></span>${icon("next")}</button>`,
      )
      .join("") ||
    `<div class="empty quiet">${icon("history")}<p>Seus treinos concluídos aparecerão aqui.</p></div>`
  );
}
function modeSummary() {
  const s = dash.stats;
  return (
    Object.entries(s.games)
      .map(
        ([k, v]) =>
          `<div class="metricRow"><b>${modes[k]}</b><span>${v.win} V · ${v.draw} E · ${v.loss} D · ${v.open} manuais</span></div>`,
      )
      .join("") +
      Object.entries(s.tactics)
        .map(
          ([k, v]) =>
            `<div class="metricRow"><b>${modes[k]}</b><span>${v[0]} / ${v[1]} · ${percent(...v)}</span></div>`,
        )
        .join("") || "<p>Jogue uma partida ou resolva um problema para comparar as modalidades.</p>"
  );
}
function dailyCard() {
  const d = dash.today,
    completed = d in dash.stats.daily,
    date = new Date(d + "T12:00:00");
  return `<section class="panel dayCard"><div class="row"><span class="kicker">${icon("calendar")} DESAFIO DIÁRIO</span><b class="dateStamp">${date.getDate()} ${date.toLocaleDateString("pt-BR", { month: "short" }).toUpperCase()}</b></div>
 <h2>${completed ? "Desafio concluído" : "Encontre o melhor lance"}</h2><p>${completed ? "Tempo de solução " + dash.stats.daily[d].toLocaleString("pt-BR") + " s" : "Um problema novo a cada dia."}</p>
 <div class="row">${linkTo("today", completed ? "Revisar" : "Resolver", "", "soft")}<small>Próximo em <b id="nextDay"></b></small></div></section>`;
}
function metrics(items) {
  return `<div class="metrics">${items.map(([name, n, ico]) => `<div><small>${icon(ico)}${name}</small><strong>${n}</strong></div>`).join("")}</div>`;
}
function dashboard() {
  const s = dash.stats;
  const cont = dash.active ? "resume" : dash.attempt && !dash.attempt.result ? "resumePuzzle" : null;
  const due5 = dash.due5 || dash.due;
  const more = s.weak ? "Treine " + dash.themes[s.weak].toLowerCase() : "Resolva problemas mistos";
  panel(
    "Olá, " + esc(pref.name),
    formatDate(dash.today),
    `<div class="dashGrid"><section class="hero panel">
 <div class="kicker"><span class="dash"></span>CHESS CONTEXT</div>
 <h2>${cont ? "Continue seu treino" : due5 ? "Hora de revisar" : "Partida surpresa"}</h2><p>${cont ? "Retome a posição salva no seu computador." : due5 ? "Você tem " + amount(dash.due5 + dash.due, "posição pronta", "posições prontas") + " para rever." : "Jogue sem pistas e descubra a partida original na revisão."}</p>
 ${linkTo(cont || (dash.due5 ? "coach" : dash.due ? "spaced" : "training"), cont ? "Continuar" : due5 ? "Rever posições" : "Jogar agora", "play", "primary")}</section>${dailyCard()}</div>
 ${home5()}
 ${metrics([
   ["Rating tático", s.rate, "study"],
   ["Dias seguidos", s.streak, "bolt"],
   ["Problemas resolvidos", s.solved, "puzzle"],
   ["Acertos táticos", percent(s.solved, s.total), "check"],
 ])}
 ${weeklyStrip()}
 ${actions([
   ["bots", "bot", "Jogar com bots", "31 perfis e Stockfish"],
   [
     s.weak ? "weak" : "puzzles",
     "puzzle",
     more,
     s.weak ? "Sugestão baseada nos seus erros" : "Descubra seus pontos fortes",
   ],
   ["analysis", "study", "Análise livre", "Teste variantes com o motor"],
 ])}
 <div class="dashGrid">${tile("Últimas partidas", latest() + linkTo("history", "Ver histórico", "next", "text"))}
 ${tile("Evolução tática", graph(s.curve) + modeSummary())}</div>`,
    linkTo("play", "Nova partida", "plus", "soft"),
  );
  if (!dash.active) spot5();
}
const setups = {
  blindgame: [
    "Às cegas",
    "Jogue por notação, sem clicar no tabuleiro. Revelar, desfazer ou reiniciar conta como ajuda.",
  ],
  odds: [
    "Odds Chess",
    "Escolha a peça que ficará de fora do jogo contra o Stockfish. Sem efeito nas estatísticas.",
  ],
  custom: ["Posição livre", "Jogue uma FEN válida contra o Stockfish. Sem efeito nas estatísticas."],
  defense: [
    "Context Defesa",
    "Resista à pressão. A posição crítica só aparece na ficha final da partida de origem.",
  ],
  chaos: ["Context Caos", "Jogue em meio a trocas, xeques e desequilíbrios de material."],
  turnaround: [
    "Context Reviravolta",
    "Encontre chances de recuperação. O resultado depende da partida que você jogar.",
  ],
  masters: [
    "Context Mestres",
    "Kasparov × Topalov, 1999, e partidas da biblioteca com dois títulos GM registrados.",
  ],
  mystery: [
    "Context Mistério",
    "As informações da partida e o tipo de seleção permanecem ocultos até o fim.",
  ],
  mirror: [
    "Context Espelho",
    "Rejogue o registro escolhido. Selecione a cor que representou na partida original.",
  ],
  local: ["Partida local", "Duas pessoas no mesmo computador. Sem ajuda do motor durante a partida."],
  chess960: [
    "Chess960",
    "Para rocar, mova o rei até a torre. Escolha uma posição ou deixe o sorteio decidir.",
  ],
  real: ["Context Real", "Partidas públicas do Lichess. O motor assume no primeiro desvio."],
  context: [
    "Partida surpresa",
    "Jogue desde o primeiro lance. Descubra a partida original e revise suas decisões ao final.",
  ],
  engine: ["Contra o Stockfish", "Ajuste a força na engrenagem. O motor joga desde o início."],
  tactical: [
    "Context Tático",
    "Jogue uma partida real com uma combinação histórica. Não há avisos sobre quando ela surge.",
  ],
  reaction: [
    "Context Reação",
    "A partir da abertura, prepare-se para respostas diferentes do registro original.",
  ],
  ending: ["Treino de finais", "Pratique com as brancas contra o Stockfish em força máxima."],
};
function openSetup(mode, bot = 0) {
  if (dash.active) return resume();
  plan = { mode, bot };
  setNav(
    mode === "bot"
      ? "bots"
      : ["local", "chess960", "engine", "custom", "odds"].includes(mode)
        ? "play"
        : "training",
  );
  const b = dash.bots[bot];
  const [title, copy] = mode === "bot" ? [b.name, b.description] : setups[mode];
  $("#start").disabled = health?.total === 0 && ["context", "reaction"].includes(mode);
  $("#startPanel h1").textContent = title;
  $("#startPanel .art p").textContent = copy;
  $("#startPanel .art .kicker").textContent = mode === "bot" ? b.style + " · " + b.level : "Novo treino";
  $("#sourceField").hidden = !["context", "reaction"].includes(mode);
  $("#clockField").innerHTML =
    (mode === "ending"
      ? optionField(
          "Posição",
          "endingID",
          Object.fromEntries(dash.endings.map(([n, desc], i) => [i, n + " · " + desc])),
          0,
        )
      : "") +
    optionField(
      "Relógio",
      "clock",
      {
        "0+0": "Sem limite",
        "1+0": "Bullet · 1+0",
        "2+1": "Bullet · 2+1",
        "3+0": "Blitz · 3+0",
        "3+2": "Blitz · 3+2",
        "5+0": "Blitz · 5+0",
        "5+3": "Blitz · 5+3",
        "10+0": "Rapid · 10+0",
        "15+10": "Rapid · 15+10",
        "60+30": "Clássica · 60+30",
        "30+0": "Clássica · 30+0",
        custom: "Personalizado",
      },
      "0+0",
    ) +
    '<div id="customTime" class="pair" hidden><label>Minutos<input type="number" id="minutes" min="0.1" max="180" step=".1" value="10"></label><label>Incremento (s)<input type="number" min="0" max="180" id="inc" value="2"></label></div>' +
    (mode === "context"
      ? '<div class="pair miniLinks">' +
        linkTo("tactical", "Tático", "", "text") +
        linkTo("reaction", "Reação", "", "text") +
        "</div>"
      : "");
  extendSetup(mode, bot);
  $("#clock").onchange = () => ($("#customTime").hidden = $("#clock").value !== "custom");
  $("#colors").hidden = $("#colors").previousElementSibling.hidden = mode === "ending";
  if (mode === "ending") {
    ply = 0;
    game = null;
    preview = false;
    clearMarks();
  }
  if (mode === "ending") $("[data-color=white]").click();
  updatePool();
  show(null);
  if (mode === "ending") {
    $("#endingID").onchange = () => {
      renderBoard();
    };
    renderBoard();
  }
  window.scrollTo(0, 0);
}
function gamePlan() {
  const v = $("#clock").value;
  const [m, i] = v === "custom" ? [+$("#minutes").value, +$("#inc").value] : v.split("+").map(Number);
  return {
    ...plan,
    ...extraPlan(),
    base: Math.round(60 * m),
    inc: i,
    ending: +($("#endingID")?.value || 0),
  };
}
function botPage() {
  const data = dash.bots;
  const cards = (group) =>
    data
      .filter((b) => b.group === group)
      .map((b) => {
        const row = dash.stats.bots[b.id] || { win: 0, draw: 0, loss: 0, open: 0 };
        return `<button data-bot="${b.id}" class="panel botCard"><div class="identity">${avatar(b.id)}<div><b>${b.name}</b><small>${b.rating ? "Faixa interna · " + b.level : "Sem redução de força"}</small></div></div>
  <strong>${b.style} · ${b.temper}</strong><p>${b.description}</p>
  <div class="row"><small>${row.win} V · ${row.draw} E · ${row.loss} D · ${row.open} manuais</small>${row.win ? '<span class="won" title="Primeira vitória conquistada">★</span>' : icon("play")}</div></button>`;
      })
      .join("");
  panel(
    "Bots",
    "Calibração provisória. As faixas indicam dificuldade interna.",
    `<div class="tabs" id="botTabs">${Array.from(new Set(data.map((b) => b.level)))
      .map((l, i) => `<button data-tier="${i}">${l}</button>`)
      .join("")}</div><div class="botGrid" id="botGrid"></div>`,
    linkTo("rivals", "Context Rivals", "bot"),
  );
  function draw(i) {
    $("#botGrid").innerHTML = cards(i);
    for (const b of $$("[data-tier]")) b.classList.toggle("chosen", +b.dataset.tier === i);
  }
  $("#botTabs").onclick = (e) => {
    if (e.target.dataset.tier) draw(+e.target.dataset.tier);
  };
  draw(0);
}
function calendarPage() {
  const s = dash.stats;
  let d = new Date(dash.today + "T12:00:00");
  d.setDate(1);
  d.setMonth(d.getMonth() + month);
  const y = d.getFullYear(),
    m = d.getMonth(),
    n = new Date(y, m + 1, 0).getDate();
  const key = (i) => [y, String(m + 1).padStart(2, "0"), String(i).padStart(2, "0")].join("-");
  let cells =
    ["D", "S", "T", "Q", "Q", "S", "S"].map((t) => "<small>" + t + "</small>").join("") +
    "<span></span>".repeat(d.getDay());
  let total = 0,
    best = Infinity;
  for (let i = 1; i <= n; i++) {
    const day = key(i),
      done = day in s.daily;
    if (done) {
      total++;
      best = Math.min(best, s.daily[day]);
    }
    cells += `<button data-day="${day}" class="${day === dash.today ? "now" : ""} ${done ? "chosen" : ""}" ${day > dash.today ? "disabled" : ""} title="${done ? s.daily[day] + " segundos" : day}">${i}${done ? " ✓" : ""}</button>`;
  }
  panel(
    "Desafio diário",
    "Abra uma data passada para praticar. A sequência conta apenas a solução do próprio dia.",
    `<div class="dashGrid">${tile(`<div class="row"><button class="icon" id="backMonth" aria-label="Mês anterior">${icon("prev")}</button>${d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}<button id="forwardMonth" class="icon" aria-label="Próximo mês" ${month === 0 ? "disabled" : ""}>${icon("next")}</button></div>`, `<div class="calendar">${cells}</div><p>${total} concluídos no mês · Melhor tempo ${total ? best + " s" : "—"}</p>`)}<div>${dailyCard()}${tile("Sequências", `<div class="metricRow">Atual <b>${s.streak} dias</b></div><div class="metricRow">Recorde <b>${s.record} dias</b></div><div class="metricRow">Total concluído <b>${Object.keys(s.daily).length}</b></div>`)}</div></div>`,
  );
  $("#backMonth").onclick = () => {
    month--;
    calendarPage();
  };
  $("#forwardMonth").onclick = () => {
    month++;
    calendarPage();
  };
}
function statsPage() {
  const s = dash.stats;
  const cats = Object.keys(s.categories)
    .map((k) => {
      const [a, n] = s.categories[k],
        last = s.recent[k];
      return `<button class="metricRow" data-theme="${k}"><b>${dash.themes[k]}</b><span>${a}/${n} · ${percent(a, n)}</span><span class="strip" title="Últimas 20 tentativas">${last.map((v) => `<i class="${v ? "hit" : "miss"}"></i>`).join("")}</span></button>`;
    })
    .join("");
  panel(
    "Estatísticas",
    "Rating interno de problemas. As partidas são acompanhadas separadamente.",
    metrics([
      ["Rating atual", s.rate, "study"],
      ["Recorde", s.peak, "award"],
      ["Precisão estimada", s.accuracy === null ? "—" : s.accuracy + "%", "stats"],
      ["Média por lance", s.mean === null ? "—" : s.mean + " s", "clock"],
    ]) +
      `<div class="duo">${tile("Evolução do rating", graph(s.curve) + `<p>${s.solved} acertos em ${s.total} tentativas · ${percent(s.solved, s.total)}</p><p>Melhor série de acertos · ${s.consecutive}</p>`)}
 ${tile("Partidas e modalidades", modeSummary() + `<p>Erros graves · ${s.blunders} em ${s.analyzed} lances analisados (${percent(s.blunders, s.analyzed)})</p>`)}
 ${tile("Desempenho por tema", "<p>Acertos e últimas 20 tentativas. Clique para treinar.</p>" + (cats || "<p>Ainda não há tentativas.</p>"))}
 ${tile("Recordes de treino", s.series.map((r) => `<div class="metricRow">${modes[r.mode]} · ${r.limit ? r.limit / 60 + " min" : "livre"}<b>${r.best} acertos</b></div>`).join("") || "<p>Experimente uma corrida ou sobrevivência.</p>")}</div>`,
  );
}
const awards = [
  ["flag", "Primeiro ponto", "Vença uma partida."],
  ["board", "Rede fechada", "Dê seu primeiro xeque-mate."],
  ["puzzle", "Centena", "Resolva 100 problemas."],
  ["bolt", "Ritmo certo", "Acerte dez problemas seguidos."],
  ["calendar", "Semana de estudo", "Complete sete dias seguidos."],
  ["clock", "Mês de constância", "Complete trinta dias seguidos."],
  ["star", "Altitude", "Resolva um problema de força 1800 ou mais."],
  ["bot", "Mesa forte", "Vença um bot especialista ou superior."],
  ["check", "Jogo limpo", "Conclua com resultado e sem erro grave na análise."],
  ["reload", "Virada", "Vença após uma avaliação de −2,00 ou inferior."],
  ["study", "Novo patamar", "Supere os 1200 pontos iniciais."],
  ["bolt", "Mil soluções", "Resolva mil problemas."],
  ["books", "Oito caminhos", "Complete oito aulas da Academia."],
  ["check", "Nova leitura", "Acerte uma decisão salva de uma partida sua."],
  ["flip", "Do outro lado", "Conclua uma partida no Context Espelho com resultado."],
  ["books", "Caderno de estudo", "Guarde um estudo no laboratório."],
  ["eye", "Posição na memória", "Reconstrua todas as peças de um final."],
  ["shuffle", "Outro caminho", "Jogue um lance e encerre uma ramificação."],
  ["board", "Às cegas", "Termine uma partida com pelo menos dois meios-lances e resultado, sem ajuda."],
  ["bot", "Rival superado", "Vença uma partida contra um bot nos confrontos."],
];
function profilePage() {
  const s = dash.stats;
  panel(
    "Perfil",
    "Dados armazenados neste computador.",
    `<div class="dashGrid">${tile("Identidade", `<label>Nome<input id="nickname" maxlength="32" value="${esc(pref.name)}"></label><div id="avatars">${dash.bots.map((b) => `<button aria-label="Avatar ${b.id + 1}" data-avatar="${b.id}" class="${b.id === pref.avatar ? "chosen" : ""}">${avatar(b.id)}</button>`).join("")}</div><button class="primary" id="saveProfile">Salvar perfil</button>`)}
 ${tile("Seus dados", `<p>O backup inclui histórico, análises, configurações, biblioteca e progressão. As cópias ficam em <code>backups</code>.</p><button class="soft wide" id="backup">Criar e baixar backup</button><button id="exportStats" class="text">Exportar estatísticas JSON</button>${dash.backups.length ? optionField("Restaurar uma cópia local", "restoreID", Object.fromEntries(dash.backups.map((n) => [n, n])), dash.backups[0]) + '<button id="restore" class="soft">Restaurar ao reiniciar</button>' : ""}`)}</div>` +
      metrics([
        ["Rating", s.rate, "study"],
        ["Recorde", s.peak, "award"],
        ["Dias seguidos", s.streak, "bolt"],
        ["Acertos", s.solved, "puzzle"],
      ]) +
      `<div class="row"><h2>Conquistas · ${Object.keys(s.awards).length}/${awards.length}</h2>${linkTo("history", "Histórico", "history", "text")}${linkTo("stats", "Evolução", "stats", "text")}</div><div class="botGrid">${awards.map(([ico, title, copy], i) => `<div class="panel badge ${s.awards[i] ? "earned" : ""}">${icon(ico)}<div><b>${title}</b><small>${copy} ${s.awards[i] || ""}</small></div></div>`).join("")}</div>`,
  );
  $("#avatars").onclick = (e) => {
    const b = e.target.closest("button");
    if (b) {
      $("#avatars .chosen")?.classList.remove("chosen");
      b.classList.add("chosen");
    }
  };
  $("#saveProfile").onclick = async () => {
    await savePrefs({ name: $("#nickname").value, avatar: +$("#avatars .chosen").dataset.avatar });
    message("Perfil salvo");
  };
  $("#exportStats").onclick = () =>
    download(JSON.stringify({ perfil: pref.name, estatisticas: s }, null, 2), "meu-desempenho.json");
  $("#backup").onclick = async (e) => {
    e.target.disabled = true;
    try {
      const res = await api("backup", {});
      const a = document.createElement("a");
      a.href = "/api/backup?file=" + encodeURIComponent(res.file);
      a.download = res.file;
      a.click();
      await refreshDashboard();
      profilePage();
      message("Backup salvo em backups/" + res.file);
    } finally {
      e.target.disabled = false;
    }
  };
  if ($("#restore"))
    $("#restore").onclick = () =>
      confirmAction(
        "Restaurar na próxima abertura?",
        "Perfil, configurações, partidas, análises, exercícios, repertório e progresso serão substituídos. Uma cópia do estado atual será salva antes da troca.",
        "Restaurar",
        async () => {
          await api("restore", { file: $("#restoreID").value });
          message("Feche o servidor e abra iniciar.bat de novo.");
        },
      );
}

function buildPrefs() {
  const area = $("#preferences"),
    tabs = ["Motor", "Aparência", "Jogo", "Som e animação"];
  const field = (name, label, values) =>
    `<label>${label}<select data-pref="${name}">${selectList(values, pref[name])}</select></label>`;
  const check = (name, label) =>
    `<label class="checkPref"><input type="checkbox" data-pref="${name}" ${pref[name] ? "checked" : ""}>${label}</label>`;
  const range = (name, label, min = 0, max = 100) =>
    `<label>${label}<output>${pref[name]}</output><input type="range" min="${min}" max="${max}" data-pref="${name}" value="${pref[name]}"></label>`;
  area.innerHTML = `<div class="tabs">${tabs.map((t, i) => `<button data-tab="${i}">${t}</button>`).join("")}</div><div class="prefPane">
 ${field("theme", "Interface", { original: "Original", dark: "Escura", light: "Clara" })}
 ${field("squares", "Tabuleiro", { green: "Jade original", walnut: "Nogueira", ice: "Ardósia", plum: "Ameixa", graphite: "Grafite", emerald: "Esmeralda", midnight: "Meia-noite", ivory: "Marfim", cup: "Torneio", custom: "Minhas cores" })}
 ${field("pieces", "Peças", { lab: "Lab", flat: "Silhueta", ink: "Marfim e azul", entalhe: "Entalhe · marfim e grafite" })}
 <div id="miniTheme" class="full" aria-label="Prévia de peças e casas"></div>
 <label>Casa clara personalizada<input type="color" data-pref="lightColor" value="${esc(pref.lightColor)}"></label>
 <label>Casa escura personalizada<input type="color" data-pref="darkColor" value="${esc(pref.darkColor)}"></label>
 ${range("pieceScale", "Peças (%)", 65, 100)}${check("shadows", "Sombra das peças")}${check("edges", "Contorno reforçado")}
 ${field("font", "Texto", { normal: "Normal", large: "Grande", larger: "Muito grande" })}${check("contrast", "Maior contraste")}
 ${range("size", "Tamanho (%)", 65, 100)}${check("coords", "Coordenadas")}
 ${field("highlight", "Destaque", { "#f4d45a": "Ouro", "#89ecff": "Gelo", "#6dffbb": "Menta", "#ff927b": "Coral" })}
 ${field("arrow", "Setas", { solid: "Sólidas", fine: "Finas", dash: "Tracejadas" })}
 ${field("orient", "Orientação", { auto: "Automática", white: "Brancas", black: "Negras" })}
 </div><div class="prefPane">
 ${field("concentration", "Concentração", { training: "Treinamento", pure: "Partida pura", quiet: "Silêncio", cup: "Torneio" })}
 ${check("expressions", "Expressões de bots")}
 ${check("autoReview", "Analisar ao terminar a partida")}${check("rotate", "Girar na troca de jogador local")}${check("weekly", "Resumo semanal no início")}${check("autoBackup", "Backup diário na abertura")}${check("spaced", "Agendar revisões táticas")}${check("dialogue", "Comentários dos bots")}
 ${check("click", "Mover por clique ou toque")}${check("drag", "Arrastar e soltar")}${check("premove", "Antecipar um lance")}${check("autoqueen", "Promover automaticamente a dama")}${check("legal", "Destacar destinos legais")}${check("confirmMove", "Confirmar lance")}${check("confirmEnd", "Confirmar encerramento e abandono")}${check("taken", "Exibir peças capturadas")}${check("adv", "Exibir diferença material")}
 <small>Para anotar, use o botão direito. Combine com Shift, Alt ou Ctrl para trocar a cor.</small></div><div class="prefPane">
 ${field("pack", "Pacote sonoro", { original: "Context Original", wood: "Madeira", classic: "Clássico", digital: "Digital", minimal: "Minimalista", tournament: "Torneio", silent: "Silencioso" })}
 ${field("motionStyle", "Movimento", { full: "Completo", reduced: "Reduzido", min: "Mínimo", off: "Desativado" })}
 ${range("ambientVolume", "Ambiente da partida")}<small>Ative o ambiente manualmente ao jogar. Não começa sozinho.</small>
 ${range("clockVolume", "Relógios")}${range("resultVolume", "Resultados")}${range("puzzleVolume", "Desafios")}
 ${check("motion", "Animações")}${range("speed", "Duração (ms)", 0, 500)}${check("notify", "Notificações internas")}${check("mute", "Silenciar tudo")}${range("volume", "Volume geral")}${range("movesVolume", "Lances")}${range("alertVolume", "Notificações")}
 <div class="soundGrid">${Object.entries(sounds)
   .map(
     ([key, [label]]) =>
       `<div><input type="checkbox" aria-label="Ativar ${label}" data-snd="${key}" ${pref.disabled.includes(key) ? "" : "checked"}><button data-listen="${key}" title="Ouvir">${label} ▷</button></div>`,
   )
   .join("")}</div></div><button class="primary wide" id="savePrefs">Salvar configurações</button>`;
  preview5();
  const tab = (n) => {
    [$("#perf"), ...$$(".prefPane")].forEach((el, i) => (el.hidden = i !== n));
    $$("[data-tab]").forEach((el, i) => el.classList.toggle("chosen", i === n));
    $("#savePrefs").hidden = n === 0;
  };
  tab(0);
  const profiles = {
    custom: "Personalizado",
    low: "Econômico",
    balanced: "Equilibrado",
    fast: "Alto desempenho",
    deep: "Análise profunda",
    cup: "Torneios",
    pilot: "Calibração",
  };
  const presets = {
    low: [1, 32, 10, 1, 450],
    balanced: [2, 128, 14, 2, 1200],
    fast: [6, 768, 18, 3, 3200],
    deep: [10, 2048, 24, 4, 12000],
    cup: [2, 128, 14, 2, 400],
    pilot: [1, 32, 12, 2, 100],
  };
  $("#preset").innerHTML = selectList(profiles, pref.preset || "custom");
  $("#preset").onchange = (e) => {
    const p = presets[e.target.value];
    if (!p) return;
    ["threads", "hash", "depth", "multipv", "search_ms"].forEach(
      (key, i) => (options.elements[key].value = Math.min(p[i], health.limits[key][1])),
    );
    options.oninput();
  };
  options.addEventListener("input", customized);
  $("#enginePath").value = pref.engine_path || "";
  area.oninput = (e) => {
    preview5();
    if (e.target.type === "range" && e.target.parentElement.querySelector("output")) e.target.parentElement.querySelector("output").value = e.target.value;
  };
  area.onclick = (e) => {
    if (e.target.dataset.tab) tab(+e.target.dataset.tab);
    if (e.target.dataset.listen) tone(e.target.dataset.listen, readOptions5());
  };
  $("#savePrefs").onclick = async () => {
    const prefs = { disabled: $$("[data-snd]:not(:checked)").map((e) => e.dataset.snd) };
    for (const e of $$("[data-pref]"))
      prefs[e.dataset.pref] = e.type === "checkbox" ? e.checked : e.type === "range" ? +e.value : e.value;
    if (!prefs.click && !prefs.drag) return message("Ative clique ou arraste para conseguir mover.");
    await savePrefs(prefs);
    $("#settingsModal").close();
    flipped = orientation(game?.side || side);
    renderBoard();
    message("Configurações salvas");
  };
}
function customized(e) {
  if (e.target.name && e.target.name !== "skill") $("#preset").value = "custom";
}
function resume() {
  if (dash.active) {
    setNav("play");
    show(dash.active);
    syncTime();
  }
}
const available = [
  ["training", "board", "Context Original", "Partida histórica sem pistas."],
  ["tactical", "bolt", "Context Tático", "Partidas com combinações reais."],
  ["reaction", "shuffle", "Context Reação", "Respostas variáveis na abertura."],
  ["mystery", "shuffle", "Context Mistério", "Seleção surpresa, sem pistas."],
  ["defense", "board", "Context Defesa", "Perceba o perigo e encontre uma saída."],
  ["chaos", "bolt", "Context Caos", "Trocas e desequilíbrios materiais."],
  ["turnaround", "shuffle", "Context Reviravolta", "Encontre chances de recuperação."],
  ["masters", "books", "Context Mestres", "Estude partidas de grandes mestres."],
  ["real", "books", "Context Real", "Partidas públicas de jogadores do Lichess."],
  ["decision", "study", "Context Decision", "Avalie uma posição sem saber o tema."],
  ["local", "user", "Partida local", "Duas pessoas, um tabuleiro."],
  ["chess960", "shuffle", "Chess960", "960 arranjos. Contra um bot ou a dois."],
  ["bots", "bot", "Bots", "Escolha estilo e dificuldade."],
  ["engine", "study", "Stockfish", "Jogue com nível ajustável."],
  ["odds", "board", "Odds Chess", "Comece com uma peça a menos."],
  ["custom", "study", "Posição livre", "Continue uma FEN contra Stockfish."],
  ["ending", "flag", "Finais", "16 posições contra o motor."],
  ["race", "clock", "Corrida tática", "Um, três, cinco ou dez minutos."],
  ["survival", "award", "Sobrevivência", "Dificuldade crescente. Erros configuráveis."],
  ["weak", "puzzle", "Treino de fraquezas", "Use temas com mais dificuldades."],
];
async function go(id) {
  document.body.classList.remove("menuOpen");
  if (busy) return;
  if (id === "library" || id === "history" || id === "settings") {
    if (!$("#" + id).disabled) $("#" + id).click();
    else message("Encerre o treino para abrir esta área.");
    return;
  }
  const nav = ++navigation;
  await refreshDashboard();
  if (nav !== navigation || busy) return;
  if (dash.active?.finished) {
    resume();
    return;
  }
  if (!dash.active && id === "analysis" && dash.attempt && !dash.attempt.result)
    return confirmAction(
      "Abrir a análise livre?",
      "O problema em andamento será encerrado com auxílio, sem alterar o rating.",
      "Analisar",
      () => openStudy(startFen),
    );
  if (dash.active && !["home", "resume"].includes(id)) {
    resume();
    message("Há uma partida em andamento.");
    return;
  }
  if (id === "resume") return resume();
  if (id === "resumePuzzle" && dash.attempt) return displayAttempt(dash.attempt);
  if (["today", "weak", "race", "survival"].includes(id)) {
    if (id === "today") return startPuzzle({ mode: "daily" });
    if (id === "weak" && !dash.stats.weak) {
      puzzlePage();
      return message("Registre erros táticos para personalizar esta seleção.");
    }
    if (id === "race") {
      puzzlePage("race");
      return;
    }
    if (id === "survival") return puzzlePage("survival");
    return startPuzzle({ mode: id });
  }
  focusMode(false);
  clearTimeout(poll);
  selected = null;
  queued = null;
  preview = false;
  game = null;
  ply = 0;
  clearMarks();
  setNav(id);
  if (Object.hasOwn(routes5, id)) return routes5[id][1]();
  if (["custom", "odds", "blindgame"].includes(id)) return openSetup(id);
  if (id === "coach") return coachPage();
  if (id === "decision") {
    setNav("play");
    return decisionPage();
  }
  if (id === "openings") return openingPage();
  if (id === "academy") return academyPage();
  if (id === "spaced") return startPuzzle({ mode: "spaced" });
  if (
    [
      "mystery",
      "masters",
      "defense",
      "chaos",
      "turnaround",
      "local",
      "chess960",
      "real",
      "engine",
      "ending",
      "tactical",
      "reaction",
      "training",
    ].includes(id)
  )
    return openSetup(id === "training" ? "context" : id);
  if (id === "home") dashboard();
  if (id === "play") panel("Jogar", "Escolha uma modalidade de treinamento.", hub5() + actions(available));
  if (id === "bots") botPage();
  if (id === "puzzles") puzzlePage();
  if (id === "daily") {
    month = 0;
    calendarPage();
  }
  if (id === "analysis") await openStudy(startFen);
  if (id === "stats") statsPage();
  if (id === "profile") profilePage();
}
$("#menu").onclick = () => {
  if (matchMedia("(max-width:1120px)").matches) document.body.classList.toggle("menuOpen");
  else {
    document.body.classList.toggle("collapsed");
    savePrefs({ collapsed: document.body.classList.contains("collapsed") });
  }
};
$("#shade").onclick = () => document.body.classList.remove("menuOpen");
$("#me").onclick = () => go("profile");
$("#sound").onclick = () =>
  savePrefs({ mute: !pref.mute }).then(() => {
    if (!pref.mute) tone("move");
  });
for (const b of $$("nav button")) {
  if (!["library", "history", "settings"].includes(b.id)) b.onclick = () => go(b.id);
  b.addEventListener("click", () => document.body.classList.remove("menuOpen"));
}
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-go],[data-bot],[data-day],[data-game],button[data-theme]");
  if (!el) return;
  const d = el.dataset;
  if (d.go) return go(d.go);
  if (d.bot) return openSetup("bot", +d.bot);
  if (d.day) return startPuzzle({ mode: "daily", day: d.day });
  if (d.game) {
    if (dash.active) return resume();
    const n = ++navigation;
    const past = await api("state?id=" + encodeURIComponent(d.game));
    if (n !== navigation || busy) return;
    setNav("history");
    return show(past);
  }
  if (d.theme) return startPuzzle({ mode: "free", theme: d.theme });
});
window.addEventListener("unhandledrejection", (e) => {
  message(e.reason?.message || "Operação interrompida.");
});
async function boot() {
  await Promise.all([updateHealth(), refreshDashboard()]);
  document.body.classList.toggle("collapsed", !!pref.collapsed);
  if (dash.active) resume();
  else {
    setNav("home");
    dashboard();
  }
}

// Atualiza um painel aberto à meia-noite sem interromper um exercício em andamento.
async function midnight() {
  if (!dash || document.hidden || $("#portal").hidden || !["daily", "home"].includes(scene)) return;
  const d = new Date(),
    k = [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  if (k === dash.today) return;
  const from = scene;
  await refreshDashboard();
  if (scene !== from || $("#portal").hidden) return;
  if (scene === "daily") {
    month = 0;
    calendarPage();
  } else dashboard();
  if (pref.notify) message("O novo desafio diário está disponível.");
}
setInterval(midnight, 5000);
document.addEventListener("visibilitychange", midnight);
