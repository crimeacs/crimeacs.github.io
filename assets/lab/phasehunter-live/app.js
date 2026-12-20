// Live ground motion from Hawaii, picked in the browser. The data comes straight from EarthScope and the USGS.
(() => {
  "use strict";
  const { RATE, records, Recording, feed, merge, events } = Seismic;
  const STATION = { code: "AIND", name: "AIND, Mauna Loa", lat: 19.372067, lon: -155.457228 };
  const ARCHIVE = "https://service.earthscope.org/fdsnws/dataselect/1/query", LIVE = "wss://rtserve.earthscope.org/datalink";
  const CATALOG = "https://earthquake.usgs.gov/fdsnws/event/1/query";
  const HOUR = 3600, VIEW = 60, WINDOW = 30 * RATE, HOP = 20, KM_PER_S = 8;
  const COLORS = { p: "#184ec6", s: "#ad4915", ink: "#172134", quiet: "#535f70", grid: "#e0e6ee", trace: "#4a566b" };
  const $ = (id) => document.getElementById(id), query = new URLSearchParams(location.search);
  if (query.has("embed")) document.documentElement.classList.add("embed");
  const now = () => Date.now() / 1000;
  const clock = (t, seconds = true) => new Date(t * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", ...(seconds && { second: "2-digit" }) });
  const ago = (s) => s < 90 ? `${Math.max(0, Math.round(s))} s ago` : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`;

  // `live` is the rolling hour; `past` is a recording loaded from the archive. The detail view shows one of them.
  const fresh = (recording) => ({ recording, picks: [], curves: new Map(), done: new Set(), waiting: 0, total: 0 });
  let live = null, past = null, follow = true, centre = null, ready = false, broken = false, state = "connecting", speed = null, stop = null, hidden = null, chosen = null, touched = false, zoom = false;
  const jobs = new Map(); let number = 0, dirty = true, liveFrom = 0;
  const shown = () => (past && !follow ? past : live);

  const worker = new Worker("worker.js");
  worker.onmessage = ({ data }) => {
    if (data.type === "ready") ready = true;
    if (data.type === "broken") { broken = true; console.error(data.message); }
    const set = jobs.get(data.id);
    if (set) {
      jobs.delete(data.id); set.waiting--;
      if (data.type === "done") {
        speed = speed ? 0.8 * speed + 0.2 * data.took : data.took;
        set.picks = merge(set.picks, data.found);
        set.curves.set(data.from, data.curves);
        if (set.curves.size > 400) set.curves.delete(Math.min(...set.curves.keys()));
      }
      if (set === past && follow === false && !set.waiting) settle(past);
      if (set === live) firstFind();
      lists();
    }
    dirty = true;
  };
  const ask = (set, from, urgent) => {
    if (set.done.has(from)) return false;
    const x = set.recording.window(from, WINDOW); if (!x) return false;
    set.done.add(from); set.waiting++; set.total++; jobs.set(++number, set);
    worker.postMessage({ id: number, from, x, urgent }, [x.buffer]);
    return true;
  };
  const sweep = (set) => { for (let at = set.recording.end - WINDOW; at >= set.recording.zero; at -= HOP * RATE) ask(set, at, false); };

  async function archive(from, to) {
    const t = (s) => new Date(s * 1000).toISOString().slice(0, 19);
    const reply = await fetch(`${ARCHIVE}?net=HV&sta=${STATION.code}&loc=*&cha=HH?&start=${t(from)}&end=${t(to)}`, { signal: AbortSignal.timeout(20000) });
    if (reply.status !== 200) throw new Error(`archive answered ${reply.status}`);
    const found = records(await reply.arrayBuffer());
    if (!found.length) throw new Error("the archive has no data for this time");
    return found;
  }

  async function start() {
    const opened = now();
    live = fresh(new Recording(opened - HOUR, HOUR + 120));
    let filled = false, seen = null;
    stop = feed({
      url: LIVE, match: `^FDSN:HV_${STATION.code}__H_H_[ZNE]/MSEED.*`,
      onState: (s) => { if (s === "live" && state !== "live") mend(seen || opened, 1); state = s; dirty = true; },
      onRecords: (found) => {
        for (const r of found) live.recording.add(r);
        seen = now(); dirty = true;
        if (filled && !document.hidden && live.recording.end - liveFrom >= 5 * RATE) { liveFrom = live.recording.end; ask(live, liveFrom - WINDOW, true); }
      },
    });
    try {
      for (const r of await archive(opened - HOUR, opened + 5)) live.recording.add(r);
      filled = true; sweep(live);
    } catch (error) {
      console.error(error); filled = true;
      if (!live.picks.length) recorded();
    }
    lists(); dirty = true;
  }

  function mend(since, attempt) {                                 // fill the hole between the archive and the feed, then read across it
    setTimeout(async () => {
      const from = Math.round((since - 60) * RATE);
      try { for (const r of await archive(since - 60, now())) live.recording.add(r); } catch (error) { console.error(error); }
      for (let at = live.recording.end - WINDOW; at >= from; at -= 10 * RATE) ask(live, at, true);
      if (live.recording.holes(from) && attempt < 4) mend(since, attempt + 1);
      dirty = true;
    }, 15000 * attempt);
  }

  async function recorded() {                                     // the live source is out of reach: show a saved earthquake
    try {
      const reply = await fetch("recorded.mseed"), found = records(await reply.arrayBuffer());
      open(found, Date.UTC(2026, 11, 20, 15, 15, 42) / 1000, "saved");
    } catch (error) { console.error(error); }
  }
  function open(found, focus, name) {
    const from = Math.min(...found.map((r) => r.time)), to = Math.max(...found.map((r) => r.time + r.samples.length / r.rate));
    past = fresh(new Recording(from, to - from + 1)); past.name = name; past.focus = focus;
    for (const r of found) past.recording.add(r);
    follow = false; centre = focus;
    for (let at = past.recording.zero; at + WINDOW <= past.recording.end; at += 10 * RATE) ask(past, at, true);
    lists(); dirty = true;
  }
  function settle(set) {                                          // centre on the earthquake once the model has read it
    const near = events(set.picks).sort((a, b) => Math.abs(a.p.time - set.focus) - Math.abs(b.p.time - set.focus))[0];
    if (near && Math.abs(near.p.time - set.focus) < 45) centre = (near.p.time + near.s.time) / 2;
  }
  function firstFind() {                                          // start on an earthquake, not on a quiet minute
    if (touched || !follow) return;
    const found = events(live.picks); if (!found.length) return;
    look(found[found.length - 1], false);
  }
  function look(event, byHand = true) { touched = touched || byHand; past = null; follow = false; centre = (event.p.time + event.s.time) / 2; chosen = null; lists(); dirty = true; }

  let quakes = null;
  async function catalogue() {
    try {
      const since = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 19);
      const reply = await fetch(`${CATALOG}?format=geojson&starttime=${since}&latitude=${STATION.lat}&longitude=${STATION.lon}&maxradiuskm=60&orderby=time&limit=12`, { signal: AbortSignal.timeout(20000) });
      quakes = (await reply.json()).features.map((f) => {
        const [lon, lat, depth] = f.geometry.coordinates, y = (lat - STATION.lat) * 111, x = (lon - STATION.lon) * 111 * Math.cos(lat * Math.PI / 180);
        return { time: f.properties.time / 1000, magnitude: f.properties.mag, place: f.properties.place, km: Math.hypot(x, y, depth), id: f.id };
      });
    } catch (error) { console.error(error); quakes = quakes || []; }
    lists();
  }
  async function visit(quake) {
    touched = true; chosen = quake.id; const arrival = quake.time + quake.km / 6.5;
    $("verdict").textContent = "Fetching that recording…"; lists();
    try { const found = await archive(arrival - 60, arrival + 75); if (chosen === quake.id) { open(found, arrival, "catalogue"); chosen = quake.id; lists(); } }
    catch (error) { console.error(error); $("verdict").textContent = "That recording is not available right now. Try another one."; }
  }

  function item(list, title, detail, pressed, click) {
    const li = document.createElement("li"), b = document.createElement("button"), s = document.createElement("span");
    b.textContent = title; s.textContent = detail; b.append(s); b.setAttribute("aria-pressed", pressed); b.addEventListener("click", click); li.append(b); list.append(li);
  }
  let drawn = "";
  function lists() {
    const list = live ? events(live.picks).filter((e) => e.p.time > now() - HOUR).reverse() : [];
    const isShown = (e) => !follow && !past && Math.abs((e.p.time + e.s.time) / 2 - centre) < 0.01;
    const signature = JSON.stringify([list.map((e) => [e.p.time.toFixed(1), isShown(e)]), live && live.waiting > 0, Math.floor(now() / 30), chosen, quakes && quakes.length, broken, ready, state, live && live.total > 0]);
    if (signature === drawn) return; drawn = signature;
    const box = $("events"); box.textContent = "";
    for (const e of list) item(box, clock(e.p.time), `about ${Math.max(1, Math.round((e.s.time - e.p.time) * KM_PER_S))} km away · ${ago(now() - e.p.time)}`, isShown(e), () => look(e));
    if (!list.length) box.innerHTML = `<li>${broken ? "The model could not start in this browser." : state === "waiting" && live && !live.total ? "No live data right now." : !live || live.waiting || !live.total || !ready ? "Still reading the last hour…" : "None. It has been a quiet hour. Try one from the catalog."}</li>`;
    const other = $("catalogue"); other.textContent = "";
    if (!quakes) other.innerHTML = "<li>Loading…</li>";
    else if (!quakes.length) other.innerHTML = "<li>No list available right now.</li>";
    else for (const q of quakes) item(other, `Magnitude ${q.magnitude == null ? "unknown" : q.magnitude.toFixed(1)}`, `${Math.round(q.km)} km away · ${ago(now() - q.time)}`, chosen === q.id, () => visit(q));
  }

  function surface(canvas) {
    const ratio = window.devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
    const g = canvas.getContext("2d"); g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, w, h);
    return [g, w, h];
  }
  function columns(row, zero, from, to, width) {                  // lowest and highest value for every pixel column
    const low = new Float32Array(width).fill(NaN), high = new Float32Array(width).fill(NaN), step = ((to - from) * RATE) / width, a0 = from * RATE - zero;
    for (let x = 0; x < width; x++) {
      const a = Math.max(0, Math.floor(a0 + x * step)), b = Math.min(row.length, Math.max(a + 1, Math.ceil(a0 + (x + 1) * step) + 1));
      for (let i = a; i < b; i++) { const v = row[i]; if (v !== v) continue; if (!(low[x] <= v)) low[x] = v; if (!(high[x] >= v)) high[x] = v; }
    }
    return [low, high];
  }
  const middle = (values, share) => { const v = Array.from(values).filter((q) => q === q).sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.floor(share * v.length))] : 0; };
  function filtered(set, c, from, to) {                           // 2 Hz high-pass for display only: ocean swell hides small earthquakes
    const r = set.recording, row = r.data[c], pad = 5 * RATE, a = Math.max(0, Math.floor(from * RATE) - r.zero - pad), b = Math.min(r.size, Math.ceil(to * RATE) - r.zero);
    const out = new Float32Array(Math.max(0, b - a)), k = Math.exp(-2 * Math.PI * 2 / RATE); let x1 = NaN, y1 = 0, u1 = 0, z = 0;
    for (let i = a; i < b; i++) {
      const v = row[i]; if (v !== v) { out[i - a] = NaN; x1 = NaN; y1 = z = u1 = 0; continue; }
      if (x1 !== x1) x1 = v;
      const y = k * (y1 + v - x1); z = k * (z + y - u1); x1 = v; y1 = y; u1 = y; out[i - a] = z;
    }
    return [out, r.zero + a];
  }

  let hourCache = null;
  function drawHour() {
    const [g, w, h] = surface($("hour")), to = now(), from = to - HOUR; if (!live) return;
    if (!hourCache || hourCache.w !== w || to - hourCache.at > 5 || hourCache.n !== live.total) {
      const [row, zero] = filtered(live, 0, from, to); hourCache = { w, at: to, n: live.total, columns: columns(row, zero, from, to, w) };
      hourCache.scale = Math.max(middle(hourCache.columns[1].map((v, i) => v - hourCache.columns[0][i]), 0.97), 1e-9) * 1.6;
    }
    const X = (t) => ((t - from) / HOUR) * w, [low, high] = hourCache.columns, k = (h * 0.8) / hourCache.scale, shiftX = X(hourCache.at) - w;
    g.fillStyle = COLORS.trace;
    for (let x = 0; x < w; x++) if (low[x] === low[x]) { const a = Math.max(0, h / 2 - high[x] * k), b = Math.min(h, h / 2 - low[x] * k); g.fillRect(x + shiftX, a, 1, Math.max(1, b - a)); }
    for (const e of events(live.picks)) { const x = X(e.p.time); if (x < 0) continue; g.fillStyle = COLORS.p; g.fillRect(x - 1, 0, 2, h); g.beginPath(); g.moveTo(x - 5, 0); g.lineTo(x + 5, 0); g.lineTo(x, 7); g.fill(); }
    if (!past || follow) { const [a, b] = span(); g.strokeStyle = COLORS.ink; g.lineWidth = 1.5; g.strokeRect(Math.min(X(a), w - 14), 1, Math.max(12, X(b) - X(a)), h - 2); }
  }
  function span() {
    if (follow || centre == null) { const end = now() - 7; return [end - VIEW, end]; }
    const e = zoom && inView(); if (e) { const gap = e.s.time - e.p.time, edge = Math.max(0.6, gap * 0.2); return [e.p.time - edge, e.s.time + edge]; }
    return [centre - VIEW / 2, centre + VIEW / 2];
  }
  function inView() {                                             // the earthquake nearest the middle of the detail view
    const set = shown(); if (!set || follow || centre == null) return null;
    return events(set.picks).filter((e) => Math.abs((e.p.time + e.s.time) / 2 - centre) < VIEW / 2)
      .sort((a, b) => Math.abs((a.p.time + a.s.time) / 2 - centre) - Math.abs((b.p.time + b.s.time) / 2 - centre))[0] || null;
  }
  function drawDetail() {
    const set = shown(), [g, w, h] = surface($("detail")); if (!set) return;
    const [from, to] = span(), X = (t) => ((t - from) / (to - from)) * w, probability = 46, each = (h - probability - 14) / 3;
    g.strokeStyle = COLORS.grid; g.lineWidth = 1;
    for (let k = 1; k < 6; k++) { const x = Math.round((k / 6) * w) + .5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    const visible = set.picks.filter((q) => q.time > from && q.time < to);
    for (const q of visible) { g.fillStyle = (q.phase ? COLORS.s : COLORS.p) + "2e"; const a = X(q.low), b = X(q.high); g.fillRect(a, 0, Math.max(2, b - a), h); }
    const rows = [0, 1, 2].map((c) => { const [row, zero] = filtered(set, c, from, to); return columns(row, zero, from, to, w); });
    const scale = Math.max(...rows.map(([low, high]) => Math.max(middle(high.map(Math.abs), 1), middle(low.map(Math.abs), 1))), 1e-9);
    rows.forEach(([low, high], c) => {
      const y0 = each * (c + .5) + 4, k = (each * .48) / scale; g.fillStyle = COLORS.trace;
      for (let x = 0; x < w; x++) if (low[x] === low[x]) g.fillRect(x, y0 - high[x] * k, 1, Math.max(1, (high[x] - low[x]) * k));
      g.fillStyle = COLORS.quiet; g.font = "11px ui-monospace,Menlo,monospace"; g.fillText(["up and down", "north and south", "east and west"][c], 6, each * c + 15);
    });
    const floor = h - 4, top = h - probability;
    g.strokeStyle = COLORS.grid; g.beginPath(); g.moveTo(0, top - 5.5); g.lineTo(w, top - 5.5); g.stroke();
    for (let k = 0; k < 2; k++) {                                 // share of the probability per pixel, highest window wins
      const line = new Float32Array(w), step = ((to - from) * RATE) / w;
      for (const [start, curves] of set.curves) {
        if (start / RATE > to || start / RATE + 30 < from) continue;
        const a = Math.max(0, Math.floor(X(start / RATE))), b = Math.min(w, Math.ceil(X(start / RATE + 30)));
        for (let x = a; x < b; x++) { let sum = 0; const i0 = Math.round(from * RATE + (x + .5) * step - start), reach = Math.max(step / 2, 5); for (let i = Math.max(0, Math.ceil(i0 - reach)); i < Math.min(WINDOW, i0 + reach); i++) sum += curves[k][i]; line[x] = Math.max(line[x], sum); }
      }
      g.strokeStyle = k ? COLORS.s : COLORS.p; g.lineWidth = 1.5; g.beginPath();
      for (let x = 0; x < w; x++) { const y = floor - Math.min(1, line[x]) * (probability - 8); if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
    }
    g.font = "600 13px Inter,Helvetica,Arial,sans-serif";
    for (const q of visible) { const x = X(q.time); g.fillStyle = q.phase ? COLORS.s : COLORS.p; g.fillRect(x - .75, 0, 1.5, h); g.fillText(q.phase ? "S" : "P", Math.min(x + 4, w - 12), h - probability - 10); }
    $("detail-ticks").innerHTML = Array.from({ length: 7 }, (_, k) => `<span>${k % 3 && w < 500 ? "" : to - from < 30 ? `${(k * (to - from) / 6).toFixed(1)} s` : clock(from + k * 10)}</span>`).join("");
    words(set, from, to, visible);
  }
  let said = "";
  function words(set, from, to, visible) {
    const old = set.name === "saved", found = follow ? events(set.picks).find((e) => e.p.time > from && e.p.time < to) : inView();
    let text;
    if (broken) text = "The model could not start in this browser, so this shows the recording only.";
    else if (!ready) text = "The ground motion is here. The model (5.5 MB) is still loading.";
    else if (found) {
      const gap = found.s.time - found.p.time, half = (q) => Math.max(0.01, (q.high - q.low) / 2).toFixed(2);
      text = `The S wave came ${gap.toFixed(1)} s after the P wave, so this was roughly ${Math.max(1, Math.round(gap * KM_PER_S))} km away. Likely error: P ±${half(found.p)} s, S ±${half(found.s)} s.`;
    } else if (set.waiting && set === past) text = "Reading the recording…";
    else if (visible.length) text = `One possible ${visible[0].phase ? "S" : "P"} wave without its partner. It may be a very small earthquake or a false alarm.`;
    else text = follow ? "No earthquake in this minute. New data arrives every few seconds." : "No earthquake found in this minute.";
    if (old) text = `The live feed is out of reach, so this is a saved earthquake of magnitude 2.5 from December 20, 2026. ${text}`;
    if (text !== said && $("verdict").textContent !== "Fetching that recording…" || text !== said && !chosen || set.name === "catalogue" && text !== said) { said = text; $("verdict").textContent = text; }
    $("detail-title").textContent = follow ? "The last minute" : old ? "A saved minute" : `The minute around ${clock(centre, false)}${now() - centre > 86400 ? ", " + new Date(centre * 1000).toLocaleDateString([], { month: "short", day: "numeric" }) : ""}`;
  }
  function header() {
    const delay = live && live.recording.end > 0 ? now() - live.recording.end / RATE : null, flowing = delay != null && delay < 60;
    $("state").className = "state " + (flowing ? "on" : state === "waiting" ? "off" : "");
    $("state").textContent = flowing ? `Live from Hawaii, ${Math.max(1, Math.round(delay))} s behind` : state === "connecting" ? "Connecting to Hawaii…" : "Waiting for new data from Hawaii";
    $("work").textContent = broken ? "" : !ready ? "Loading the model…" : live && live.waiting ? `Reading the last hour: ${Math.round(100 * (1 - live.waiting / Math.max(1, live.total)))}%` : speed ? `${Math.round(speed)} ms to read 30 s on your device` : "";
    $("hour-note").textContent = "station " + STATION.name;
    $("hour-ticks").innerHTML = ["60 min ago", "45", "30", "15", "now"].map((t) => `<span>${t}</span>`).join("");
    $("live").setAttribute("aria-pressed", follow);
    $("zoom").hidden = !inView(); $("zoom").setAttribute("aria-pressed", zoom);
  }

  const to = (t) => { touched = true; past = null; chosen = null; follow = t > now() - VIEW / 2; centre = t; lists(); dirty = true; };
  $("hour").addEventListener("click", (e) => { const box = $("hour").getBoundingClientRect(), t = now() - HOUR + ((e.clientX - box.left) / box.width) * HOUR;
    const near = live && events(live.picks).find((q) => Math.abs(q.p.time - t) < HOUR * 8 / box.width); if (near) look(near); else to(t); });
  $("hour").addEventListener("keydown", (e) => { const step = { ArrowLeft: -30, ArrowRight: 30 }[e.key]; if (!step) return; e.preventDefault();
    to(Math.min(now(), Math.max(now() - HOUR + 30, (follow || past ? now() : centre) + step))); $("hour").setAttribute("aria-valuenow", Math.round((centre - now()) / 60)); });
  $("live").addEventListener("click", () => { touched = true; follow = true; past = null; chosen = null; lists(); dirty = true; });
  $("zoom").addEventListener("click", () => { touched = true; zoom = !zoom; dirty = true; });
  window.addEventListener("resize", () => { dirty = true; });
  document.addEventListener("visibilitychange", () => {            // do not hold a connection for a tab nobody sees
    clearTimeout(hidden);
    if (document.hidden) hidden = setTimeout(() => { if (stop) stop(); stop = null; }, 120000);
    else if (!stop && live) { location.reload(); }
  });

  let last = 0;
  const loop = (t) => {
    if (dirty || t - last > (follow ? 200 : 1000)) { last = t; dirty = false; header(); drawHour(); drawDetail(); }
    requestAnimationFrame(loop);
  };
  catalogue(); setInterval(catalogue, 300000); start(); requestAnimationFrame(loop);
})();
