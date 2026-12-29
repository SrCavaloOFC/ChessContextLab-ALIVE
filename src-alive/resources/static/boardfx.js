"use strict";
const sounds = {
  passant: ["En passant", 192, 110, 154],
  champion: ["Título", 392, 523, 659, 784],
  arena: ["Competição", 262, 330, 392],
  division: ["Divisão", 330, 494, 622, 740],
  discover: ["Descoberta", 587, 880, 784],
  move: ["Lance", 190, 225],
  capture: ["Captura", 175, 118, 85],
  check: ["Xeque", 530, 746],
  mate: ["Xeque-mate", 500, 660, 945],
  castle: ["Roque", 220, 177, 225],
  promo: ["Promoção", 350, 525, 700],
  illegal: ["Ilegal", 130, 94],
  start: ["Início", 392, 587],
  win: ["Vitória", 440, 554, 659, 880],
  loss: ["Derrota", 360, 294, 220],
  draw: ["Empate", 330, 392, 330],
  low: ["Pouco tempo", 790, 760],
  right: ["Acerto", 523, 784],
  wrong: ["Erro tático", 263, 196],
  daily: ["Desafio diário", 587, 740, 880, 1175],
  award: ["Conquista", 659, 784, 988],
  rise: ["Rating", 698, 880],
};
let ac,
  queued = null,
  markStart = null,
  marks = [],
  positionKey = "",
  lowFlag = "",
  sendingFlag = false,
  timeOffset = 0;
