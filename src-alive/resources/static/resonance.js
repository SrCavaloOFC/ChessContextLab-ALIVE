"use strict";
let ambient5=null;
function quiet5() {
  return document.body.classList.contains("focus4") && pref.concentration === "quiet";
}
function tone(){return false;}
function moveSound(m) {
  if (!m) return;
  const san = m.san || "";
  tone(
    san.includes("#")
      ? "mate"
      : san.includes("+")
        ? "check"
        : san.startsWith("O-")
          ? "castle"
          : san.includes("=")
            ? "promo"
            : m.passant
              ? "passant"
              : san.includes("x")
                ? "capture"
                : "move",
  );
}
const flowSoundEvents = new Set();
addEventListener("flow:land", e => {
  const f = e.detail;
  if (!f.sound || !f.move || flowSoundEvents.has(f.key) || document.hidden) return;
  if (f.board === "chessboard" && !$("#portal").hidden) return;
  flowSoundEvents.add(f.key);
  if (flowSoundEvents.size > 256) flowSoundEvents.delete(flowSoundEvents.values().next().value);
  const review=f.board==='mindBoard'||f.board==='puzzleCoachBoard'||(f.board==='chessboard'&&game?.finished);
  if(review)ContextResonance.cancel('review');
  const owner = f.board === 'mindBoard' && typeof MindReview !== 'undefined' ? MindReview.state.g : game;
  const rotated = f.board === 'mindBoard' ? document.querySelector('#mindBoard [data-sq]')?.dataset.sq === 'h1' : flipped;
  moveSound(f.move, {...pref,audioScope:review?'review':'game',audioReview:review,audioSide:owner?.local ? (rotated ? 'black' : 'white') : owner?.side});
  if (f.board === "chessboard" && f.move.san?.includes("#") && !pref.disabled.includes("end")) endSound.mateGame = f.context;
});
function ambience5(){if(ambient5){try{ambient5.src.stop();}catch(_){}ambient5=null;}}
function readOptions5() {
  const o = { ...pref, disabled: [] };
  for (const e of $$("[data-pref]"))
    o[e.dataset.pref] = e.type === "checkbox" ? e.checked : e.type === "range" ? +e.value : e.value;
  return o;
}
function theme5(o, target) {
  BoardSkins.apply(target,o);
  target.style.setProperty('--entalhe-edge',o.edges?'2.6':'1.7');
  target.dataset.squares = o.squares;
  target.dataset.shadows = String(o.shadows);
  target.dataset.edges = String(o.edges);
  target.style.setProperty("--pieceScale", Math.min(100, Math.max(65, +o.pieceScale || 91)) + "%");
  target.style.setProperty("--customA", /^#[a-f0-9]{6}$/i.test(o.lightColor) ? o.lightColor : "#e2ece1");
  target.style.setProperty("--customB", /^#[a-f0-9]{6}$/i.test(o.darkColor) ? o.darkColor : "#547e76");
}
function preview5() {
  const o = readOptions5(),
    box = $("#miniTheme");
  if (!box) return;
  theme5(o, box);
  box.dataset.pieces = o.pieces;
  box.style.setProperty("--choice", o.highlight);
  if (box.dataset.renderedFamily!==o.pieces) {
    box.dataset.renderedFamily=o.pieces;
    box.innerHTML = [..."kbnrRBKN"]
      .map((p, i) => `<span class="square ${(i + (i >> 2)) % 2 ? "dark" : ""}">${piece(p,o.pieces)}</span>`)
      .join("");
  }
}
function enableScene5() {
  const m = $("#soundscape");
  m.onchange = () => {
    wake();
    ambience5(m.value);
    if (!ambient5 && m.value !== "none") {
      m.value = "none";
      message("Confira o volume, o modo silêncio e o perfil de foco.");
    }
  };
}
