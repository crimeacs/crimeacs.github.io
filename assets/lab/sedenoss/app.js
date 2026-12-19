// Mixes two real earthquake recordings and separates the sum with a small DPRNN, all in the browser.
(() => {
  const embedded = new URLSearchParams(location.search).has("embed");
  if (embedded) document.documentElement.classList.add("embed");
  let ready = false;
  const N = 6000, RATE = 100;
  const $ = (id) => document.getElementById(id);
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const COLORS = { a: css("--highlight"), b: css("--jade"), mix: css("--deep"), quiet: "#aab3c2", warm: css("--warm") };

  const state = { a: 10, b: 14, gap: 10, size: -10, noise: -40, noiseIndex: 0, truth: true };
  let events, noise, meta, session, running = false, queued = false, last = null;

  const unit = (x) => {                      // zero mean, unit RMS
    let mean = 0; for (const v of x) mean += v; mean /= x.length;
    let power = 0; for (const v of x) power += (v - mean) ** 2;
    const rms = Math.sqrt(power / x.length) || 1;
    return Float32Array.from(x, (v) => (v - mean) / rms);
  };
  const shift = (x, samples) => {            // delay (or advance) with zero fill
    const out = new Float32Array(N);
    for (let i = 0; i < N; i++) { const j = i - samples; if (j >= 0 && j < N) out[i] = x[j]; }
    return out;
  };
  const corr = (x, y) => {
    let xy = 0, xx = 0, yy = 0;
    for (let i = 0; i < N; i++) { xy += x[i] * y[i]; xx += x[i] * x[i]; yy += y[i] * y[i]; }
    return xy / (Math.sqrt(xx * yy) || 1);
  };
  const siSdr = (estimate, target) => {      // scale-invariant signal-to-distortion ratio, dB
    let dot = 0, tt = 0;
    for (let i = 0; i < N; i++) { dot += estimate[i] * target[i]; tt += target[i] * target[i]; }
    const k = dot / (tt || 1);
    let signal = 0, error = 0;
    for (let i = 0; i < N; i++) { const s = k * target[i]; signal += s * s; error += (estimate[i] - s) ** 2; }
    return 10 * Math.log10(signal / (error || 1e-12));
  };

  function build() {
    const ea = meta.events[state.a], eb = meta.events[state.b];
    const a = unit(events[state.a]);
    const delay = Math.round((ea.p + state.gap - eb.p) * RATE);     // B's P lands `gap` seconds after A's P
    const b = shift(unit(events[state.b]), delay).map((v) => v * 10 ** (state.size / 20));
    const noisy = state.noise > -40;
    const n = noisy ? unit(noise[state.noiseIndex]).map((v) => v * 10 ** (state.noise / 20)) : new Float32Array(N);
    const mix = new Float32Array(N);
    for (let i = 0; i < N; i++) mix[i] = a[i] + b[i] + n[i];
    return { a, b, mix, pa: ea.p, sa: ea.s, pb: ea.p + state.gap, sb: ea.p + state.gap + (eb.s - eb.p) };
  }

  function draw(canvas, layers, marks = []) {
    const ratio = window.devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
    const g = canvas.getContext("2d");
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w, h);
    g.strokeStyle = "#e3e8f0"; g.lineWidth = 1;
    for (let s = 10; s < 60; s += 10) { const x = Math.round((s / 60) * w) + .5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    let peak = 1e-9;
    for (const layer of layers) if (layer.scale !== false) for (const v of layer.data) peak = Math.max(peak, Math.abs(v));
    for (const layer of layers) {
      g.fillStyle = layer.color; g.globalAlpha = layer.alpha ?? 1;
      const per = N / w;
      for (let x = 0; x < w; x++) {
        let lo = Infinity, hi = -Infinity;
        for (let i = Math.floor(x * per), end = Math.min(N, Math.ceil((x + 1) * per)); i < end; i++) {
          const v = layer.data[i]; if (v < lo) lo = v; if (v > hi) hi = v;
        }
        const y0 = h / 2 - (hi / peak) * (h / 2 - 6), y1 = h / 2 - (lo / peak) * (h / 2 - 6);
        g.fillRect(x, y0, 1, Math.max(1, y1 - y0));
      }
    }
    g.globalAlpha = 1;
    for (const mark of marks) {
      const x = Math.round((mark.t / 60) * w) + .5;
      if (x < 0 || x > w) continue;
      g.strokeStyle = mark.color; g.lineWidth = 1.5; g.setLineDash(mark.dash ? [3, 3] : []);
      g.beginPath(); g.moveTo(x, 4); g.lineTo(x, h - 4); g.stroke(); g.setLineDash([]);
      g.fillStyle = mark.color; g.font = "600 10px ui-monospace, Menlo, monospace"; g.fillText(mark.label, x + 3, 13);
    }
  }

  function render(scene, result) {
    const marks = [
      { t: scene.pa, color: COLORS.a, label: "P" }, { t: scene.sa, color: COLORS.a, label: "S", dash: true },
      { t: scene.pb, color: COLORS.b, label: "P" }, { t: scene.sb, color: COLORS.b, label: "S", dash: true },
    ];
    draw($("c-mix"), [{ data: scene.mix, color: COLORS.mix }], marks);
    const truthA = state.truth ? [{ data: scene.a, color: COLORS.quiet, alpha: .75 }] : [];
    const truthB = state.truth ? [{ data: scene.b, color: COLORS.quiet, alpha: .75 }] : [];
    if (!result) { draw($("c-a"), truthA); draw($("c-b"), truthB); return; }
    draw($("c-a"), [...truthA, { data: result.outA, color: COLORS.a, alpha: .82 }], marks.slice(0, 2));
    draw($("c-b"), [...truthB, { data: result.outB, color: COLORS.b, alpha: .82 }], marks.slice(2));
    const pct = (v) => `${Math.round(Math.max(0, v) * 100)}% match`;
    $("score-a").textContent = pct(result.ca);
    $("score-b").textContent = pct(result.cb);
    const good = (v) => v >= .8;
    let text;
    if (good(result.ca) && good(result.cb)) text = `<b class="good">Both recovered.</b> Each output follows the recording the model never saw.`;
    else if (good(result.ca)) text = `<b class="bad">A recovered, B lost.</b> The smaller earthquake is ${Math.round(-state.size)} dB below the larger one here; well below it.`;
    else if (shown === "dprnn-paper" && !good(result.cb)) text = `<b class="bad">The 2021 settings struggle here.</b> Pick another model in the race to compare.`;
    else if (good(result.cb)) text = `<b class="bad">B recovered, A lost.</b>`;
    else text = `<b class="bad">Neither comes out cleanly.</b> Move them apart or change their sizes.`;
    $("verdict").innerHTML = text;
    $("timing").textContent = result.stored ? "Shown: a stored result while the model loads." : `Shown: ${MODELS.find((m) => m.id === shown).name.toLowerCase()}, 60 s of signal in ${result.ms.toFixed(0)} ms on your device.`;
  }

  const MODELS = [
    { id: "dprnn-3", name: "Released model, 2026", note: "3 blocks · 0.81 M weights · trained on small events under large ones", file: "assets/dprnn-3.onnx" },
    { id: "dprnn-1", name: "Same network as the paper, new loss", note: "1 block · 0.33 M weights", file: "assets/dprnn-1.onnx" },
    { id: "dprnn-paper", name: "2021 paper settings", note: "1 block · 0.33 M weights", file: "assets/dprnn-paper.onnx" },
  ];
  let shown = "dprnn-3";
  const results = {};                         // model id -> result for the current scene

  async function run(model, scene) {
    const began = performance.now();
    const input = new ort.Tensor("float32", scene.mix, [1, N]);
    const output = (await model.session.run({ [model.session.inputNames[0]]: input }))[model.session.outputNames[0]];
    const ms = performance.now() - began;
    const count = output.dims[1], outs = [];
    for (let k = 0; k < count; k++) outs.push(output.data.slice(k * N, (k + 1) * N));
    // The model does not know which output is which earthquake: match by similarity.
    // Sign is ignored for matching, because a network trained on a sign-blind loss may flip it.
    let best = null;
    for (let i = 0; i < count; i++) for (let j = 0; j < count; j++) {
      if (i === j) continue;
      const score = Math.abs(corr(outs[i], scene.a)) + Math.abs(corr(outs[j], scene.b));
      if (!best || score > best.score) best = { score, i, j };
    }
    const ca = corr(outs[best.i], scene.a), cb = corr(outs[best.j], scene.b);
    const flip = (x, c) => (c < 0 ? x.map((v) => -v) : x);
    return { key: key(), outA: flip(outs[best.i], ca), outB: flip(outs[best.j], cb), ca: Math.abs(ca), cb: Math.abs(cb),
             flipped: ca < 0 || cb < 0, ms };
  }

  function race() {
    const rows = MODELS.map((m) => ({ m, r: results[m.id] && results[m.id].key === key() ? results[m.id] : null }));
    rows.sort((x, y) => (y.r ? y.r.ca + y.r.cb : -1) - (x.r ? x.r.ca + x.r.cb : -1));
    const pct = (v) => `${Math.round(Math.max(0, v) * 100)}%`;
    $("race").innerHTML = rows.map(({ m, r }, i) => `<li><button data-model="${m.id}" aria-pressed="${m.id === shown}">
      <span class="rank">${r ? i + 1 : "·"}</span><span>${m.name}<small>${m.note}${r && r.flipped ? " · returned upside down" : ""}</small></span>
      <span class="nums">${r ? `<b>${pct(r.ca)}</b> · <b>${pct(r.cb)}</b>` : m.session ? "…" : "loading"}</span></button></li>`).join("");
    $("race").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { shown = b.dataset.model; race(); paint(); }));
  }
  let scene = null;
  function paint() {
    const r = results[shown];
    last = r && r.key === key() ? r : null;
    render(scene, last);
  }

  async function separate() {
    if (running) { queued = true; return; }
    running = true;
    scene = build();
    const mine = key();
    paint(); race();
    const order = [...MODELS].sort((x, y) => (y.id === shown) - (x.id === shown));
    for (const model of order) {
      if (!model.session || queued) continue;
      results[model.id] = await run(model, scene);
      if (model.id === shown) paint();
      race();
    }
    if (key() === mine && results[shown]) window.__demo = { ...state, shown, ...Object.fromEntries(MODELS.map((m) => [m.id, results[m.id] && [results[m.id].ca, results[m.id].cb, results[m.id].ms]])) };
    running = false;
    if (queued) { queued = false; separate(); }
  }
  const key = () => JSON.stringify(state);

  function labels() {
    const describe = (e) => `M ${e.magnitude.toFixed(1)} · ${Math.round(e.distance_km)} km away`;
    $("meta-a").textContent = describe(meta.events[state.a]);
    $("meta-b").textContent = describe(meta.events[state.b]);
    $("o-gap").textContent = `${state.gap.toFixed(1)} s`;
    $("o-size").textContent = state.size === 0 ? "the same size as A" : `${Math.abs(state.size)} dB ${state.size < 0 ? "smaller than" : "larger than"} A`;
    $("o-noise").textContent = state.noise <= -40 ? "off" : `${-state.noise} dB below A`;
    $("mix-note").textContent = "drag to move B";
    for (const id of ["gap", "size", "noise"]) $(id).value = state[id];
    $("truth").checked = state.truth;
  }
  const update = (patch, preset = null) => {
    Object.assign(state, patch);
    document.querySelectorAll("[data-preset]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.preset === preset)));
    labels(); separate();
  };

  const PRESETS = {
    apart: { gap: 18, size: -6, noise: -40 },
    close: { gap: 3, size: -6, noise: -40 },
    buried: { gap: 6, size: -20, noise: -40 },
  };

  function wire() {
    for (const id of ["gap", "size", "noise"]) $(id).addEventListener("input", (e) => update({ [id]: Number(e.target.value) }));
    $("truth").addEventListener("change", (e) => update({ truth: e.target.checked }));
    document.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => update(PRESETS[b.dataset.preset], b.dataset.preset)));
    document.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", () => {
      const which = b.dataset.step, other = which === "a" ? "b" : "a";
      let next = state[which];
      do { next = (next + 1) % meta.events.length; } while (next === state[other]);
      update({ [which]: next });
    }));
    const canvas = $("c-mix");
    let drag = null;
    canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, gap: state.gap }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const seconds = ((e.clientX - drag.x) / canvas.clientWidth) * 60;
      update({ gap: Math.min(30, Math.max(0, Math.round((drag.gap + seconds) * 2) / 2)) });
    });
    const end = () => { drag = null; };
    canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);
    window.addEventListener("resize", () => separate());
  }


  // ---------- benchmark sections ----------
  const FAMILY = { dprnn: { color: "#184ec6", label: "Dual-path RNN (this work)" }, transformer: { color: "#00916c", label: "Transformer (comparison)" },
                   baseline: { color: "#8a94a6", label: "Existing methods" } };
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };

  function heat(target, cells, arm) {
    const spacings = [...new Set(cells.map((c) => c.spacing))].sort((a, b) => a - b);
    const ratios = [...new Set(cells.map((c) => c.ratio))].sort((a, b) => b - a);
    const box = $(target); box.innerHTML = "";
    box.append(el(`<span class="lab-y"></span>`));
    for (const s of spacings) box.append(el(`<span class="lab-x">${s} s</span>`));
    for (const r of ratios) {
      box.append(el(`<span class="lab-y">${r === 0 ? "same" : `${r} dB`}</span>`));
      for (const s of spacings) {
        const cell = cells.find((c) => c.spacing === s && c.ratio === r), v = cell[arm].p;
        const light = 97 - v * 62;                      // one hue, light to dark
        const b = el(`<button style="background:hsl(221 78% ${light}%);color:${light < 62 ? "#fff" : "#172134"}"
          aria-label="${s} seconds apart, ${r === 0 ? "same size" : `${-r} dB smaller`}: found ${Math.round(v * 100)}%. Load into the lab.">${Math.round(v * 100)}%</button>`);
        b.addEventListener("click", () => { update({ gap: s, size: r, noise: -40 }); document.querySelector(".lab").scrollIntoView({ behavior: "smooth", block: "start" }); });
        box.append(b);
      }
    }
  }

  function board(data) {
    const tasks = { aftershock: "Small earthquake under a large one", separate: "Two earthquakes", denoise: "Earthquake from noise", mixed: "Either, unlabelled" };
    let current = "aftershock";
    const show = () => {
      const t = data[current], top = Math.max(...t.rows.map((r) => r.hi)) * 1.04;
      $("tabs").innerHTML = Object.entries(tasks).map(([k, v]) => `<button role="tab" aria-selected="${k === current}" data-task="${k}">${v}</button>`).join("");
      $("tabs").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { current = b.dataset.task; show(); }));
      $("bars").innerHTML = t.rows.map((r) => `<div class="bar-row" title="${r.name}: ${r.value} dB (95% interval ${r.lo} to ${r.hi})">
        <span class="name">${r.name}</span>
        <span class="track-bar"><span class="fill" style="width:${(Math.max(r.value, 0) / top) * 100}%;background:${FAMILY[r.family].color}"></span>
          <span class="ci" style="left:${(r.lo / top) * 100}%;width:${((r.hi - r.lo) / top) * 100}%"></span></span>
        <span class="val">${r.value.toFixed(2)} dB</span></div>`).join("") +
        `<p class="bar-note">${t.n.toLocaleString()} held-out mixtures · ${t.hours} h of training per model on one GPU</p>`;
      $("board-table").innerHTML = `<table><tr><th>Model</th><th>dB</th><th>95% interval</th><th>waveform match</th></tr>${t.rows.map((r) =>
        `<tr><td>${r.name}</td><td>${r.value.toFixed(2)}</td><td>${r.lo} to ${r.hi}</td><td>${r.cc}</td></tr>`).join("")}</table>`;
    };
    $("legend").innerHTML = Object.values(FAMILY).map((f) => `<span><i style="background:${f.color}"></i>${f.label}</span>`).join("");
    show();
  }

  function tiles(r) {
    const pct = (k) => Math.round((r.picks[k] / r.analyst_picks) * 100);
    $("tiles").innerHTML = [
      [`${pct("recorded")}% <span>→</span> ${pct("dprnn")}%`, `of the ${r.analyst_picks.toLocaleString()} arrivals picked by human analysts are found automatically, before and after separation.`],
      [`${r.events.recorded.found} <span>→</span> ${r.events.dprnn.found}`, `of the ${r.catalogue} catalogued earthquakes are found by the network of stations, under a rule strict enough that chance produces almost none. Human picks give ${r.events.analyst.found}.`],
      [`${Math.round(r.by_magnitude["M 0-2"].recorded * 100)}% <span>→</span> ${Math.round(r.by_magnitude["M 0-2"].dprnn * 100)}%`, `for the smallest earthquakes (below magnitude 2), where the gain is largest.`],
    ].map(([big, text]) => `<div class="tile"><div class="big">${big}</div><p>${text}</p></div>`).join("");
  }

  function curve(points) {
    const series = [["recorded", "Recording as it is", "#8a94a6"], ["dprnn", "After separation", "#184ec6"]];
    const W = 860, H = 340, m = { l: 46, r: 190, t: 14, b: 42 };
    const xs = points.map((p) => p.db), x0 = Math.min(...xs), x1 = Math.max(...xs);
    const X = (v) => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r), Y = (v) => m.t + (1 - v) * (H - m.t - m.b);
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Detection probability against the size of the added earthquake relative to the local background">`;
    for (const g of [0, .25, .5, .75, 1]) svg += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(g)}" y2="${Y(g)}" stroke="#e0e6ee"/><text x="${m.l - 8}" y="${Y(g) + 4}" text-anchor="end" font-size="11" fill="#535f70" font-family="ui-monospace,Menlo,monospace">${g * 100}%</text>`;
    for (const p of points) if (Math.round(p.db * 2) % 12 === 3) svg += `<text x="${X(p.db)}" y="${H - m.b + 18}" text-anchor="middle" font-size="11" fill="#535f70" font-family="ui-monospace,Menlo,monospace">${Math.round(p.db)} dB</text>`;
    svg += `<text x="${(m.l + W - m.r) / 2}" y="${H - 4}" text-anchor="middle" font-size="12" fill="#535f70">size of the hidden earthquake relative to the shaking around it</text>`;
    const ends = [];
    for (const [k, label, color] of series) {
      svg += `<path d="${points.map((p, i) => `${i ? "L" : "M"}${X(p.db)},${Y(p[k])}`).join("")}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;
      for (const p of points) svg += `<circle cx="${X(p.db)}" cy="${Y(p[k])}" r="3" fill="${color}" stroke="#fff" stroke-width="1.5"/>`;
      ends.push({ label, color, y: Y(points[6][k]) });
    }
    ends.sort((a, b) => a.y - b.y).forEach((e, i) => { const y = m.t + 120 + i * 20;
      svg += `<circle cx="${W - m.r + 16}" cy="${y - 4}" r="4" fill="${e.color}"/><text x="${W - m.r + 26}" y="${y}" font-size="12" fill="#172134">${e.label}</text>`; });
    svg += `<line id="hair" y1="${m.t}" y2="${H - m.b}" stroke="#172134" stroke-width="1" visibility="hidden"/><rect id="hit" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}" fill="transparent"/></svg>`;
    const box = $("curve"); box.innerHTML = svg;
    const tip = el(`<div class="tip" hidden></div>`); box.append(tip);
    const hit = box.querySelector("#hit"), hair = box.querySelector("#hair");
    hit.addEventListener("pointermove", (e) => {
      const rect = box.querySelector("svg").getBoundingClientRect(), vx = ((e.clientX - rect.left) / rect.width) * W;
      const p = points.reduce((best, q) => (Math.abs(X(q.db) - vx) < Math.abs(X(best.db) - vx) ? q : best));
      hair.setAttribute("x1", X(p.db)); hair.setAttribute("x2", X(p.db)); hair.setAttribute("visibility", "visible");
      tip.hidden = false; tip.style.left = `${(X(p.db) / W) * rect.width}px`; tip.style.top = `${(Y(p.dprnn) / H) * rect.height}px`;
      tip.innerHTML = `${p.db} dB · ${p.n} added<br>recording ${Math.round(p.recorded * 100)}%<br>after separation ${Math.round(p.dprnn * 100)}%`;
    });
    hit.addEventListener("pointerleave", () => { tip.hidden = true; hair.setAttribute("visibility", "hidden"); });
    $("curve-table").innerHTML = `<table><tr><th>size (dB)</th><th>added</th><th>recording</th><th>after separation</th></tr>${points.map((p) =>
      `<tr><td>${p.db}</td><td>${p.n}</td><td>${Math.round(p.recorded * 100)}%</td><td>${Math.round(p.dprnn * 100)}%</td></tr>`).join("")}</table>`;
  }

  function benchmarks(data) {
    heat("heat-recorded", data.overlap.grid, "recorded");
    heat("heat-dprnn", data.overlap.grid, "dprnn");
    board(data.leaderboard); tiles(data.ridgecrest); curve(data.injection.curve);
  }

  async function load() {
    const int16 = async (url) => new Int16Array(await (await fetch(url)).arrayBuffer());
    const [e, n, m] = await Promise.all([int16("assets/events.i16"), int16("assets/noise.i16"), fetch("assets/meta.json").then((r) => r.json())]);
    meta = m;
    events = meta.events.map((_, i) => Float32Array.from(e.subarray(i * N, (i + 1) * N)));
    noise = Array.from({ length: meta.n_noise }, (_, i) => Float32Array.from(n.subarray(i * N, (i + 1) * N)));
    wire(); labels();
    // Show the opening example at once from a stored result; the model replaces it when it has loaded.
    scene = build();
    const opening = key();
    paint();
    fetch("assets/first.f32").then((r) => r.arrayBuffer()).then((buffer) => {
      if (key() !== opening || results[shown]) return;
      const stored = new Float32Array(buffer), outA = stored.slice(0, N), outB = stored.slice(N);
      results[shown] = { key: opening, outA, outB, ca: Math.abs(corr(outA, scene.a)), cb: Math.abs(corr(outB, scene.b)), flipped: false, ms: 0, stored: true };
      paint(); race();
    }).catch(console.error);
    $("status").textContent = "loading the model so you can change the mix…";
    if (!embedded) fetch("assets/benchmarks.json").then((r) => r.json()).then(benchmarks).catch(console.error);
    try {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "ort/ort.wasm.min.js"; script.onload = resolve; script.onerror = reject;
        document.head.append(script);
      });
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.wasmPaths = new URL("ort/", location.href).href;
    } catch (error) {
      $("status").textContent = "The model could not be loaded in this browser.";
      console.error(error);
      return;
    }
    for (const model of embedded ? MODELS.filter((m) => m.id === shown) : MODELS) {
      try {
        model.session = await ort.InferenceSession.create(model.file, { executionProviders: ["wasm"] });
        if (model.id === shown) { ready = true; $("status").textContent = "separated in your browser"; }
        separate();
      } catch (error) {
        if (model.id === shown) $("status").textContent = "The model could not be loaded in this browser.";
        console.error(error);
      }
    }
  }
  load();
})();
