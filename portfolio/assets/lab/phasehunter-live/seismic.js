// Everything between the wire and the network: miniSEED records, the DataLink feed, and the pick logic.
// Shared by the page (decoding, feed) and the worker (picks). Tested against ObsPy and the Python package.
(function (root) {
  "use strict";
  const RATE = 100;

  // ---- miniSEED 2 with Steim-1, Steim-2, int32, int16 or float32 samples
  function steim(view, offset, bytes, count, level, little) {
    const out = new Float64Array(count), diffs = new Int32Array(count + 8);
    const int = (at) => view.getInt32(at, little);
    let n = 0, first = 0;
    const spread = (word, each, bits) => {                       // `each` signed fields of `bits`, highest first
      for (let i = each - 1; i >= 0; i--) { if (n < diffs.length) diffs[n++] = (word << (32 - bits * (i + 1))) >> (32 - bits); }
    };
    for (let frame = 0; frame < Math.floor(bytes / 64) && n < count; frame++) {
      const base = offset + frame * 64, control = view.getUint32(base, little);
      for (let w = 1; w < 16 && n < count; w++) {
        const at = base + w * 4, code = (control >>> (30 - 2 * w)) & 3;
        if (frame === 0 && w === 1) { first = int(at); continue; }
        if (frame === 0 && w === 2) continue;                    // last sample, a checksum we do not need
        if (code === 0) continue;
        if (code === 1) { for (let b = 0; b < 4; b++) if (n < diffs.length) diffs[n++] = view.getInt8(at + b); continue; }
        if (level === 1) {
          if (code === 2) { diffs[n++] = view.getInt16(at, little); diffs[n++] = view.getInt16(at + 2, little); }
          else diffs[n++] = int(at);
          continue;
        }
        const word = int(at), kind = (word >>> 30) & 3;
        if (code === 2) { if (kind === 1) spread(word, 1, 30); else if (kind === 2) spread(word, 2, 15); else if (kind === 3) spread(word, 3, 10); }
        else if (kind === 0) spread(word, 5, 6); else if (kind === 1) spread(word, 6, 5); else if (kind === 2) spread(word, 7, 4);
      }
    }
    if (n < count) return null;
    out[0] = first;
    for (let i = 1; i < count; i++) out[i] = out[i - 1] + diffs[i];
    return out;
  }

  function records(buffer) {
    const bytes = new Uint8Array(buffer), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = [];
    const text = (at, n) => String.fromCharCode(...bytes.subarray(at, at + n)).trim();
    let at = 0;
    while (at + 64 <= bytes.length) {
      const year = view.getUint16(at + 20, false), little = year < 1900 || year > 2100;
      const u16 = (o) => view.getUint16(at + o, little), i16 = (o) => view.getInt16(at + o, little);
      let length = 512, encoding = 11, bigData = true, micro = 0, next = u16(46);
      for (let guard = 0; next && guard < 8; guard++) {
        const type = u16(next);
        if (type === 1000) { encoding = bytes[at + next + 4]; bigData = bytes[at + next + 5] === 1; length = 1 << bytes[at + next + 6]; }
        if (type === 1001) micro = view.getInt8(at + next + 5);
        next = u16(next + 2);
      }
      if (at + length > bytes.length) break;
      const count = u16(30), factor = i16(32), multiplier = i16(34);
      const rate = (factor > 0 ? factor : -1 / factor) * (multiplier > 0 ? multiplier : -1 / multiplier);
      let time = Date.UTC(u16(20), 0, u16(22), bytes[at + 24], bytes[at + 25], bytes[at + 26]) / 1000 + u16(28) / 1e4 + micro / 1e6;
      if (!(bytes[at + 36] & 2)) time += view.getInt32(at + 40, little) / 1e4;
      const data = at + u16(44), size = length - u16(44);
      let samples = null;
      if (count && rate > 0) {
        if (encoding === 10 || encoding === 11) samples = steim(view, data, size, count, encoding - 9, !bigData);
        else if (encoding === 3) samples = Float64Array.from({ length: count }, (_, i) => view.getInt32(data + 4 * i, !bigData));
        else if (encoding === 1) samples = Float64Array.from({ length: count }, (_, i) => view.getInt16(data + 2 * i, !bigData));
        else if (encoding === 4) samples = Float64Array.from({ length: count }, (_, i) => view.getFloat32(data + 4 * i, !bigData));
      }
      if (samples) out.push({ station: text(at + 8, 5), channel: text(at + 15, 3), time, rate, samples });
      at += length;
    }
    return out;
  }

  // ---- three components on one clock; missing samples are NaN
  class Recording {
    constructor(start, seconds) {
      this.zero = Math.round(start * RATE);                      // sample number since 1970
      this.size = Math.round(seconds * RATE);
      this.data = [0, 1, 2].map(() => new Float32Array(this.size).fill(NaN));
      this.ends = [0, 0, 0];
    }
    add(record) {
      const c = "ZNE".indexOf({ 1: "N", 2: "E" }[record.channel[2]] || record.channel[2]);
      if (c < 0 || Math.abs(record.rate - RATE) > 0.01) return;
      const from = Math.round(record.time * RATE), end = from + record.samples.length;
      if (end - this.zero > this.size) this.slide(end - this.zero - this.size + 60 * RATE);
      const row = this.data[c], at = from - this.zero;
      for (let i = Math.max(0, -at); i < record.samples.length; i++) row[at + i] = record.samples[i];
      this.ends[c] = Math.max(this.ends[c], end);
    }
    slide(n) { for (const row of this.data) { row.copyWithin(0, n); row.fill(NaN, this.size - n); } this.zero += n; }
    get end() { return Math.min(...this.ends); }                  // the last instant that all three components cover
    holes(from) {                                                // any missing sample between `from` and the end
      for (const row of this.data) for (let i = Math.max(0, from - this.zero); i < this.end - this.zero; i++) if (row[i] !== row[i]) return true;
      return false;
    }
    window(from, length) {                                       // null if anything is missing: the edge of a hole looks like an arrival
      const at = from - this.zero, out = new Float32Array(3 * length);
      if (at < 0 || at + length > this.size) return null;
      for (let c = 0; c < 3; c++) {
        let sum = 0, n = 0; const row = this.data[c];
        for (let i = 0; i < length; i++) { const v = row[at + i]; if (v === v) { sum += v; n++; } }
        if (n < length) return null;
        const mean = sum / n;
        for (let i = 0; i < length; i++) { const v = row[at + i]; out[c * length + i] = v - mean; }
      }
      return out;
    }
  }

  // ---- live feed over a WebSocket, DataLink 1.0
  function feed({ url, match, onRecords, onState }) {
    let socket, closed = false, wait = 1000, timer, quiet;
    const packet = (header, body = "") => {
      const h = new TextEncoder().encode(header), b = new TextEncoder().encode(body), out = new Uint8Array(3 + h.length + b.length);
      out.set([68, 76, h.length]); out.set(h, 3); out.set(b, 3 + h.length);
      return out;
    };
    const open = () => {
      onState("connecting");
      socket = new WebSocket(url, ["DataLink1.0"]);
      socket.binaryType = "arraybuffer";
      const watch = () => { clearTimeout(quiet); quiet = setTimeout(() => socket.close(), 60000); };
      // one command per answer: the server closes a connection that sends them all at once
      const commands = [packet("ID phasehunter-demo:web:0:browser"), packet(`MATCH ${match.length}`, match), packet("STREAM")];
      socket.onopen = () => { socket.send(commands.shift()); watch(); };
      socket.onmessage = (event) => {
        const bytes = new Uint8Array(event.data); if (bytes[0] !== 68 || bytes[1] !== 76) return;
        const header = new TextDecoder().decode(bytes.subarray(3, 3 + bytes[2]));
        if (!header.startsWith("PACKET")) { if (header.startsWith("ERROR")) socket.close(); else if (commands.length) socket.send(commands.shift()); return; }
        const found = records(bytes.slice(3 + bytes[2]).buffer);
        if (found.length) { wait = 1000; watch(); onState("live"); onRecords(found); }
      };
      socket.onclose = () => { clearTimeout(quiet); if (closed) return; onState("waiting"); timer = setTimeout(open, wait); wait = Math.min(wait * 2, 60000); };
    };
    open();
    return () => { closed = true; clearTimeout(timer); clearTimeout(quiet); socket.close(); };
  }

  // ---- picks: a port of _window_picks and Calibrator in phasehunter/stream.py and calibration.py
  const CALIBRATION = [
    { temperature: 1.0444034337997437, sigma: 0.39270076155662537, miss: 0.000363401195500046, reach: 0.6439091563224792 },
    { temperature: 0.9876930713653564, sigma: 0.4009974002838135, miss: 0.0003026835329364985, reach: 0.6622587442398071 },
  ];
  function quantile(q, level) {
    let sum = 0;
    for (let i = 0; i < q.length; i++) { sum += q[i]; if (sum >= level || i === q.length - 1) return i + 0.5 - (sum - level) / Math.max(q[i], 1e-12); }
  }
  function calibrate(logp, calibration) {
    const n = logp.length, p = new Float64Array(n); let top = -Infinity, sum = 0;
    for (const v of logp) top = Math.max(top, v);
    for (let i = 0; i < n; i++) sum += p[i] = Math.exp(calibration.temperature * Math.max(logp[i] - top, -60));
    // The Python code blurs by multiplying the spectrum, which for a narrow Gaussian differs from sampling it, so
    // the kernel here is the inverse transform of that same spectrum.
    const reach = 24, kernel = new Float64Array(reach + 1), steps = 4000;
    for (let k = 0; k <= reach; k++) {
      let v = 0;
      for (let j = 0; j < steps; j++) { const f = ((j + 0.5) / steps) * 0.5; v += Math.exp(-2 * (Math.PI * f * calibration.sigma) ** 2) * Math.cos(2 * Math.PI * f * k); }
      kernel[k] = v / steps;
    }
    const out = new Float64Array(n); let total = 0;
    for (let i = 0; i < n; i++) {
      let v = 0;
      for (let k = -reach; k <= reach; k++) if (i + k >= 0 && i + k < n) v += (p[i + k] / sum) * kernel[Math.abs(k)];
      total += out[i] = Math.max(v, 0);
    }
    for (let i = 0; i < n; i++) out[i] = (1 - calibration.miss) * (out[i] / total) + calibration.miss / n;
    return out;
  }
  function picks(logp, phase, threshold = 0.5, half = 50) {       // logp: one phase, samples + 1
    const n = logp.length - 1, whole = Float64Array.from(logp.subarray(0, n), Math.exp), p = whole.slice(), centres = [], found = [];
    let none = Math.max(1 - whole.reduce((a, b) => a + b, 0), 0), strongest = 0;
    for (let k = 0; k < 8; k++) {
      let centre = 0; for (let i = 1; i < n; i++) if (p[i] > p[centre]) centre = i;
      const a = Math.max(centre - half, 0), b = Math.min(centre + half + 1, n); let mass = 0;
      for (let i = a; i < b; i++) mass += p[i];
      strongest = Math.max(strongest, mass);
      const probability = mass / Math.max(strongest + none, 1e-9);
      if (mass < 0.02 || probability < threshold) break;
      centres.push(centre); found.push(Math.min(probability, 1)); p.fill(0, a, b);
    }
    return centres.map((centre, i) => {
      const log = whole.map((v) => Math.log(Math.max(v, 1e-30)));
      centres.forEach((other, j) => { if (j !== i) log.fill(-1e4, Math.max(other - half, 0), other + half + 1); });
      const a = Math.min(Math.max(centre - 500, 0), Math.max(n - 1000, 0)), q = calibrate(log.slice(a, a + 1000), CALIBRATION[phase]);
      const r = CALIBRATION[phase].reach, at = (level) => (a + quantile(q, level)) / RATE;
      return { phase, time: at(0.5), low: at((1 - r) / 2), high: at((1 + r) / 2), probability: found[i] };
    });
  }
  function merge(kept, fresh, separation = 0.5) {                 // the most probable reading of each arrival wins
    const all = kept.concat(fresh).sort((a, b) => b.probability - a.probability), out = [];
    for (const q of all) if (out.every((o) => o.phase !== q.phase || Math.abs(o.time - q.time) >= separation)) out.push(q);
    return out.sort((a, b) => a.time - b.time);
  }
  function events(list, longest = 12) {                           // a P with the first S that follows it
    const s = list.filter((q) => q.phase === 1), out = [];
    for (const p of list) {
      if (p.phase !== 0) continue;
      const next = s.find((q) => q.time - p.time > 0.3 && q.time - p.time < longest);
      if (next && !out.some((e) => e.s === next)) out.push({ p, s: next });
    }
    return out;
  }
  const api = { RATE, records, Recording, feed, picks, merge, events };
  if (typeof module !== "undefined") module.exports = api; else root.Seismic = api;
})(typeof self !== "undefined" ? self : this);
