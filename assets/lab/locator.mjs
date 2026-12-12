// Offline baseline used for rounds.json. For each tap supply {x, y, wf}.
// Positions use millimetres and wf holds arrays A, B, C at 0.5 ms intervals.
// Public traces are peak-preserving reductions for display only.
const channels = ['A', 'B', 'C'];
const point = ({x,y}) => ({x,y});
const position = ({x,y}) => x + ',' + y;
const byChannel = fn => Object.fromEntries(channels.map(c=>[c,fn(c)]));

function validate(wf) {
  for (const c of channels) {
    if (!Array.isArray(wf[c]) || wf[c].length !== 599 || !wf[c].every(Number.isFinite)) {
      throw new Error('Expected three synchronised 599-sample channels');
    }
  }
}

function unit(wf) {
  validate(wf);
  const norm = Math.hypot(...wf.A, ...wf.B, ...wf.C);
  if (norm === 0) throw new Error('Empty recording');
  return channels.map(c => wf[c].map(x=>x/norm));
}

// Joint normalized correlation. Shift the whole recording by at most 20 ms.
// Keeping the same shift on A, B and C preserves their relative arrival times.
// The full-window energy in the denominator treats missing samples as zero.
function similarity(a,b) {
  let best = -Infinity;
  const n = a[0].length;
  for (let lag = -40; lag <= 40; ++lag) {
    let score = 0;
    const start = Math.max(0, -lag), end = Math.min(n, n-lag);
    for (let c = 0; c < 3; ++c) {
      const u = a[c], v = b[c];
      for (let i=start; i<end; ++i) score += u[i] * v[i+lag];
    }
    best = Math.max(best, score);
  }
  return Math.min(1, best);
}

// The predictor sees an unlabeled waveform and references from other places.
// Repeated recordings at a given position may earn only one of the three votes.
export function locate(waveform, references) {
  const query = unit(waveform);
  const best = new Map();
  for (const ref of references) {
    const key = position(ref);
    const gap = Math.max(1e-12, 1-similarity(query, unit(ref.wf)));
    if (!best.has(key) || gap < best.get(key).gap) best.set(key, {...point(ref), gap});
  }
  const top = [...best.values()].sort((a,b)=>a.gap-b.gap).slice(0,3);
  if (top.length < 3) throw new Error('Need three distinct reference locations');
  const total = top.reduce((s,t)=>s+1/t.gap,0);
  const neighbors = top.map(t => ({...point(t),weight: 1/t.gap/total}));
  const prediction = neighbors.reduce((p,t) => ({
    x: p.x + t.weight * t.x, y: p.y + t.weight * t.y
  }), {x:0,y:0});
  return {prediction, neighbors};
}

export function heldOut(records, index) {
  const tap = records[index];
  return records.filter(t => position(t) !== position(tap));
}

function reduceTrace(seq) {
  const at = i => Math.floor(i*seq.length/180);
  return Array.from({length:180}, (_,i) =>
    seq.slice(at(i), at(i+1)).reduce((a,b)=> Math.abs(a) >= Math.abs(b) ? a : b)
  );
}

export function round(records, index, name) {
  const tap = records[index];
  const {prediction,neighbors} = locate(tap.wf, heldOut(records,index));
  const ticks = neighbors.map(t=>Math.round(t.weight*1e5));
  ticks[0] += 1e5-ticks.reduce((sum,n)=>sum+n,0);
  return {
    name,
    traces:byChannel(c=>reduceTrace(tap.wf[c])),
    peaks:byChannel(c=>Math.max(...tap.wf[c].map(Math.abs))),
    truth:point(tap),
    prediction:{x:+prediction.x.toFixed(2), y:+prediction.y.toFixed(2)},
    neighbors: neighbors.map((t,i)=>({...point(t),weight:ticks[i]/1e5}))
  };
}