const defaults = {
  expressions: true,
  motionStyle: "full",
  concentration: "training",
  pieceScale: 91,
  edges: false,
  shadows: true,
  ambientVolume: 18,
  lightColor: "#e2ece1",
  darkColor: "#547e76",
  font: "normal",
  contrast: false,
  autoReview: true,
  rotate: false,
  weekly: true,
  autoBackup: false,
  spaced: true,
  dialogue: false,
  pack: "standard",
  capturesVolume: 80,
  reviewVolume: 50,
  interfaceVolume: 35,
  flowMotion: "custom",
  motionCharacter: "precise",
  tableAmbience: "none",
  tableCombinations: [],
  activeTable: "",
  flowReviewSound: false,
  flowDialogue: "balanced",
  flowMemory: true,
  clockVolume: 68,
  resultVolume: 68,
  puzzleVolume: 68,
  theme: "original",
  squares: "green",
  pieces: "lab",
  size: 100,
  coords: true,
  highlight: "#f4d45a",
  arrow: "solid",
  orient: "auto",
  click: true,
  drag: true,
  premove: true,
  autoqueen: false,
  legal: true,
  confirmMove: false,
  confirmEnd: true,
  taken: true,
  adv: true,
  volume: 46,
  movesVolume: 80,
  alertVolume: 68,
  mute: false,
  notify: true,
  speed: 180,
  motion: true,
  disabled: [],
  name: "Jogador",
  avatar: 4,
};
let pref = { ...defaults };
function wake() {
  try {
    if (!ac && window.AudioContext) ac = new AudioContext();
    if (ac?.state === "suspended") ac.resume().catch(() => {});
  } catch (_) { /* Written UI and chess remain available without an audio device. */ }
}
for (const event of ["pointerdown", "keydown"]) window.addEventListener(event, wake, { passive: true });
function winState() {
  if (game.local) return game.result === "1/2-1/2" ? "draw" : "";
  return game.result === "*"
    ? ""
    : game.result === "1/2-1/2"
      ? "draw"
      : (game.result === "1-0") === (game.side === "white")
        ? "win"
        : "loss";
}
function endSound() {
  const key = winState() || (typeof ContextResonance !== 'undefined' && ContextResonance.isRecorded(pref.pack) && game.finished ? 'end' : '');
  const id = game.id;
  if (key) mainMotion.wait().then(() => {
    if (game?.id === id && game.finished && endSound.played !== id) {
      endSound.played = id;
      if (endSound.mateGame !== id) tone(key);
    }
  });
  refreshDashboard(true);
}
function finishPrompt(resign) {
  const run = () => act(resign ? "resign" : "finish");
  if (!pref.confirmEnd) return run();
  confirmAction(
    resign ? "Abandonar a partida?" : "Encerrar o treino?",
    (resign ? "O lado que abandonar perde a partida." : "O histórico será salvo sem atribuir uma vitória.") +
      (pref.autoReview ? " A análise começará em seguida." : " Você poderá analisar depois."),
    resign ? "Abandonar" : "Encerrar",
    run,
  );
}
const speed = () => ContextMotionEngine.duration(pref);
const orientation = (s) => (pref.orient === "auto" ? s === "black" : pref.orient === "black");
function reverseMove(u) {
  return u.slice(2, 4) + u.slice(0, 2);
}
const squareEl = (sq) => board.querySelector(`[data-square="${sq}"]`);
function clearMarks() {
  marks = [];
  positionKey = "";
  markStart = null;
}
function arrowSVG(u, color, index) {
  const [a, b] = xy(u.slice(0, 2)),
    [c, d] = xy(u.slice(2, 4));
  const x = a + 0.5,
    y = b + 0.5,
    dx = c - a,
    dy = d - b,
    l = Math.hypot(dx, dy);
  const width = pref.arrow === "fine" ? 0.105 : 0.17;
  return `<g transform="translate(${x} ${y}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})" opacity=".86"><path stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${pref.arrow === "dash" ? 'stroke-dasharray=".22 .19"' : ""} d="M0 0H${Math.max(0.1, l - 0.29)}"/><path fill="${color}" d="M${l} 0l-.4 -.25v.5z"/></g>`;
}
function paintMarks() {
  board.querySelector(".marks")?.remove();
  for (const s of board.querySelectorAll(".square")) s.style.removeProperty("--mark");
  const key = position(preview ? ply - 1 : ply);
  if (key !== positionKey) {
    marks = [];
    positionKey = key;
  }
  let svg = "";
  const items = marks.slice();
  if (preview && myEntry()) items.push([myEntry().best_uci, "#05795c"]);
  if (queued) items.push([queued, "#a153fc"]);
  if (game?.aux === "study" && studyArrow) items.push([studyArrow, "#058b62"]);
  if (game?.aux === "puzzle" && attempt?.hint) items.push([attempt.hint, "#ee9c16"]);
  for (const [u, c] of items) {
    if (u.length < 4) squareEl(u)?.style.setProperty("--mark", c + "99");
    else svg += arrowSVG(u, c);
  }
  if (svg) board.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 8 8" class="marks arrow">${svg}</svg>`);
}
board.addEventListener("pointerdown", (e) => {
  const sq = e.target.closest(".square")?.dataset.square;
  if (!sq) return;
  if (e.button === 2) {
    e.preventDefault();
    markStart = sq;
    board.setPointerCapture(e.pointerId);
    selected = queued = null;
    highlight();
  }
  if (e.button === 0 && marks.length) {
    marks = [];
    paintMarks();
  }
});
board.addEventListener("pointerup", (e) => {
  if (e.button !== 2 || !markStart) return;
  const to = document.elementFromPoint(e.clientX, e.clientY)?.closest(".square")?.dataset.square,
    from = markStart;
  markStart = null;
  if (!to) return;
  const u = from === to ? to : from + to,
    c = e.shiftKey ? "#de4755" : e.altKey ? "#3984fa" : e.ctrlKey ? "#ffaa26" : "#00835a";
  const old = marks.find((a) => a[0] === u);
  marks = marks.filter((a) => a !== old);
  if (!old || old[1] !== c) marks.push([u, c]);
  paintMarks();
});
function queueMove(sq) {
  const p = squareEl(sq).dataset.piece,
    own = p && isWhite(p) === (game.side === "white");
  if (!selected || own) {
    selected = selected === sq ? null : own ? sq : null;
    queued = null;
  } else {
    queued = selected + sq;
    if (squareEl(selected).dataset.piece?.toLowerCase() === "p" && "18".includes(sq[1])) queued += "q";
    selected = null;
    if (typeof ContextResonance !== 'undefined' && ContextResonance.isRecorded(pref.pack)) tone('premove');
  }
  highlight();
  paintMarks();
}
function fmt(sec) {
  const t = Math.max(0, Math.ceil(sec));
  return (
    (t >= 3600 ? Math.floor(t / 3600) + ":" : "") +
    String(Math.floor(t / 60) % 60).padStart(2, "0") +
    ":" +
    String(t % 60).padStart(2, "0")
  );
}
function playerExtras(container, white, me) {
  const id = white ? "white" : "black";
  if (game?.local) container.querySelector("b").textContent = game.names[white ? "White" : "Black"];
  else if (me) container.querySelector("b").textContent = pref.name || "Você";
  if (!game?.local && (me || game?.bot != null)) {
    const art = avatar(
      me ? pref.avatar : game.bot,
      me || !pref.expressions
        ? null
        : game.finished
          ? winState() === "loss"
            ? 3
            : 0
          : game.pending
            ? 2
            : moves().at(-1)?.check
              ? 1
              : null,
    );
    const node = container.querySelector(".avatar");
    if (node.dataset.art !== art) { node.innerHTML = art; node.dataset.art = art; }
  }
  if (!game) return;
  const set = parseFen(position(ply)),
    v = { p: 1, b: 3, n: 3, r: 5, q: 9, k: 0 };
  const value = Object.values(set).reduce(
    (a, p) => a + v[p.toLowerCase()] * (isWhite(p) === white ? 1 : -1),
    0,
  );
  const taken = moves()
    .slice(0, ply)
    .filter((m) => m.taken && isWhite(m.taken) !== white);
  let material = container.querySelector('.material');
  if (!material) { material = document.createElement('div'); material.className = 'material'; container.append(material); }
  material.hidden = !pref.taken && !pref.adv;
  const html = `${pref.taken ? taken.map((m) => piece(m.taken)).join("") : ""}${pref.adv && value > 0 ? " +" + value : ""}`;
  if (material.innerHTML !== html) material.innerHTML = html;
  let timer = container.querySelector('.timer');
  if (!timer) { timer = document.createElement('strong'); timer.className = 'timer'; container.append(timer); }
  timer.hidden = !game.clock; timer.dataset.time = id;
}
function syncTime() {
  if (game?.clock) {
    timeOffset = Date.now() / 1000 - game.clock.now;
    game.clock.clientOffset ??= timeOffset;
  }
  tickUI();
}
function tickUI() {
  if (game?.clock && !$("main").hidden) {
    const c = game.clock;
    for (const el of $$("[data-time]")) {
      const id = el.dataset.time,
        active = c.turn === id;
      const left = c[id] - (active ? Math.max(0, Date.now() / 1000 - (c.clientOffset || 0) - c.now) : 0);
      el.textContent = fmt(left);
      el.classList.toggle("active", active);
      el.classList.toggle("low", left <= 10);
      if (active && id === game.side && left <= 10 && lowFlag !== game.id) {
        tone("low");
        lowFlag = game.id;
      }
      if (active && left <= 0 && !sendingFlag && !busy && !game.pending) {
        sendingFlag = true;
        const key = game.id;
        api("state?id=" + key)
          .then((g) => {
            if (g?.id === game?.id && g.finished && !game.finished) {
              show(g, false);
              endSound();
            }
          })
          .catch((e) => message(e.message))
          .finally(() => (sendingFlag = false));
      }
    }
  }
  const next = $("#nextDay");
  if (next) {
    const t = new Date();
    next.textContent = fmt((new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1) - t) / 1000);
  }
  if (game?.aux === "puzzle") puzzleTime();
}
setInterval(tickUI, 200);
function pendingReply(id) {
  poll = setTimeout(async () => {
    if (game?.id !== id || !game.pending) return;
    try {
      const g = await api("state?id=" + id);
      if (game?.id !== id || !game.pending || g.revision < game.revision) return;
      if (g.pending) {
        game = g;
        renderPlayers(); updateGameTools(); syncTime();
        $("#turn").textContent = g.flow_phase === "waiting" ? "Adversário · preparando jogada" : "Adversário · calculando";
        return pendingReply(id);
      }
      const q = queued;
      queued = selected = null;
      game = g;
      ply = moves().length;
      const m = moves().at(-1);
      render(m?.uci);
      await mainMotion.wait();
      if (game?.id !== id || game.revision !== g.revision) return;
      track();
      if (g.finished) endSound();
      else if (q && g.legal.includes(q)) sendMove(q);
      else if (q) tone("illegal");
    } catch (e) {
      message(e.message);
      pendingReply(id);
    }
  }, 105);
}
function applyPrefs() {
  const b = document.body;
  b.dataset.motion = pref.motion ? pref.motionStyle : "off";
  b.dataset.focus = pref.concentration;
  theme5(pref, b);
  if (ambient5) {
    if (pref.mute || pref.pack === "silent" || quiet5()) {
      ambience5("none");
      $("#soundscape").value = "none";
    } else ambient5.g.gain.setTargetAtTime((pref.ambientVolume * pref.volume) / 10000, ac.currentTime, 0.1);
  }
  for (const k of ["theme", "pieces", "squares", "coords"]) b.dataset[k] = String(pref[k]);
  b.dataset.font = pref.font;
  b.classList.toggle("highContrast", !!pref.contrast);
  b.style.setProperty("--choice", pref.highlight);
  b.style.setProperty("--ratio", pref.size / 100);
  b.classList.toggle("still", !pref.motion);
  $("#sound").innerHTML = icon(pref.mute ? "muted" : "audio");
  $("#me").innerHTML = avatar(pref.avatar);
}
function meter(score, label) {
  const el = $("#meter");
  el.hidden = !score;
  if (!score) return;
  const cp = score.cp ?? (score.mate > 0 ? 9000 : -9000);
  el.firstElementChild.style.height = 50 + 47 * Math.tanh(cp / 480) + "%";
  el.lastElementChild.textContent = score.text.startsWith("Mate ") ? "#" : score.text;
  el.title = "Avaliação " + label;
}
function reviewMore() {
  const r = game.review,
    div = $("#reviewTools");
  div.replaceChildren();
  const key = winState();
  $("#result").className = key;
  if (game.progress !== null)
    div.append(button("Cancelar análise", () => api("stop", { id: game.id, ticket: game.ticket }), "text"));
  else {
    if (r) {
      meter(r.scores[preview ? ply - 1 : ply], game.local ? "para brancas" : "para você");
      const list = myEntry()?.alternatives || [];
      if (list.length && !game.chess960) {
        const group = document.createElement("details");
        group.className = "multi";
        group.innerHTML = "<summary>Comparar variantes · " + list.length + "</summary>";
        for (const alt of list) {
          group.append(
            button(
              alt.text + " · Prof. " + alt.depth + " · " + alt.san,
              () => openStudy(position(ply - 1), game, alt.moves),
              "pv",
            ),
          );
        }
        div.append(group);
      }
      const errs = r.entries.filter((e) => !["best", "good"].includes(e.level));
      if (errs.length)
        div.append(
          button("Próxima falha", () => jump((errs.find((e) => e.ply > ply) || errs[0]).ply), "text"),
        );
    }
    div.append(
      ...(game.chess960
        ? []
        : [button("Explorar posição", () => openStudy(position(preview ? ply - 1 : ply), game), "text")]),
      button(
        "Exportar PGN",
        async () => download((await api("pgn", { id: game.id })).pgn, "treino.pgn"),
        "text",
      ),
    );
  }
}
function finishFlip() {
  const flip = button(
    "",
    () => {
      flipped = !flipped;
      selected = null;
      renderBoard();
    },
    "icon",
  );
  flip.title = "Girar tabuleiro";
  flip.innerHTML = icon("flip");
  $("#bottomPlayer").append(flip);
}
