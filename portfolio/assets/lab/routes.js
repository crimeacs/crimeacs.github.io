// Enumerate all subsets in the browser. The website contains route drawings and
// measured component costs. The linked Node checker verifies raw tours and loads.
(() => {
  const panel = document.getElementById('route-replay');
  if (!panel) return;
  const el = selector => panel.querySelector(selector);
  const {base, whole, parts, start, winner} = JSON.parse(el('script').textContent);
  const options = Array.from(panel.querySelectorAll('input[type=checkbox]'));
  const fmt = n => n.toLocaleString('en-US');
  const svg = el('svg');
  const path = (d, cls) => {
    const line = document.createElementNS(svg.namespaceURI, 'path');
    line.setAttribute('d', d);
    line.setAttribute('class', cls);
    svg.append(line);
  };
  const subsets = [];
  for (let mask = 0; mask < 2 ** parts.length; mask++) {
    const chosen = parts.filter((p,i) => mask & (1 << i));
    const used = chosen.flatMap(p => p.from);
    if (new Set(used).size !== used.length) continue;
    const cost = start - chosen.reduce((total, p) => total + p.saving, 0);
    subsets.push({ chosen, cost, used });
  }
  subsets.sort((a,b)=>a.cost-b.cost);
  if (subsets.length !== 28 || subsets[0].cost !== 95884) return;
  const modes = [...panel.querySelectorAll('[data-show]')];
  const draw = mode => {
    modes.forEach(b=>b.setAttribute('aria-pressed',String(mode===b.dataset.show)));
    const [b8,c2,losers] = options;
    const eligible = subsets.filter(s=>s.chosen.every(p=>
      (!b8.checked || p.parent!=='B8') && (!c2.checked || p.parent!=='C2') &&
      (!losers.checked || p.cost<=start)));
    const best = eligible[0];
    const merge = mode === 'merge';
    const original = mode === 'start';
    const cost = original ? start : merge ? best.cost : winner;
    const active = merge ? best.chosen : [];
    const paths = original || merge ? base : whole;
    svg.replaceChildren();
    path(paths.filter((_,i)=>!merge || !best.used.includes(i+1)).join(''),merge?'faint':'current');
    active.forEach(p=>path(p.path,p.from.includes(4)?'south':'north'));
    const [x,y] = base[0].slice(1).split(' ')[0].split(',').map(Number);
    path('M'+x+' '+(y-7)+'l7 7 -7 7 -7 -7Z','depot');
    const label = original ? 'Starting distance' : merge ? 'Combined distance' : 'Best of 32';
    el('[data-label]').textContent = label;
    el('output').textContent = fmt(cost);
    el('[data-gap]').textContent = cost===winner ? '124 shorter than the start' :
      fmt(Math.abs(winner-cost))+(cost<winner?' shorter':' longer')+' than the winner';
    el('[data-caption]').textContent = original ? 'All 312 customers. The diamond marks the depot.' :
      merge ? 'Best of '+eligible.length+' compatible selections' : 'B7 won as a complete plan.';
    const detail = el('[data-detail]');
    detail.replaceChildren();
    for (const p of active) {
      const row = document.createElement('div');
      row.className = p.from.includes(4)?'south':'north';
      row.textContent = p.id+'  ·  '+p.customers+' customers  ·  −'+p.saving;
      detail.append(row);
    }
    svg.setAttribute('aria-label', label+' '+fmt(cost)+(active.length?', changes from '+active.map(p=>p.id).join(' and '):''));
    b8.disabled=c2.disabled=losers.checked;
  };
  modes.forEach(b=>b.addEventListener('click',()=>draw(b.dataset.show)));
  options.forEach(input=>input.addEventListener('change',()=>draw('merge')));
  draw('merge');
  el('[data-live]').hidden=false;
  el('[data-fallback]').hidden=true;
})();
