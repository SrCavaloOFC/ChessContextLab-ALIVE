"use strict";
// O estado vem da FEN. Nós por casa e SVGs por peça sobrevivem a cada posição.
const surface = new Map(),
  shapes = new Map();
let turnBoard,
  cachedPosition = "",
  cachedLabels = "",
  prevTokens = {},
  prevSet = {};
function token5(p) {
  if (!shapes.has(p)) {
    const template = document.createElement("template");
    template.innerHTML = piece(p);
    shapes.set(p, template.content.firstElementChild);
  }
  return shapes.get(p).cloneNode(true);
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
function reconcile5(set) {
  const vacant = {},
    next = {},
    lost = [];
  for (const [sq, symbol] of Object.entries(prevSet)) {
    if (set[sq] === symbol) {
      next[sq] = prevTokens[sq];
      continue;
    }
    const el = prevTokens[sq];
    el.getAnimations().forEach((a) => a.cancel());
    el.remove();
    (vacant[symbol] ??= []).push([sq, el]);
  }
  for (const [sq, p] of Object.entries(set)) {
    if (next[sq]) continue;
    const pool = vacant[p];
    const item = pool?.length === 1 ? pool.pop() : null;
    next[sq] = item?.[1] || token5(p);
    surface.get(sq).prepend(next[sq]);
  }
  for (const pool of Object.values(vacant)) lost.push(...pool);
  prevSet = set;
  prevTokens = next;
  return lost;
}
function renderBoard(animate = null) {
  mask5();
  const at = preview ? ply - 1 : ply,
    fen = position(at),
    last = moves()[at - 1] || game?.last;
  const focus = board.contains(document.activeElement) ? document.activeElement.dataset.square : null;
  const old = prevSet,
    rotated = turnBoard !== flipped;
  grid5();
  const layout = fen.split(" ")[0];
  const changed = layout !== cachedPosition;
  if (changed) {
    if (drag?.token && drag.token.isConnected) {
      drag.token.style.transform = "";
      drag.token.classList.remove("drag");
      drag = null;
    }
    reconcile5(parseFen(fen));
    cachedPosition = layout;
  }
  const can = !!canPlay(),
    from = last?.uci?.slice(0, 2),
    to = last?.uci?.slice(2, 4),
    king = last?.check || (!at && game?.check);
  for (const [sq, cell] of surface) {
    const p = prevSet[sq];
    if (p !== old[sq]) {
      if (p) cell.dataset.piece = p;
      else delete cell.dataset.piece;
      cell.setAttribute(
        "aria-label",
        p ? sq + " · " + names[p.toLowerCase()] + " · " + (isWhite(p) ? "brancas" : "negras") : sq,
      );
    }
    cell.classList.toggle("target5", !!(allows5() && task.picks?.includes(sq)));
    cell.classList.toggle("mine", !!(p && can && isWhite(p) === (game.side === "white")));
    cell.classList.toggle("last", sq === from || sq === to);
    cell.classList.toggle("check", king === sq);
    cell.classList.toggle("mate5", king === sq && !!last?.san?.includes("#"));
    const tab = (can || allows5()) && sq === (focus || cursorSquare) ? 0 : -1;
    if (cell.tabIndex !== tab) cell.tabIndex = tab;
  }
  if (focus && rotated) surface.get(focus)?.focus({ preventScroll: true });
  if (changed && !rotated) animateBoard(old, animate);
  paintMarks();
  highlight();
  const key = [
    game?.id,
    game?.revision,
    game?.pending,
    game?.finished,
    game?.aux,
    game?.side,
    at,
    side,
    flipped,
    layout,
    pref.avatar,
    pref.name,
    pref.adv,
    pref.taken,
    pref.expressions,
  ].join("|");
  if (key !== cachedLabels || game?.aux) {
    renderPlayers();
    cachedLabels = key;
  }
}
function animateBoard(old, u) {
  const duration = speed();
  if (!u || !duration) return;
  const f = u.slice(0, 2),
    to = u.slice(2, 4),
    p = old[f],
    sz = board.clientWidth / 8;
  if (!p) return;
  const travel = (start, end) => {
    const token = prevTokens[end];
    if (!token || start === end) return;
    const [a, b] = xy(start),
      [c, d] = xy(end);
    token.getAnimations().forEach((t) => t.cancel());
    const tr = `translate3d(${(a - c) * sz}px,${(b - d) * sz}px,0)`;
    token.animate(
      [
        { transform: tr, zIndex: 5 },
        { transform: "translate3d(0,0,0)", zIndex: 5 },
      ],
      { duration, easing: "cubic-bezier(.23,.78,.25,1)" },
    );
    if (p.toLowerCase() === "p" && prevSet[end]?.toLowerCase() !== "p")
      token.animate([{ transform: "scale(.74)" }, { transform: "scale(1.06)" }, { transform: "none" }], {
        delay: duration,
        duration: duration * 0.76,
      });
  };
  if (
    p.toLowerCase() === "k" &&
    game?.chess960 &&
    old[to]?.toLowerCase() === "r" &&
    isWhite(p) === isWhite(old[to])
  ) {
    const right = f[0] < to[0];
    travel(f, (right ? "g" : "c") + f[1]);
    travel(to, (right ? "f" : "d") + f[1]);
    return;
  }
  const target = p.toLowerCase() === "p" && !old[to] && f[0] !== to[0] ? to[0] + f[1] : to;
  if (old[target] && isWhite(old[target]) !== isWhite(p) && prevSet[target] !== old[target]) {
    const victim = token5(old[target]);
    victim.classList.add("ghost5");
    surface.get(target).append(victim);
    const a = victim.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(.52)" }], {
      duration: duration * 0.8,
      fill: "forwards",
    });
    a.onfinish = a.oncancel = () => victim.remove();
  }
  travel(f, to);
  if (p.toLowerCase() === "k" && Math.abs(files.indexOf(f[0]) - files.indexOf(to[0])) === 2) {
    const right = f[0] === "g" || to[0] === "g",
      rank = f[1],
      rook = right ? "h" : "a",
      dest = right ? "f" : "d";
    travel((f[0] === "e" ? rook : dest) + rank, (f[0] === "e" ? dest : rook) + rank);
  }
}
