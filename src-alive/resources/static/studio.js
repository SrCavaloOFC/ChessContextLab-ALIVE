"use strict";
// GIF89a. Paleta de 256 cores com os tons locais mais usados primeiro.
function gif5(w, h, delay) {
  const parts = [],
    u = (n) => [n & 255, n >> 8],
    put = (...args) => parts.push(new Uint8Array(args));
  const str = (s) => Array.from(s, (c) => c.charCodeAt(0));
  put(...str("GIF89a"), ...u(w), ...u(h), 247, 0, 0);
  const table = [
    "101417",
    "192025",
    "1a2024",
    "76e1c4",
    "548078",
    "e2ebe1",
    "ffcf7f",
    "fffdf5",
    "242a32",
    "f0f4f4",
    "a0adb4",
    "c3ae83",
    "efe0c3",
    "755d47",
    "10151b",
    "bfc8cb",
  ].map((x) => x.match(/../g).map((v) => parseInt(v, 16)));
  for (let i = 0; i < 240; i++)
    table.push([
      Math.round((i % 6) * 51),
      Math.round(((Math.floor(i / 6) % 8) * 255) / 7),
      Math.floor(i / 48) * 63,
    ]);
  for (const col of table) put(...col);
  put(33, 255, 11, ...str("NETSCAPE2.0"), 3, 1, 0, 0, 0);
  const seen = new Map();
  function index(r, g, b) {
    const k = (r << 16) | (g << 8) | b;
    if (seen.has(k)) return seen.get(k);
    let best = Infinity,
      at = 0;
    for (let i = 0; i < table.length; i++) {
      const v = table[i],
        d = (r - v[0]) ** 2 + (g - v[1]) ** 2 + (b - v[2]) ** 2;
      if (d < best) {
        at = i;
        best = d;
        if (!d) break;
      }
    }
    seen.set(k, at);
    return at;
  }
  function frame(pixels, last) {
    put(33, 249, 4, 4, ...u(last ? 200 : delay), 0, 0, 44, 0, 0, 0, 0, ...u(w), ...u(h), 0, 8);
    const dict = new Map(),
      data = [];
    let next = 258,
      width = 9,
      bits = 0,
      buf = 0;
    function emit(x) {
      buf |= x << bits;
      bits += width;
      while (bits >= 8) {
        data.push(buf & 255);
        buf >>>= 8;
        bits -= 8;
      }
    }
    emit(256);
    let p = index(pixels[0], pixels[1], pixels[2]);
    for (let i = 4; i < pixels.length; i += 4) {
      const s = index(pixels[i], pixels[i + 1], pixels[i + 2]),
        key = p * 256 + s;
      if (dict.has(key)) {
        p = dict.get(key);
        continue;
      }
      emit(p);
      p = s;
      if (next === 1 << width && width < 12) width++;
      if (next < 4096) dict.set(key, next++);
      else {
        emit(256);
        dict.clear();
        width = 9;
        next = 258;
      }
    }
    emit(p);
    if (next === 1 << width && width < 12) width++;
    emit(257);
    if (bits) data.push(buf & 255);
    for (let i = 0; i < data.length; i += 255) {
      const block = data.slice(i, i + 255);
      put(block.length, ...block);
    }
    put(0);
  }
  return { frame, finish: () => new Blob([...parts, new Uint8Array([59])], { type: "image/gif" }) };
}
function saveMedia5(blob, ext) {
  if (!blob?.size) return message("O navegador não gerou o arquivo.");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "ChessContextLab-ALIVE." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function studio5(g, start) {
  const boardTheme=BoardSkins.get(pref.squares);let boardImage=null;
  const images = {},
    media =
      !!window.MediaRecorder &&
      MediaRecorder.isTypeSupported("video/webm") &&
      HTMLCanvasElement.prototype.captureStream;
  const modal = modal5(
    "Context Studio",
    `<div class="studio5"><canvas aria-label="Prévia da posição"></canvas><div>
 <div class="pair">${optionField("Formato", "ratio5", { 1: "Quadrado", 0.8: "Publicação 4:5", 0.5625: "Story 9:16", 1.77778: "Horizontal 16:9" }, "1")}${optionField("Tabuleiro", "theme5", { table: "Tabuleiro selecionado", jade: "Jade", nut: "Nogueira" }, boardTheme ? "table" : "jade")}</div>
 <div class="pair">${input4("px5", "Largura em pixels", 'type="number" min="480" max="2160" value="1080"')}${optionField("Segundos por lance", "speed5", { 300: "0,3", 750: "0,75", 1500: "1,5" }, 750)}</div>
 <label><span id="at5"></span><input type="range" id="step5" min="0" max="${g.history.length}" value="${start}"></label>
 <div class="mini4"><button id="prev5" class="text">Anterior</button><button id="auto5" class="soft">Reproduzir</button><button id="next5" class="text">Próximo</button></div>
 <div class="mini4">${[
   ["names", "Nomes"],
   ["stats", "Estatísticas"],
   ["rating", "Rating tático"],
   ["turn", "Girar"],
 ]
   .map(
     ([id, t]) =>
       `<label class="checkPref"><input type="checkbox" id="${id}5" ${id === "stats" ? "checked" : ""}>${t}</label>`,
   )
   .join("")}</div>
 ${input4("subtitle5", "Comentário opcional", 'maxlength="65"')}
 <div class="mini4"><button id="png5" class="primary">PNG</button><button id="jpg5" class="soft">JPEG</button><button id="gif5" class="soft">GIF</button>${media ? '<button id="webm5" class="soft">WebM</button>' : ""}</div>
 <small id="exportMsg5" role="status">Animações de até 180 meios-lances a partir da posição escolhida. Volte ao início para incluir a abertura.</small></div></div>`,
  );
  modal.classList.add("media5");
  const canvas = modal.querySelector("canvas"),
    step = $("#step5"),
    ctrl = $$(".studio5 button,.studio5 input,.studio5 select"),
    msg = $("#exportMsg5");
  const disable = (x) => ctrl.forEach((b) => (b.disabled = x));
  disable(true);
  let loop,
    aborted = false,
    rec;
  function stop() {
    clearInterval(loop);
    loop = null;
    modal.querySelector("#auto5").textContent = "Reproduzir";
  }
  modal.addEventListener("close", () => {
    aborted = true;
    stop();
    if (rec?.state === "recording") rec.stop();
  });
  await Promise.all(
    [..."prnbqkPRNBQK!"].map(async (p) => {
      const img = new Image();
      let drawing = p === "!" ? "" : piece(p);
      const raster = p === "!" ? "" : PieceSkins.image(p, activePieceFamily);
      if (raster) {
        // An SVG loaded as an image cannot load other relative resources.
        // Embed the local pixels so PNG, GIF and video share the board skin.
        const response = await fetch(raster);
        if (!response.ok) throw Error("Não foi possível carregar a peça para exportar.");
        const blob = await response.blob();
        const data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(Error("Não foi possível preparar a peça para exportar."));
          reader.readAsDataURL(blob);
        });
        drawing = drawing.replace('href="' + raster + '"', 'href="' + data + '"');
      }
      img.src =
        p === "!"
          ? "/static/knight.svg"
          : "data:image/svg+xml;charset=utf-8," +
            encodeURIComponent(
              drawing
                .replace(
                  "<svg ",
                  `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" fill="${isWhite(p) ? "#fffdf5" : "#242a32"}" stroke="${isWhite(p) ? "#192025" : "#10151b"}" `,
                )
                .replaceAll(
                  'class="line"',
                  'fill="none"' + (isWhite(p) ? "" : ' stroke="#bfc8cb" stroke-width="1.75"'),
                ),
            );
      await img.decode();
      images[p] = img;
    }),
  );
  if(boardTheme)boardImage=await BoardSkins.load(boardTheme.id);
  if (aborted) return;
  disable(false);
  const moveTo = (n, w) => {
    step.value = String(n);
    draw(w);
    window.dispatchEvent(new Event('studio:position'));
  };
  function draw(override) {
    const ratio = +$("#ratio5").value,
      w = override || Math.min(2160, Math.max(480, Math.round(+$("#px5").value || 1080))),
      h = Math.round(w / ratio);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true }),
      n = +step.value,
      m = g.history[n - 1],
      set = parseFen(m?.fen || g.initial);
    const wide = ratio > 1,
      S = Math.min(w, h),
      size = Math.floor(Math.min(w * 0.86, h * (wide ? 0.86 : 0.68)) / 8) * 8,
      cell = size / 8;
    const ox = wide ? w - size - 0.07 * h : (w - size) / 2,
      oy = (h - size) / 2;
    const caption = n ? "Lance " + n + " de " + g.history.length + " · " + m.san : "Posição inicial";
    $("#at5").textContent = caption;
    const jade = $("#theme5").value === "jade",
      accent = jade ? "#76e1c4" : "#ffcf7f";
    ctx.fillStyle = "#101417";
    ctx.fillRect(0, 0, w, h);
    const x = wide ? 0.07 * h : ox,
      max = wide ? ox - 2 * x : size;
    function label(s, y, f, color = "#f0f4f4", offset = 0) {
      ctx.font = "750 " + S * f + "px Manrope, sans-serif";
      ctx.fillStyle = color;
      ctx.fillText(s, x + offset, y, max - offset);
    }
    const top = wide ? 0.235 * h : oy * 0.36;
    ctx.drawImage(images["!"], x, top - 0.04 * S, 0.052 * S, 0.052 * S);
    label("CHESS CONTEXT LAB", top, 0.024, accent, 0.066 * S);
    const names = $("#names5").checked
      ? g.local
        ? g.names.White + " × " + g.names.Black
        : pref.name +
          " × " +
          (g.bot != null
            ? dash.bots[g.bot].name
            : ["custom", "branch", "odds", "ending", "engine"].includes(g.mode)
              ? "Stockfish"
              : "Context")
      : modes[g.mode] || (g.source ? "PGN importado" : "Context");
    label(
      names + "   ·   " + (g.result === "*" ? "Encerrada" : g.result),
      wide ? 0.39 * h : oy * 0.79,
      0.043,
    );
    const stats = [];
    if ($("#stats5").checked) {
      stats.push(fmt(g.duration));
      if (g.review?.accuracy != null) stats.push("Precisão " + g.review.accuracy + "%");
    }
    if ($("#rating5").checked && dash.stats.rate != null) stats.push("Tático atual " + dash.stats.rate);
    const base = wide ? 0.56 * h : oy + size + oy * 0.33;
    label(caption, base, 0.031, accent);
    label(stats.join("   ·   "), base + (wide ? 0.075 * S : oy * 0.25), 0.025, "#a0adb4");
    label($("#subtitle5").value, base + (wide ? 0.18 * S : oy * 0.49), 0.025);
    const flipped = $("#turn5").checked,useBoard=$("#theme5").value==="table",boardColors=BoardSkins.palette(pref.squares,pref);
    if(useBoard&&boardImage)ctx.drawImage(boardImage,...boardTheme.crop,ox,oy,size,size);
    for (let i = 0; i < 64; i++) {
      const r = i >> 3,
        c = i % 8,
        sq = files[flipped ? 7 - c : c] + (flipped ? r + 1 : 8 - r),
        q = set[sq],
        left = ox + c * cell,
        top = oy + r * cell;
      if(!(useBoard&&boardImage)){ctx.fillStyle = useBoard ? boardColors[(r+c)%2] : (r + c) % 2 ? (jade ? "#548078" : "#755d47") : jade ? "#e2ebe1" : "#efe0c3";
      ctx.fillRect(left, top, cell + 0.5, cell + 0.5);}
      if (m && [m.uci.slice(0, 2), m.uci.slice(2, 4)].includes(sq)) {
        ctx.fillStyle = m.taken ? "#ff9a5bb0" : "#f9d76996";
        ctx.fillRect(left, top, cell, cell);
      }
      if (q) ctx.drawImage(images[q], left + 0.055 * cell, top + 0.055 * cell, 0.89 * cell, 0.89 * cell);
    }
    if(typeof AnalysisCoach!=='undefined')AnalysisCoach.drawStudio({ctx,ox,oy,cell,flipped,at:n});
  }
  draw();
  for (const f of $$(".studio5 input,.studio5 select"))
    f.oninput = () => {
      stop();
      draw();
      window.dispatchEvent(new Event('studio:position'));
    };
  $("#prev5").onclick = () => {
    stop();
    moveTo(+step.value - 1);
  };
  $("#next5").onclick = () => {
    stop();
    moveTo(+step.value + 1);
  };
  $("#auto5").onclick = () => {
    if (loop) return stop();
    if (+step.value === g.history.length) moveTo(0);
    $("#auto5").textContent = "Pausar";
    loop = setInterval(() => {
      moveTo(+step.value + 1);
      if (+step.value === g.history.length) stop();
    }, +$("#speed5").value);
  };
  for (const ext of ["png", "jpg"])
    $("#" + ext + "5").onclick = () => {
      stop();
      canvas.toBlob((b) => saveMedia5(b, ext), ext === "png" ? "image/png" : "image/jpeg", 0.94);
    };
  async function movie(webm) {
    stop();
    disable(true);
    const from = +step.value === g.history.length ? 0 : +step.value,
      to = Math.min(from + 180, g.history.length),
      delay = +$("#speed5").value;
    const w = Math.round((Math.min(1, +$("#ratio5").value) * (webm ? 960 : 480)) / 2) * 2;
    let stream;
    try {
      draw(w);
      const data = [],
        gif = webm ? null : gif5(canvas.width, canvas.height, delay / 10);
      if (webm) {
        stream = canvas.captureStream(24);
        rec = new MediaRecorder(stream, { mimeType: "video/webm" });
        rec.ondataavailable = (e) => data.push(e.data);
        rec.start();
      }
      for (let i = from; i <= to && !aborted; i++) {
        moveTo(i, w);
        msg.textContent = "Exportando · " + i + " / " + to;
        if (gif)
          gif.frame(canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data, i === to);
        await new Promise((resolve) => setTimeout(resolve, webm ? delay : 10));
      }
      if (aborted) return;
      if (webm)
        await new Promise((resolve) => {
          rec.onstop = resolve;
          rec.stop();
        });
      if (!aborted)
        saveMedia5(webm ? new Blob(data, { type: "video/webm" }) : gif.finish(), webm ? "webm" : "gif");
    } finally {
      stream?.getTracks().forEach((t) => t.stop());
      if (!aborted) {
        disable(false);
        draw();
        msg.textContent = "Trecho selecionado · " + from + " a " + to;
      }
    }
  }
  $("#gif5").onclick = () => movie(false);
  if (media) $("#webm5").onclick = () => movie(true);
  window.dispatchEvent(new CustomEvent('studio:ready',{detail:{modal,canvas,game:g,start,draw,moveTo,stop,controls:ctrl,get aborted(){return aborted;}}}));
}
