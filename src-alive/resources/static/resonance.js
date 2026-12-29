"use strict";
const soundBus = new WeakMap();
let ambient5 = null;
function quiet5() {
  return document.body.classList.contains("focus4") && pref.concentration === "quiet";
}
function tone(name, options = pref) {
  if (
    !ac ||
    options.mute ||
    quiet5() ||
    options.pack === "silent" ||
    options.disabled.includes(name) ||
    !sounds[name]
  )
    return;
  const move = ["move", "capture", "castle", "promo", "passant", "check", "mate", "illegal"].includes(name);
  const category = move
    ? "movesVolume"
    : name === "low"
      ? "clockVolume"
      : ["win", "loss", "draw", "champion"].includes(name)
        ? "resultVolume"
        : ["right", "wrong", "daily"].includes(name)
          ? "puzzleVolume"
          : "alertVolume";
  const pack = options.pack,
    volume = (options.volume * options[category]) / 10000;
  if (!(volume > 0)) return;
  let state = soundBus.get(ac);
  if (!state) {
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.003;
    limiter.connect(ac.destination);
    state = { limiter, last: new Map(), voices: new Set() };
    soundBus.set(ac, state);
  }
  const now = ac.currentTime;
  const scope=options.audioScope||'game',fingerprint=scope+':'+name;
  if ((!options.flowUnique && now - (state.last.get(fingerprint) ?? -1) < 0.065) || state.voices.size > 12) return;
  state.last.set(fingerprint, now);
  const notes = sounds[name].slice(1);
  const wooden = pack === "wood",
    dry = pack === "tournament" || pack === "minimal";
  const strike = ["move", "castle", "passant", "capture"].includes(name);
  const limit = dry && strike ? (name === "castle" ? 2 : 1) : notes.length;
  notes.slice(0, limit).forEach((v, i) => {
    const t = now + i * (strike ? 0.037 : 0.073);
    const osc = ac.createOscillator(),
      env = ac.createGain();
    osc.cclAudioScope=scope;
    const freq =
      v * ({ wood: 1.38, classic: 0.82, digital: 1.48, minimal: 1.06, tournament: 0.88 }[pack] || 1);
    const duration = (strike ? 0.106 : 0.252) * (dry ? 0.63 : 1) * (wooden ? 0.85 : 1);
    osc.type = pack === "digital" || (pack === "original" && strike) ? "triangle" : "sine";
    osc.frequency.setValueAtTime(freq, t);
    if (strike) osc.frequency.exponentialRampToValueAtTime(freq * (wooden ? 0.42 : 0.82), t + duration * 0.6);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(
      (volume * (dry ? 0.12 : 0.185)) / (1 + i * 0.17),
      t + (strike ? 0.002 : 0.009),
    );
    env.gain.exponentialRampToValueAtTime(0.00001, t + duration);
    osc.connect(env);
    env.connect(state.limiter);
    osc.onended = () => {
      state.voices.delete(osc);
      osc.disconnect();
      env.disconnect();
    };
    state.voices.add(osc);
    osc.start(t);
    osc.stop(t + duration + 0.008);
  });
}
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
  const owner = f.board === 'mindBoard' && typeof MindReview !== 'undefined' ? MindReview.state.g : game;
  const rotated = f.board === 'mindBoard' ? document.querySelector('#mindBoard [data-sq]')?.dataset.sq === 'h1' : flipped;
  moveSound(f.move, {...pref,audioSide:owner?.local ? (rotated ? 'black' : 'white') : owner?.side});
  if (f.board === "chessboard" && f.move.san?.includes("#") && !pref.disabled.includes("mate")) endSound.mateGame = f.context;
});
function ambience5(mode) {
  if (!ac) return;
  if (ambient5) {
    const old = ambient5;
    old.g.gain.setTargetAtTime(0, ac.currentTime, 0.065);
    old.src.stop(ac.currentTime + 0.4);
    ambient5 = null;
  }
  if (!mode || mode === "none" || pref.mute || pref.pack === "silent" || quiet5()) return;
  const src = ac.createBufferSource(),
    g = ac.createGain(),
    filter = ac.createBiquadFilter();
  const buf = ac.createBuffer(1, ac.sampleRate * 7, ac.sampleRate),
    samples = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < samples.length; i++) {
    const white = Math.random() * 2 - 1;
    last = 0.93 * last + 0.07 * white;
    samples[i] = mode === "rain" ? white * 0.28 : last;
  }
  filter.type = "lowpass";
  filter.frequency.value = mode === "rain" ? 3300 : 740;
  src.buffer = buf;
  src.loop = true;
  src.onended = () => {
    src.disconnect();
    filter.disconnect();
    g.disconnect();
  };
  src.connect(filter);
  filter.connect(g);
  g.connect(ac.destination);
  g.gain.value = 0;
  g.gain.setTargetAtTime((pref.ambientVolume * pref.volume) / 10000, ac.currentTime, 0.2);
  src.start();
  ambient5 = { src, g, mode };
}
function readOptions5() {
  const o = { ...pref, disabled: [] };
  for (const e of $$("[data-pref]"))
    o[e.dataset.pref] = e.type === "checkbox" ? e.checked : e.type === "range" ? +e.value : e.value;
  return o;
}
function theme5(o, target) {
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
