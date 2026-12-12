// A route puzzle for the three Starling birds. No benchmark results enter the game.
(() => {
'use strict';
const game = document.querySelector('.play-ready #flock');
if (!game) return;
const get = selector => game.querySelector(selector);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const birds = ['cobalt','copper','jade','cobalt'];
const colors = ['#1c58bf','#be521d','#007a68','#8f427f'];
// Each bit toggles a pair of adjacent routes. Targets list the houses, top down.
const stages = [
  [[0,1], 3, [1,0,2]],
  [[1,0,1], 3, [1,2,0]],
  [[0,1,0,1], 9, [2,1,0]],
  [[1,0,2,1,2], 11, [1,3,2,0]],
  [[0,2,1,0,2], 5, [3,0,1,2]],
  [[0,1,2,0,1,0], 21, [3,2,0,1]]
];
let level = 0, mask, switches, target, solutions, history, par, buttons, cleared;
let perfect = 0, guided, hint, frame, generation = 0;
const board = get('.sky'), sky = get('.sky svg'), text = get('.fly-result');
const clue = get('.fly-hint'), undo = get('.fly-undo'), next = get('.fly-next');
const bit = i => 1 << i;
function routes(state) {
  const p = target.map((_,i) => i);
  switches.forEach((a,i) => { if(state & bit(i)) [p[a],p[a+1]] = [p[a+1],p[a]] });
  return p;
}
// At most 64 configurations. Recompute the shortest solution from any partial board.
function plan() {
  return solutions.map(goal => buttons.map((_,i) => i).filter(i => (goal ^ mask) & bit(i)))
    .sort((a,b) => a.length - b.length)[0];
}
const plural = n => n + (n === 1 ? ' move' : ' moves');
const intro=get('.fly-intro'), instruction=intro.textContent;
function bringIntoView(){
  // First visitors usually discover the board at the bottom of the viewport.
  const actions = get('.fly-tools');
  const container = game.closest('dialog');
  const bounds = actions.getBoundingClientRect();
  const limit = container?.getBoundingClientRect().bottom ?? innerHeight;
  if(bounds.bottom > limit-16 || game.getBoundingClientRect().top < 0){
    const region = game.closest('.lab');
    const target = region.offsetHeight < limit-35 ? region : actions;
    target.scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'});
  }
}
function start() {
  game.dispatchEvent(new CustomEvent('game-score',{bubbles:true}));
  [switches,mask,target] = stages[level];
  hint = -1; guided = cleared = false; history = [];
  board.classList.remove('arrived','flown');
  get('.fly-level').textContent = 'Level ' + (level + 1) + ' / ' + stages.length;
  board.style.setProperty('--rows',target.length);
  buttons?.forEach(b=>b.remove());
  buttons = switches.map((a,i)=>{
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'junction';
    b.innerHTML = '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path class="cross" d="M5 7c7 0 11 14 18 14M5 21c3 0 5-2.5 6.2-4M16.8 11C19 8.4 20.3 7 23 7"/><path class="straight" d="M5 9h18M5 19h18"/></svg>';
    b.onclick = () => {
      if(cleared) return;
      history.push(mask);
      mask ^= bit(i);
      hint = -1;
      update();
      bringIntoView();
    };
    board.append(b);
    return b;
  });
  solutions = Array.from({length:bit(switches.length)},(_,m)=>m).filter(m => routes(m).every((a,i)=>a===target[i]));
  par = plan().length;
  update();
}
function update(){
  const p = routes(mask);
  const count = p.filter((a,i)=>a===target[i]).length;
  const won = count === target.length;
  buttons.forEach((b,i) => {
    const cross = !!(mask & bit(i)), a = switches[i]+1;
    b.setAttribute('aria-pressed',String(cross));
    b.setAttribute('aria-label',`Switch ${i+1}, lanes ${a} and ${a+1}, ${cross?'crossed':'straight'}`);
    b.classList.toggle('suggest',hint === i);
    b.disabled = won;
  });
  get('.fly-description').textContent = p.map((a,i)=>`Bird ${a+1} goes to house ${target[i]+1}.`).join(' ');
  next.hidden = won === false;
  undo.hidden = clue.hidden = won;
  undo.disabled = !history.length;
  if (won) {
    const clean = history.length === par && !guided;
    if(clean) perfect++;
    board.classList.add('flown');
    cleared = true;
    const last = level === stages.length-1;
    next.textContent = last ? 'Play again' : 'Next level';
    intro.textContent = last ? 'All six solved!' : clean ? 'Perfect! Every bird is home.' : 'Every bird is home.';
    text.textContent = last ? `${perfect} of 6 solved in the fewest moves without hints.` :
      `${plural(history.length)} · ${clean?'Best possible':guided?'With a hint':'Minimum '+par}`;
    if(last) game.dispatchEvent(new CustomEvent('game-score',{bubbles:true,detail:`I got all six flocks home. I solved ${perfect} of 6 in the fewest moves without hints.`}));
    draw(true);
    next.focus({preventScroll:true});
  } else {
    intro.textContent=level===2 ? 'Sometimes one bird has to go off course to bring the others home.' : instruction;
    text.textContent = hint>=0 ? `Try switch ${hint+1} from the left.` :
      history.length ? `${count} of ${p.length} on track · ${plural(history.length)}` :
      `${count} on track · Aim for ${plural(par)}`;
    draw();
  }
}
next.onclick = () => {
  level = (level+1) % stages.length;
  if (!level) perfect=0;
  start(); buttons[0].focus({preventScroll:true}); bringIntoView();
};
undo.onclick = () => {
  if(history.length) {mask = history.pop(); hint=-1; update()}
};
clue.onclick = () => {
  if(cleared) return;
  guided = true;
  hint = plan()[0];
  update();
  buttons[hint].focus({preventScroll:true});
};
// The perched artwork changes into a small, separate in-flight drawing.
// Each wing projects about its shoulder on a different part of the stroke.
function airborne(n,s){
  return `<g class="in-air" style="display:none" fill="${colors[n]}" transform="scale(${s/62})">
    <path d="M-5 1Q-10-11-21-23Q-6-19 7-2Z" fill="#253854" class="far-wing"/>
    <path d="M-7-2L-29-7L-25 0L-27 4L-6 3Z" fill="#253854"/>
    <path d="M-20-3Q-4-7 5-6C9-14 22-12 23-4C20 9 5 12-5 6Z" stroke="#243348" stroke-width="1"/>
    <path d="M6-7Q14-12 19-8L15-4Z" fill="white" opacity=".3"/>
    <path d="M20-5L31-3L21-1Z" fill="#df8326"/>
    <circle cx="16.5" cy="-5" r="2.5" fill="white"/><circle cx="17.2" cy="-5.1" r="1.65" fill="#1b2441"/>
    <path d="M-10 2Q0 10 14 4Q8 11 -4 7Z" fill="#f6ede4"/>
    <g class="near-wing">
      <path d="M6 0Q-1-20-26-26L-17-17L-24-19L-15-10L-20-12Q-12 2-3 2Z" stroke="#19324b" stroke-width="1.1"/>
      <path d="M-8-5L-18-13M-4-7L-15-17M-10-2L-16-7" stroke="#f6f7ff" stroke-width="1.1" opacity=".68"/>
    </g>
  </g>`;
}

function hut(n,x,y,s,correct) {
  return `<g transform="translate(${x} ${y}) scale(${s/60})">
    <ellipse cx="0" cy="26" rx="20" ry="2" fill="#172134" opacity=".09"/>
    <path d="M-18 23V-6L0-21L18-6V23Z" fill="#ffebc6" stroke="#77432d" stroke-width="1.3"/>
    <path d="M-13-6V22M-6-9V22M6-9V22M13-6V22" stroke="#ce965d" stroke-width=".7" opacity=".75"/>
    <path d="M-19-5L0-20 19-5V0L0-15-19 0Z" fill="#a0643d" opacity=".38"/>
    <path d="M-24-6L0-26 24-6 21-2 0-18-21-2Z" fill="${colors[n]}" stroke="#21334a" stroke-linejoin="round" stroke-width="1.3"/>
    <path d="M-21 21H21V25H-21Z" fill="${colors[n]}" stroke="#323947" stroke-width="1.3"/>
    <circle cy="3" r="11" fill="${colors[n]}" stroke="#fff" stroke-width="1.7"/>
    <text y="8.4" font-size="16" font-weight="760" fill="white" text-anchor="middle">${n+1}</text>
    <path d="M-4 17h8" stroke="#7c4926" stroke-width="3" stroke-linecap="round"/>
    ${correct?'<g transform="translate(17,-15)"><circle r="9.5" fill="#087358" stroke="white" stroke-width="2"/><path d="m-4 0 2.6 3L4-3" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>':''}
  </g>`;
}
function draw(fly=false){
  const w = board.clientWidth, h = board.clientHeight;
  if(!w||!h) return;
  cancelAnimationFrame(frame);
  const turn = ++generation;
  const rows = target.length, gap=(h-18)/rows;
  const y = i => 4+gap*(i+.5);
  const s = Math.min(gap*.88, Math.max(46,Math.min(w*.139,66)));
  const x0 = s*1.14, x1=w-s*1.07, span=(x1-x0)/switches.length;
  const paths = [], p = routes(mask);
  const x = i => x0 + (i+.5)*span;
  sky.setAttribute('viewBox',`0 0 ${w} ${h}`);
  buttons.forEach((b,i) => {
    b.style.left=x(i)+'px'; b.style.top=y(switches[i]+.5)+'px';
  });
  for(let n=0;n<rows;n++){
    let lane=n, d=`M${x0-5} ${y(lane)}`;
    switches.forEach((a,i) => {
      if(lane!==a && lane!==a+1) return;
      const other = a + (lane===a?1:0), dx = Math.min(span*.49,108);
      const middle=y(a+.5), dir=lane===a?-1:1;
      // Fly through the midpoint of the control, even when the exits are parallel.
      const m=middle + dir*(mask&bit(i)?0:7);
      const before=y(lane);
      if(mask&bit(i))lane=other;
      const after=y(lane), bend=(after-before)*.18;
      const cx=x(i);
      d+=` H${cx-dx} C${cx-dx*.36} ${before},${cx-dx*.22} ${m-bend},${cx} ${m} S${cx+dx*.36} ${after},${cx+dx} ${after}`;
    });
    paths.push(d+` H${x1+4}`);
  }
  const travel=fly&&!reduced.matches;
  board.classList.toggle('arrived',cleared&&!travel);
  sky.innerHTML = paths.map((d,n)=>`<path d="${d}" fill="none" stroke="white" opacity=".91" stroke-width="5"/>
    <path class="air-trail" d="${d}" fill="none" stroke="${colors[n]}" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="3 6"/>`).join('') +
    target.map((n,i)=>hut(n,w-s*.55,y(i),s,p[i]===n)).join('') +
    paths.map((d,i)=>`<g transform="translate(0 ${y(i)+s*.38})">
      <path d="M-1 1q${s*.62} -1 ${s} -4m${-s*.62} 3 -9 -5" stroke="#754f36" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      <circle cx="${s*.26}" r="${s*.17}" fill="${colors[i]}" stroke="white" stroke-width="1.8"/>
      <text x="${s*.26}" y="${s*.083}" font-size="${s*.248}" font-weight="730" text-anchor="middle" fill="white">${i+1}</text></g>`).join('') +
    paths.map((d,i)=>`<g class="flier" transform="translate(${s*.58} ${y(i)})"><image href="/assets/lab/${birds[i]}.svg" ${i===3?'style="filter:hue-rotate(77deg)"':''} x="${-s*.48}" y="${-s*.52}" width="${s*.96}" height="${s*.96}"/>${airborne(i,s)}</g>`).join('');
  const flock = [...sky.querySelectorAll('.flier')];
  const trail = [...sky.querySelectorAll('.air-trail')].map(node=>({node,len:node.getTotalLength()}));
  function move(elapsed) {
    flock.forEach((bird,i) => {
      const t = Math.max(0,Math.min((elapsed-i*78)/950,1));
      if (!t) return;
      const u=t*t*(3-2*t);
      const {node,len}=trail[i], point=node.getPointAtLength(u*len);
      const x=point.x-(x0-5-s*.58)*(1-u)**6;
      const r = Math.sin(Math.PI*t);
      const air=t>.055 && t<.955;
      const drawing=bird.lastElementChild;
      drawing.style.display=air?'':'none';
      bird.firstElementChild.style.display=air?'none':'';
      if(air) {
        const phase=t*12*Math.PI;
        drawing.firstElementChild.setAttribute('transform',`scale(1 ${.78*Math.cos(phase+.58)})`);
        drawing.lastElementChild.setAttribute('transform',`scale(1 ${.94*Math.cos(phase)})`);
      }
      bird.setAttribute('transform',`translate(${x} ${point.y-7*r}) rotate(${r*(-12+Math.sin(t*35)*5)}) scale(${1-.26*u})`);
    });
  }
  if(!cleared)return;
  if(!travel){move(2000);return}
  let start;
  function tick(now) {
    if(turn!==generation)return;
    start??=now;
    move(now-start);
    if(now-start<1280)frame=requestAnimationFrame(tick);
    else board.classList.add('arrived');
  }
  frame=requestAnimationFrame(tick);
}
let lastSize='';
new ResizeObserver(()=>{
  const size=board.clientWidth+'-'+board.clientHeight;
  if(size!==lastSize){lastSize=size;draw()}
}).observe(board);
start();
})();
