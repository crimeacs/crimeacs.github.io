(() => {
'use strict';
const root = document.querySelector('.lab');
if (!root) return;
const $ = (p,s) => p.querySelector(s);
const all = (p,s) => Array.from(p.querySelectorAll(s));
const fmt = n => Math.round(n).toLocaleString('en-US');
const clamp = (x,a,b) => Math.min(Math.max(x,a),b);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const payload = JSON.parse($(root,'.lab-data').textContent);
const icons = {
  play:'<path d="M6 3.5 20 12 6 20.5z" fill="currentColor"/>',
  pause:'<path d="M7 4v16m10-16v16" stroke-width="4"/>',
  next:'<path d="m5 5 9 7-9 7zM18 5v14"/>',
  prev:'<path d="m19 5-9 7 9 7zM6 5v14"/>',
  expand:'<path d="M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6"/>',
  close:'<path d="M5 5l14 14M5 19 19 5"/>',
  repeat:'<path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
  arrow:'<path d="M2 12h19m-7-7 7 7-7 7"/>'
};
const icon=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[n]+'</svg>';
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
function button(b,text,picture,visible=false) {
  b.innerHTML=(picture?icon(picture):'')+(visible?'<span>'+text+'</span>':'');
  b.title=text;
  b.setAttribute('aria-label',text);
}
function foot(title, html, href, label) {
  return `<footer class="lab-foot"><details><summary>How it works</summary><div><strong>${title}</strong>${html}</div></details><a href="${href}">${label} ${icon('arrow')}</a></footer>`;
}
function surface(canvas) {
  const {width:w,height:h}=canvas.getBoundingClientRect(), dpr=Math.min(devicePixelRatio||1,3);
  if (!w||!h) return;
  const px=Math.round(w*dpr), py=Math.round(h*dpr);
  if(canvas.width!==px||canvas.height!==py) { canvas.width=px; canvas.height=py; }
  const c=canvas.getContext('2d');
  c.setTransform(px/w,0,0,py/h,0,0);
  c.clearRect(0,0,w,h); c.lineJoin='round'; c.lineCap='round';
  return {c,w,h};
}
function line(c,x,y,u,v,color,width=1,dash=[]) {
  c.beginPath(); c.setLineDash(dash); c.moveTo(x,y); c.lineTo(u,v);
  c.strokeStyle=color; c.lineWidth=width; c.stroke(); c.setLineDash([]);
}
function dot(c,x,y,r,color,ring='',width=1.5) {
  c.beginPath(); c.arc(x,y,r,0,2*Math.PI); c.fillStyle=color;c.fill();
  if(ring){c.strokeStyle=ring;c.lineWidth=width;c.stroke()}
}
function drag(node, choose, end=()=>{}) {
  let ptr=null;
  node.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0) return;
    ptr=e.pointerId; node.setPointerCapture(ptr); choose(e);
  });
  node.addEventListener('pointermove',e=>{if(e.pointerId===ptr) choose(e)});
  for(const action of ['pointerup','pointercancel','lostpointercapture']) node.addEventListener(action,e=>{
    if(e.pointerId!==ptr) return;
    ptr=null; end(e);
  });
}
const blue='#184ec6', green='#087967', ochre='#b54c1a', ink='#161d29', subtle='#647187';
function initSwarm(el,data){
  const lanes=['z1','z2','z3','zjudge'], names=['Builder 1','Builder 2','Builder 3','Judge'];
  const colors=[blue,ochre,green,'#505e7c'];
  const images=['cobalt','copper','jade'];
  const events=data.events.filter(d=>d.role!=='y');
  const calls=lanes.flatMap((k,j)=>data.calls[k].map(([s,n])=>({s,n,j}))).sort((a,b)=>a.s-b.s);
  el.innerHTML=`<div class="flock">
    <div class="flock-headers">${names.map((n,i)=>`<button type="button" data-lane="${i}" aria-pressed="false" title="Isolate ${n}">${i<3?`<img width="44" height="44" src="/assets/lab/${images[i]}.svg" alt="">`:'<svg viewBox="0 0 32 32" fill="none" stroke="#647187" stroke-width="1.6" aria-hidden="true"><circle cx="16" cy="16" r="11"/><path d="m10.5 16 4 4 7.5-8"/></svg>'}<span>${n}</span></button>`).join('')}</div>
    <div class="flight"><canvas aria-hidden="true"></canvas><div class="call-tip" hidden></div>
    <input type="range" min="0" max="900" step="1" value="0" aria-label="Replay time in seconds">
    <div class="ticks" aria-hidden="true">${[0,3,6,9,12,15].map(m=>`<span>${m}:00</span>`).join('')}</div></div>
  </div>
  <div class="transport"><button type="button" class="go"></button>
    <div class="run-read"><div><span class="run-time"></span><strong></strong></div><div class="report"></div><div class="lane-stats" hidden></div></div>
    <div class="seeks"><button class="back" type="button"></button><button class="next" type="button"></button><button type="button" class="speed" title="Guided replay gives each event reading time. Change speed" aria-label="Guided replay. Change speed">Auto</button></div>
  </div>
  <div class="run-buttons"><button type="button" class="compare" aria-expanded="false">Compare results</button>
    <button type="button" class="log" aria-expanded="false">Jump to an event</button></div>
  <div class="scores" hidden></div>
  <div class="log-list" hidden></div>
  `+foot('Three builders, one judge and 15 minutes',`<p>We gave three agents the same program to speed up. They could try different approaches for four minutes, then combine their best ideas. A fourth agent checked the result.</p><p>Each cluster is one model call. The central dot marks its last logged second. Bigger flocks represent more output tokens. The small birds illustrate output size. A gap between calls tells us little about how busy an agent was. Select a bird on the left to follow that agent, or drag across the flock to move through the run.</p><p>Scores count processor cycles, so lower wins. Other setups ran separately. The snapshots are the nearest available to each three-minute mark. The last checks were about seven seconds after the deadline. The table counts fresh input, cache writes and output, including all three solo attempts and the judge. Auto speed gives each event reading time. Select Auto to use a fixed speed. One run per team setup makes this an example, not a general ranking.</p><p><a href="${data.sources.report}">Public report</a> · <a href="/assets/lab/starling.json">Replay data</a> · <a href="https://github.com/crimeacs/starling">Starling on GitHub</a></p>`,location.pathname==='/'?'/writing/starling-benchmarks/':'/writing/swarm-riding-for-dummies/',location.pathname==='/'?'Full benchmark':'Swarm riding');
  const canvas=$(el,'canvas'), flight=$(el,'.flight'), seek=$(flight,'input'), tip=$(el,'.call-tip');
  const go=$(el,'.go'), speed=$(el,'.speed'), read=$(el,'.run-read strong'), report=$(el,'.report'), time=$(el,'.run-time');
  const prev=$(el,'.back'),next=$(el,'.next'),log=$(el,'.log-list'),compare=$(el,'.scores');
  let t=0, playing=false, poster=true, lane=-1, raf=0, last=0, multiplier=0, pointed=null, slot=-2, second=-1;
  button(prev,'Previous event','prev');button(next,'Next event','next');
  const selected=()=>calls.filter(a=>lane<0||lane===a.j);
  const feed=()=>events.filter(e=>lane<0||e.role==='z'||e.role==='all'||e.role===lanes[lane]);
  const eventAt=()=>feed().filter(d=>d.t<=t).pop();
  const scale=()=>Math.min(1,canvas.clientWidth/600);
  // Seeded, so that every shape stays attached to the same call when the view changes.
  let seed=108;
  function random(){seed=seed*16807%2147483647;return seed/2147483647}
  for(const a of calls){
    a.cloud=Array.from({length:Math.ceil(5+Math.sqrt(a.n)*.96)},()=>{
      const angle=random()*Math.PI*2, r=Math.sqrt(-2*Math.log(.025+.975*random()))/2.4;
      return [Math.cos(angle)*r,Math.sin(angle)*r,random(),random()];
    });
  }
  function draw(){
    const size=surface(canvas); if(!size)return;
    const {c,w,h}=size,dy=h/4,zoom=clamp(dy/47,.75,2),sw=scale();
    for(let i=0;i<=5;i++)line(c,w*i/5,1,w*i/5,h-1,'#dce4ed',1,[2,4]);
    for(let j=0;j<4;j++)line(c,0,(j+.5)*dy,w,(j+.5)*dy,'#ccd9ea',.85);
    for(const a of calls){
      const u=(a.j+.5)*dy, x=w*a.s/900;
      const glow=(playing&&!reduced.matches&&a.s<=t)?Math.exp(-(t-a.s)/11):0;
      const active=lane<0||a.j===lane, past=poster||a.s<=t;
      const alpha=(active?1:.13)*(past?1:.23);
      const color=colors[a.j], f=Math.sqrt(a.n/13800), r=(4+15*f)*zoom;
      const bw=(5+33*f)*Math.min(1.6,sw*zoom)*(1+.2*glow);
      c.strokeStyle=color;
      for(const [ix,iy,p,z] of a.cloud) {
        const off=glow*Math.sin(p*17+(t-a.s)*.14);
        const aX=x+ix*bw+off*4, aY=u+r*(iy*.96+.20*Math.sin(ix*4.2+p*1.5)) +off*3;
        const d=(.45+p*1.55)*Math.sqrt(zoom)*Math.min(1,sw*1.5);
        c.globalAlpha=alpha*(.32+.68*z);
        c.lineWidth=(.55+.4*p)*Math.sqrt(zoom);
        c.beginPath();c.moveTo(aX-d,aY-d*(z-.25));c.lineTo(aX,aY);c.lineTo(aX+d,aY-d*(1.3-z));c.stroke();
      }
      c.globalAlpha=alpha;
      dot(c,x,u,(1.85+f*2.5)*zoom,color,'white',.7);
      if(glow>.1||pointed===a) dot(c,x,u,(6+f*3+4*glow)*zoom,'transparent',color,1.4);
      c.globalAlpha=1;
    }
    if(!poster) {
      const x=clamp(w*t/900,1,w-1);
      line(c,x,0,x,h,ink,1.2);
      dot(c,x,3,3,ink);
    }
  }
  const laneStats=$(el,'.lane-stats');
  const observed=d=>Math.min(900,Math.round(d.swarmAt));
  function render(){
    second=Math.floor(t);
    const n=eventAt(), picked=selected(), hits=picked.filter(a=>poster||a.s<=t);
    seek.value=Math.floor(t);
    seek.setAttribute('aria-valuetext',clock(t)+' elapsed. '+n.title);
    time.textContent=poster?'15 min':clock(t);
    if(poster&&lane<0){
      read.textContent='Replay the Starling run';
      report.textContent='Three builders, one judge and 79 model calls. Can they beat one agent with two helpers?';
    } else if(poster){
      read.textContent=names[lane]+' · '+hits.length+' calls';
      report.textContent=fmt(hits.reduce((sum,a)=>sum+a.n,0))+' output tokens. '+(lane===3?'The judge checks the final submission.':lane===0?'This agent also combines their work.':'Press play to follow this builder.');
    } else if(read.textContent!==n.title){read.textContent=n.title;report.textContent=n.body}
    laneStats.hidden=lane<0||poster;
    if(!laneStats.hidden)laneStats.textContent=names[lane]+' · '+hits.length+' '+(hits.length===1?'call':'calls')+' · '+fmt(hits.reduce((sum,a)=>sum+a.n,0))+' output tokens';
    if(!compare.hidden){
      const now=poster?4:data.checkpoints.filter(d=>observed(d)<=t).length-1;
      if(now!==slot)showScores(now);
    }
    prev.disabled=poster||t===0; next.disabled=t>=900;
    if(!log.hidden) all(log,'button').forEach((b,i)=>{b.hidden=!feed().includes(events[i]);b.classList.toggle('current',+b.value===n.t)});
    draw();
  }
  function refreshButton(){
    button(go,playing?'Pause replay':t>=900?'Replay from the start':poster?'Play Starling replay':'Resume replay',playing?'pause':t>=900?'repeat':'play');
  }
  function pause(){playing=false;cancelAnimationFrame(raf);refreshButton();draw()}
  function jump(to){pause();poster=false;t=clamp(to,0,900);refreshButton();render()}
  function frame(now){
    if(!playing)return;
    if(now-last<29){raf=requestAnimationFrame(frame);return}
    const elapsed=Math.min(150,now-last)/1000;last=now;
    if(multiplier)t=Math.min(t+elapsed*multiplier,900);
    else {
      const event=eventAt(), end=feed().find(d=>d.t>t)?.t??900;
      const readTime=clamp(event.body.length/27,3.3,6);
      t=Math.min(end,t+elapsed*(end-event.t)/readTime);
    }
    if(t>=900)pause();
    if(second!==Math.floor(t)||!playing)render();else draw();
    if(playing) raf=requestAnimationFrame(frame);
  }
  go.onclick=()=>{
    if(playing){pause();return}
    if(t>=900)t=0;
    poster=false;playing=true;render();last=performance.now();refreshButton();raf=requestAnimationFrame(frame);
  };
  speed.onclick=()=>{
    const options=[0,10,30,60,1];
    multiplier=options[(options.indexOf(multiplier)+1)%options.length];
    speed.textContent=multiplier?multiplier+'×':'Auto';
    speed.title=multiplier?'Change replay speed':'Guided replay. Change speed';
    speed.setAttribute('aria-label',multiplier?'Replay speed '+multiplier+' times, click to change':speed.title);
  };
  prev.onclick=()=>jump((feed().filter(e=>e.t<t-.001).pop()||{t:0}).t);
  next.onclick=()=>jump((feed().find(e=>e.t>t+.001)||{t:900}).t);
  function pickLane(i){
    lane=lane===i?-1:i;
    all(el,'[data-lane]').forEach((b,k)=>b.setAttribute('aria-pressed',k===lane?'true':'false'));
    render();
  }
  all(el,'[data-lane]').forEach((b,i)=>b.onclick=()=>pickLane(i));
  seek.oninput=()=>jump(+seek.value);
  const hideTip=()=>{tip.hidden=true;pointed=null;draw()};
  function inspect(e) {
    const r=canvas.getBoundingClientRect(),y=e.clientY-r.top,x=e.clientX-r.left;
    const j=clamp(Math.floor(y*4/r.height),0,3);
    const nearest=selected().filter(a=>a.j===j).sort((a,b)=>Math.abs(x-a.s*r.width/900)-Math.abs(x-b.s*r.width/900))[0];
    if(!nearest||Math.abs(x-nearest.s*r.width/900)>Math.max(r.width*.07,24)){hideTip();return}
    pointed=nearest;tip.hidden=false;
    tip.textContent=clock(pointed.s)+' · '+fmt(pointed.n)+' tokens';
    tip.style.left=clamp(pointed.s*r.width/900,tip.offsetWidth/2,r.width-tip.offsetWidth/2)+'px';
    tip.style.top=(j+.5)*r.height/4+'px';draw();
  }
  seek.onpointermove=inspect; seek.onpointerdown=inspect;
  seek.onpointerleave=e=>{if(e.pointerType!=='touch')hideTip()};
  seek.onpointercancel=hideTip; seek.onblur=hideTip;
  log.innerHTML=events.map(e=>`<button type="button" value="${e.t}"><time>${clock(e.t)}</time>${e.title}</button>`).join('');
  all(log,'button').forEach(b=>b.onclick=()=>{jump(+b.value);$(el,'.log').click();go.focus({preventScroll:true}); go.scrollIntoView({block:'nearest'})});
  compare.innerHTML=`<div class="r-choices"><strong>Checkpoint</strong>${data.checkpoints.map((d,i)=>`<button type="button" value="${i}">${d.t/60}m</button>`).join('')}</div>
    <table><thead><tr><th>Setup</th><th>Cycles</th><th>Tokens</th></tr></thead><tbody></tbody></table><p></p>`;
  function showScores(i){
    slot=i;
    all(compare,'button').forEach((b,k)=>b.setAttribute('aria-pressed',i===k?'true':'false'));
    $(compare,'table').hidden=i===-1;
    if(i===-1){
      $(compare,'p').textContent='No score yet. Select a checkpoint or play through the first three minutes.';return;
    }
    const point=data.checkpoints[i];
    const rows=[['Solo, best of three','bestOfThree'],['With subagents','y'],['Starling swarm','z']];
    const best=Math.min(...rows.map(([,k])=>point[k].cycles));
    $(compare,'tbody').innerHTML=rows.map(([name,key])=>`<tr class="${point[key].cycles===best?'best':''}"><td>${name}</td><td>${fmt(point[key].cycles)}</td><td>${fmt(point[key].tokens)}</td></tr>`).join('');
    $(compare,'p').textContent=['Only the shared file counts. Builder 2 already has a version that takes 1,416 cycles in its own folder.','The swarm has submitted a faster program. The subagents’ shared file still has the starter code.','The subagents now lead the swarm by five cycles.','All teams have reached their final score. The judge is still checking the swarm’s result.','Subagents saved seven cycles and used fewer tokens than the swarm.'][i]+' Fewer cycles wins.';
  }
  all(compare,'button').forEach((b,i)=>b.onclick=()=>{jump(observed(data.checkpoints[i]))});
  function toggle(which,other,key,otherKey){
    const trigger=$(el,key);
    trigger.onclick=()=>{
      which.hidden=!which.hidden;other.hidden=true;
      trigger.setAttribute('aria-expanded',String(!which.hidden));
      $(el,otherKey).setAttribute('aria-expanded','false');
      if(!which.hidden){
        pause();
        render();
      }
    };
  }
  toggle(log,compare,'.log','.compare');toggle(compare,log,'.compare','.log');
  refreshButton();render();
  if(location.hash==='#race')$(el,'.compare').click();
  return {pause,resize:draw};
}


// Turn the displayed physical signal into audio by playing the same samples faster.
// Band-limited by the source sampling rate. The fade suppresses clicks at the ends.
let audio, voice, generation=0;
function silence(){ generation++; if(voice){voice.stop();voice=null} }
async function listen(values,hz,rate,done) {
  silence();
  const request=generation;
  const Context=window.AudioContext||window.webkitAudioContext;
  audio ||= new Context();
  await audio.resume();
  if(request!==generation)return false;
  const sr=audio.sampleRate, length=Math.ceil(values.length*sr/hz/rate);
  const buffer=audio.createBuffer(1,length,sr);
  const out=buffer.getChannelData(0), peak=Math.max(...values.map(Math.abs))||1;
  for(let i=0;i<length;i++){
    const idx=i*hz*rate/sr, j=Math.floor(idx);
    const sample=values[j]+(idx-j)*((values[j+1]??values[j])-values[j]);
    out[i]=.43*sample/peak*Math.min(1,i/(sr*.003),(length-i)/(sr*.008));
  }
  const node=audio.createBufferSource();node.buffer=buffer;node.connect(audio.destination);
  voice=node;node.onended=()=>{if(voice===node){voice=null;done?.()}node.disconnect()};
  node.start();return true;
}
function initTap(el,rounds,records){
  const ru=el.lang==='ru';
  const t=(en,russian)=>ru?russian:en;
  const decimal=(value,digits)=>ru?value.toFixed(digits).replace('.',','):value.toFixed(digits);
  const stations=Object.entries(records.positions_mm).map(([name,[x,y]])=>({name,x,y}));
  // The rings are puzzle clues from the labelled positions. The matcher never gets them.
  // For two possible intersections the written clue distinguishes the correct one.
  const clues=[
    ['BC',t('Tap the crossing on the left.','Отметьте левую точку пересечения.')],
    ['AC',t('Find the point where the two rings cross.','Где пересекаются окружности?')],
    ['AB',t('On the map, tap the right-hand crossing of the two rings.','Отметьте правую точку пересечения.')],
    ['BC',t('Choose the crossing closer to A.','Выберите пересечение ближе к A.')],
    ['AB',t('Find the crossing on the bottom edge of the triangle.','Ищите пересечение на нижней стороне треугольника.')],
    ['AB',t('Choose the crossing closer to C.','Выберите пересечение ближе к C.')],
    ['AC',t('Pick the crossing inside the triangle.','Выберите пересечение внутри треугольника.')],
    ['AC',t('Choose the crossing farther from B.','Выберите пересечение дальше от B.')]
  ];
  const sequence=[2,1,4,0,3,6,5,7];
  const observations=[
    t('A felt the hardest jolt. This time, it really was the closest sensor.','Сильнее всего тряхнуло A. На этот раз он и правда был ближе всех.'),
    t('The tap landed at B. A felt a jolt almost as strong, even from 22 cm away.','Я стукнул у B. В 22 см от него датчик A тряхнуло почти так же сильно.'),
    t('I tapped next to C, but A felt nearly twice the jolt, 25 cm away.','Я стукнул у C. А датчик A в 25 см от него тряхнуло почти вдвое сильнее.'),
    t('The tap was halfway from A to B. All three sensors peaked almost at once.','Ровно посередине между A и B. Все три датчика показали пик почти одновременно.'),
    t('A and C were equally close. A still felt a 30% bigger jolt.','До A и C одинаковое расстояние. А пик у A на 30% выше.'),
    t('B and C were equally close. A was farthest away and felt the strongest jolt.','До B и C поровну. Датчик A был дальше всех, а тряхнуло его сильнее всего.'),
    t('Right in the middle. The peaks at A and C differed by less than 3%.','В самом центре. Пики у A и C отличаются меньше чем на 3%.'),
    t('Outside the triangle. Even the computer’s closest examples fell short of my tap.','За пределами треугольника. Даже самые похожие удары из базы оказались ближе к центру.')
  ];
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const cm=n=>decimal(n/10,1)+t('\u00a0cm','\u00a0см');
  const sensors=[blue,ochre,green];
  let count=0,guess=null,checked=false,mode='quiz',explored=2,matches=false;
  const query=new URLSearchParams(location.search);
  const standalone=el.hasAttribute('data-challenge');
  const hard=standalone && query.get('mode')==='hard';
  const challenge=standalone && /^[0-8]$/.test(query.get('beat')) ? Number(query.get('beat')) : null;
  if(standalone){
    const langLink=document.querySelector('.tap-opening .language a');
    const address=new URL(langLink.href);
    if(challenge!==null)address.searchParams.set('beat',challenge);
    if(hard)address.searchParams.set('mode','hard');
    langLink.href=address.href;
  }
  let results=[],reveal=-5000,ringStart=-5000,timer=0,blind=hard;
  const current=()=>sequence[count];
  const sample=()=>mode==='quiz'?rounds[current()]:{...rounds[explored],traces:records.signals[stations[explored].name]};
  el.innerHTML=`<div class="trial-top"><strong>${t('Where did I tap?','Где я стукнул?')}</strong><button type="button" class="practice"></button></div>
    <div class="t-intro" aria-live="polite"></div>
    <div class="bench">
      <div class="t-map">
        <canvas class="desk" tabindex="0" role="application" aria-describedby="desk-help"></canvas>
        <div class="t-result"><div id="desk-help" aria-live="polite"></div><button type="button" class="action primary"></button></div>
      </div>
      <div class="measure">
        <div class="t-score"><div class="t-mode"></div><div class="t-trail"></div></div>
        <canvas class="traces" role="img" aria-label="${t('Simultaneous acceleration traces and peak values','Записи ускорения и пиковые значения с трёх датчиков')}"></canvas>
        <div class="listen"><span>${t('300 ms · m/s²','300 мс · м/с²')}</span><button type="button">${icon('sound')} ${t('Hear tap','Послушать')}</button></div>
      </div>
    </div>
    <div class="detail-line"><span class="totals"></span><button type="button" class="matches" aria-expanded="false" hidden>${t('How it guessed','Как он угадал?')}</button><button type="button" class="t-level"></button></div>
    <div class="near" hidden></div>
    `+foot(t('Eight taps on a stone counter','Восемь ударов по каменной столешнице'),ru?`<p>Я прикрепил к столешнице три датчика движения. Между A и C — 24,8 см. Для каждого удара я знаю точное место, поэтому могу нарисовать подсказку — две окружности с центрами в датчиках. Радиус каждой равен расстоянию от датчика до моего пальца. Если окружности пересекаются дважды, текст над картой поможет выбрать точку.</p>
    <p>Двигайте точку пальцем, мышью или стрелками. С Shift шаг стрелки равен миллиметру. Нажмите Enter, чтобы поставить точку в центре или проверить ответ. За ошибку не больше 2 см получаете очко. Все восемь раундов можно пройти и без подсказок.</p>
    <p>На графиках реальные колебания. Для каждого удара масштаб у всех трёх записей одинаковый. Линия показывает, насколько модуль ускорения отклонился от среднего. Числа справа — максимальные по модулю отклонения в м/с². Для игры я разбил каждую запись на 180 отрезков и сохранил самый сильный всплеск в каждом. Чтобы услышать удар, я проигрываю самую сильную запись вдвое быстрее.</p>
    <p>Компьютер видит только колебания. Я исключил из базы все удары в ту же точку. Алгоритм сравнивает запись с 23 или 24 другими ударами, сдвигая три сигнала вместе во времени на величину до 20 мс. Он находит три самые похожие записи из разных точек и усредняет их координаты. Чем больше сходство, тем выше вес точки. Нейросеть из статьи в игре не участвует.</p>
    <p><a href="/assets/lab/rounds.json">Данные</a> · <a href="/assets/lab/locator.mjs">Код алгоритма</a> · <a href="https://t.me/nn_for_science/2714">Первое видео</a></p>`:`<p>I stuck three motion sensors to my counter. A and C are 24.8 cm apart. To turn each tap into a puzzle I used the known location to draw two circles. Each radius is the distance from that sensor to my finger. A clue helps you choose between crossings.</p>
    <p>Move your marker with a finger, mouse or arrow keys. Shift and an arrow move one millimetre. Press Enter to place a marker at the centre or check your guess. Score a point for each guess within 2 cm. You can also play all eight rounds without distance clues.</p>
    <p>The three lines are real vibrations, drawn on a common scale for each tap. Each shows the change in acceleration magnitude from its mean. The numbers are absolute peaks in m/s². Each game trace keeps the largest excursion in each of 180 time bins. To hear a tap I play the strongest trace at twice its original speed.</p>
    <p>The computer gets only the vibrations. I left out every example at the target location. A waveform matcher slides all three traces together by up to 20 ms to compare them with 23 or 24 other taps. Its guess is a weighted average of the three best matches from different places. This simple baseline is separate from the neural network in the article.</p>
    <p><a href="/assets/lab/rounds.json">Round data</a> · <a href="/assets/lab/locator.mjs">Matcher code</a> · <a href="https://t.me/nn_for_science/2714">Original demo</a></p>`,'/writing/localizing-a-tap/#pretraining',t('How I trained it','Как я обучал модель'));
  const goal=document.createElement('div');
  goal.className='tap-target';
  goal.hidden=true;
  if(challenge!==null)el.prepend(goal);
  if(ru)$(el,'.lab-foot summary').textContent='Как это работает';
  const desk=$(el,'.desk'), waves=$(el,'.traces'), title=$(el,'.trial-top strong'), toggle=$(el,'.practice');
  const info=$(el,'#desk-help'), check=$(el,'.t-result button'), status=$(el,'.totals'), more=$(el,'.matches'), hint=$(el,'.near'), modeBox=$(el,'.t-mode');
  const intro=$(el,'.t-intro'), trail=$(el,'.t-trail'), level=$(el,'.t-level'),audioBtn=$(el,'.listen button');
  function geometry(w,h){
    const factor=Math.min((w-30)/415,(h-35)/386);
    return {factor,at:p=>[w/2+p.x*factor, h/2-(p.y+12)*factor]};
  }
  function drawDesk(now=performance.now()){
    const s=surface(desk);if(!s)return;
    const {c,w,h}=s, {factor,at}=geometry(w,h);
    const row=sample(),pts=stations.map(at);
    c.save();
    const grad=c.createLinearGradient(0,0,w,h);
    grad.addColorStop(0,'#f7f9fd');grad.addColorStop(1,'#edf3fa');
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    for(let i=w/2%16;i<w;i+=16)for(let j=h/2%16;j<h;j+=16)dot(c,i,j,.73,'#b4c6df');
    c.beginPath();c.moveTo(...pts[0]);c.lineTo(...pts[1]);c.lineTo(...pts[2]);c.closePath();
    c.fillStyle='#184ec608';c.fill();c.lineWidth=1;c.setLineDash([3,4]);c.strokeStyle='#83a5d8';c.stroke();c.setLineDash([]);
    const playing=mode==='quiz',show=playing&&checked||mode==='explore';
    const truth=at(row.truth);
    if(!blind&&playing){
      // Keep the actual crossing fixed while a short wavefront travels to it.
      const p=reduced.matches?1:clamp((now-ringStart)/500,0,1);
      if(p<1&&!checked){cancelAnimationFrame(timer);timer=requestAnimationFrame(drawDesk)}
      stations.forEach((station,i)=>{
        if(!clues[current()][0].includes(station.name))return;
        const r=distance(station,row.truth)*factor;
        if(!checked&&p<1){
          c.globalAlpha=.75*(1-p);
          dot(c,...pts[i],r*(1-Math.pow(1-p,2)),'transparent',sensors[i],1.5);
        }
        c.globalAlpha=checked ? .16 : 1;
        dot(c,...pts[i],r,sensors[i]+'09',sensors[i]+'20',8);
        dot(c,...pts[i],r,'transparent',sensors[i],1.75);
        c.globalAlpha=1;
      });
    }
    if(show){
      const seconds=(now-reveal)/1000;
      for(let i=0;i<4;i++){
        const r=seconds*1.1-i*.13;
        if(r>=0&&r<1){
          c.globalAlpha=(1-r)*.67;
          dot(c,...truth,r*w*.92,'transparent',green,1.2); c.globalAlpha=1;
        }
      }
      if(!reduced.matches&&seconds<1.28){cancelAnimationFrame(timer);timer=requestAnimationFrame(drawDesk)}
    }
    if(checked&&playing){
      if(matches){
        row.neighbors.forEach((point,i)=>{
          const p=at(point);
          line(c,...p,...at(row.prediction),ochre,1.25,[2,3]);dot(c,...p,point.weight*17,'#cf601d44',ochre,1);
        });
      }
      line(c,...at(guess),...truth,blue,1.55,[3,3]);
      line(c,...at(row.prediction),...truth,ochre,1.55,[3,3]);
    }
    pts.forEach(([x,y],i)=>{
      const high=i===1;
      dot(c,x,y,6.4,'white',sensors[i],1.8);
      dot(c,x,y,2.65,sensors[i]);
      c.font='600 14px Hanken,sans-serif'; c.textAlign='center';c.strokeStyle='#f7f9fd';c.lineWidth=4;
      c.strokeText(stations[i].name,x,y+(high?-13:24));
      c.fillStyle=sensors[i];
      c.fillText(stations[i].name,x,y+(high?-13:24));
    });
    if(show){
      // Tag the actual tap on the map, clear of sensor letters and competing marks.
      const [tx,ty]=truth;
      const obstacles=[...pts,...pts.map(([x,y],i)=>[x,y+(i===1?-18:20)])];
      if(playing)obstacles.push(at(row.prediction),at(guess));
      const offsets=[[44,0],[-44,0],[0,-34],[0,34],[38,-28],[-38,-28],[38,28],[-38,28]];
      const label=offsets.map(([u,v])=>[tx+u,ty+v]).find(([x,y])=>
        x>31&&x<w-31&&y>14&&y<h-21&&obstacles.every(([a,b])=>Math.abs(a-x)>37||Math.abs(b-y)>17));
      if(label){
        const [x,y]=label;
        line(c,tx,ty,x,y,green,1);
        c.fillStyle=green;
        c.beginPath();c.roundRect(x-25,y-10,50,20,5);c.fill();
        c.font='600 12px Hanken,sans-serif'; c.textAlign='center'; c.fillStyle='white';
        c.fillText(t('My tap','Удар'),x,y+4);
      }
      dot(c,...truth,factor*20,'#00786215',green,2.2);
      dot(c,...truth,4,green,'white',1);
    }
    if(checked&&playing){
      const [x,y]=at(row.prediction);
      c.beginPath(); c.moveTo(x,y-7);c.lineTo(x+7,y);c.lineTo(x,y+7);c.lineTo(x-7,y);
      c.closePath(); c.fillStyle=ochre;c.fill();c.lineWidth=1;c.strokeStyle='white';c.stroke();
    }
    if(guess&&playing){
      const [x,y]=at(guess); dot(c,x,y,5,blue,'white');
      if(!show){
        line(c,0,y,w,y,'#184ec677',1,[3,5]);line(c,x,0,x,h,'#184ec677',1,[3,5]);
        dot(c,x,y,factor*20,'#184ec611',blue,1);
      }
    }
    const len=factor*100;
    line(c,14,h-14,14+len,h-14,subtle,1.15);
    for(const x of [14,14+len])line(c,x,h-17,x,h-11,subtle,1.15);
    c.fillStyle=subtle;c.font='11px PlexMono,monospace';c.textAlign='left';c.fillText(t('10 cm','10 см'),19+len,h-10);
    c.restore();
  }
  function drawWaves() {
    const s=surface(waves);if(!s)return;
    const row=sample(),{c,w,h}=s, step=h/3, top=Math.max(...Object.values(row.peaks)), colors=sensors;
    stations.forEach(({name},i)=>{
      const sig=row.traces[name], mid=(i+.5)*step;
      const left=22,right=w-48;
      line(c,left,mid,right,mid,'#c4d1e0',1);
      c.beginPath();
      sig.forEach((v,j)=>c.lineTo(left+j/(sig.length-1)*(right-left),mid-.445*step*v/top));
      c.strokeStyle=colors[i];c.lineWidth=1.35;c.stroke();
      c.font='12px PlexMono,monospace';c.fillStyle=colors[i];c.textAlign='left';c.fillText(name,1,mid+4);
      c.textAlign='right';c.fillText(decimal(row.peaks[name],2),w,mid+4);
    });
    waves.setAttribute('aria-label',t('Peak acceleration in metres per second squared. ','Пиковое ускорение в метрах на секунду в квадрате. ')+Object.entries(row.peaks).map(([k,v])=>k+' '+decimal(v,2)).join(t(', ',' · ')));
  }
  function resize(){drawDesk();drawWaves()}
  function radar(){reveal=reduced.matches?-5000:performance.now();drawDesk()}
  const points=()=>results.filter(([d])=>d<=20).length;
  const complete=()=>results.length===sequence.length;
  const avg=k=>cm(results.reduce((sum,r)=>sum+r[k],0)/results.length);
  function round(){
    pause();

    const quiz=mode==='quiz',row=sample(),n=results.length;
    const directions=blind?t('Use the three vibrations to guess where I tapped.','Угадайте место удара по трём записям.'):clues[current()][1];
    const rings=stations.filter(p=>clues[current()][0].includes(p.name))
      .map(p=>cm(distance(row.truth,p))+t(' from ',' от ')+p.name).join(', ');
    const instruction=quiz?directions+' '+(blind?'':rings+'. ')+
      t('A is bottom left, B is top centre, C is bottom right. Move with arrows and check with Enter.','A слева внизу, B вверху по центру, C справа внизу. Перемещайте точку стрелками. Для проверки нажмите Enter.'):t('Tap beside ','Удар у датчика ')+stations[explored].name;
    desk.setAttribute('aria-label',instruction);
    desk.tabIndex=quiz?0:-1;
    desk.style.cursor=quiz&&!checked?'crosshair':'default';
    desk.setAttribute('role',quiz?'application':'img');
    matches=false;
    more.hidden=!quiz||!checked;
    more.textContent=t('How it guessed','Как он угадал?');
    more.setAttribute('aria-expanded','false');
    hint.hidden=true;
    level.hidden=!quiz||(count>0&&!complete())||(checked&&!complete());
    level.textContent=blind?t('Play with rings','С подсказками'):t('Play without rings','Без подсказок');
    title.textContent=!quiz?t('Three real taps','Три удара'):complete()?t('You found '+points()+' of 8 taps','В цель — '+points()+' из 8'):t('Where did I tap?','Где я стукнул?');
    toggle.textContent=quiz?t('Try examples','Примеры'):t('Back to game','К игре');
    check.hidden=trail.hidden=!quiz;
    check.disabled=!guess;
    check.textContent=checked?(complete()?t('Play again','Ещё раз'):t('Next tap','Дальше')):t('Check guess','Проверить');
    if(quiz){
      modeBox.textContent=t('Tap ','Удар ')+(count+1)+t(' of 8',' из 8');
      trail.innerHTML=sequence.map((_,i)=>'<i class="'+(i<n?(results[i][0]<=20?'hit':'miss'):i===count?'now':'')+'"></i>').join('');
      trail.setAttribute('aria-label',t(points()+' points from '+n+' guesses','Попаданий '+points()+' из '+n));
      const total=t(points()+' of '+n+' within 2 cm','В пределах 2 см — '+points()+' из '+n);
      if(!checked){
        ringStart=performance.now();
        intro.textContent=directions+t(' Get within 2 cm for a point.',' За точность до 2 см — очко.');
        info.textContent=guess?t('Drag to adjust.','Сдвиньте точку.'):t('Mark a spot on the map.','Отметьте точку.');
        status.textContent=n?total+t(' · Average miss ',' · Средняя ошибка ')+avg(0):
          blind?t('Hard mode. You get only the recordings.','Без подсказок. У вас только записи с датчиков.'):t('Each ring shows the distance to my tap. The lines show the vibrations each sensor felt.','Радиус каждой окружности равен расстоянию от датчика до удара. На графиках видно, как дрожала столешница.');
      }else{
        const miss=results[count][0],base=results[count][1];
        const feedback=miss<=5?t('Bullseye!','В яблочко!'):miss<=20?t('On target!','Есть очко!'):t('Off by ','Ошибка ')+cm(miss)+'.';
        intro.innerHTML='<b>'+feedback+'</b> '+observations[current()];
        info.innerHTML='<span class="mine">● '+t('You ','Вы ')+cm(miss)+'</span><span class="est">◆ '+t('Computer ','Компьютер ')+cm(base)+'</span>';
        status.textContent=(complete()?t('Final average miss ','Средняя ошибка за игру '):total+t(' · Average miss ',' · Средняя ошибка '))+avg(0)+(blind?t(' · Computer ',' · Компьютер ')+avg(1):'');
        hint.textContent=t('The green circle marks the real tap. The computer only saw the vibrations. Its three closest matches contributed ','Зелёный круг отмечает место удара. Компьютер получил только записи с датчиков. Он нашёл три самых похожих удара. Их вес в расчёте составил ')+row.neighbors.map(m=>decimal(100*m.weight,1)+'%').join(', ')+t('. Bigger orange circles had more influence.','. Чем больше оранжевый круг, тем сильнее этот пример повлиял на ответ.');
      }
    } else {
      modeBox.innerHTML=t('Tap near ','Удар у ')+stations.map(({name},i)=>'<button type="button" aria-pressed="'+(i===explored)+'">'+name+'</button>').join('');
      all(modeBox,'button').forEach((b,i)=>b.onclick=()=>{explored=i;round();all(modeBox,'button')[i].focus({preventScroll:true})});
      intro.textContent=t('Pick a sensor. Compare what all three recorded when I tapped beside it.','Выберите датчик. Сравните записи всех трёх, когда я стукнул рядом с ним.');
      info.textContent=observations[explored];
      status.textContent='';
    }
    if (challenge!==null) {
      goal.hidden=!quiz || blind!==hard;
      const target=challenge+'/8';
      goal.textContent=complete()
        ? (points()>challenge?t('You beat ','Вы превзошли результат '):points()===challenge?t('You matched ','Вы повторили результат '):t('Score to beat ','Цель — '))+target
        : challenge===8?t('Can you match 8/8?', 'Сможете повторить 8/8?'):t('Can you beat '+target+'?', 'Сможете набрать больше '+challenge+' из 8?');
    }
    el.dataset.score=String(points());
    el.dataset.mode=blind?'hard':'rings';
    const summary=complete()&&quiz ? t(
      'I found '+points()+' of 8 taps within 2 cm '+(blind?'using vibrations alone.':'with the ring clues.'),
      'Мой результат — '+points()+' из 8 с точностью до 2 см '+(blind?'без подсказок.':'с подсказками.')
    ) : '';
    el.dispatchEvent(new CustomEvent('game-score',{bubbles:true,detail:summary}));
    if(!quiz||checked)radar();
    resize();
  }
  function place(x,y){
    if(checked||mode!=='quiz')return;
    guess={x:clamp(Math.round(x),-203,203),y:clamp(Math.round(y),-202,178)};
    check.disabled=false;
    info.textContent=t('Drag to adjust.','Сдвиньте точку.');
    const detail=document.createElement('span');
    detail.className='t-sr';
    detail.textContent=t('Guess in millimetres from centre. '+guess.x+' east, '+guess.y+' north.',
      'Координаты от центра в миллиметрах. По горизонтали '+guess.x+', по вертикали '+guess.y+'.');
    info.append(detail);
    drawDesk();
  }
  drag(desk,e=>{
    const r=desk.getBoundingClientRect(),g=geometry(r.width,r.height);
    place((e.clientX-r.left-r.width/2)/g.factor,(r.height/2-e.clientY+r.top)/g.factor-12);
  });
  desk.onkeydown=e=>{
    if(mode!=='quiz')return;
    if(e.key==='Enter'){e.preventDefault(); if(e.repeat)return; if(!guess)place(0,0);else check.click();return}
    const moves={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
    const move=moves[e.key],step=e.shiftKey?1:10;
    if(move){e.preventDefault();place((guess?.x||0)+move[0]*step,(guess?.y||0)+move[1]*step)}
  };
  function reset(playBlind){
    // Each replay contains all eight measured taps exactly once.
    for(let i=sequence.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [sequence[i],sequence[j]]=[sequence[j],sequence[i]];
    }
    blind=playBlind;count=0;results=[];guess=null;checked=false;
    round();
    desk.focus({preventScroll:true});
  }
  level.onclick=()=>reset(!blind);
  check.onclick=()=>{
    if(checked){
      if(complete()){reset(blind);return}
      count++;guess=null;checked=false;
      round();desk.focus({preventScroll:true});return;
    }
    if(!guess)return;
    checked=true;
    const row=sample();
    results.push([distance(guess,row.truth),distance(row.prediction,row.truth)]);
    round();
  };
  more.onclick=()=>{
    matches=!matches;hint.hidden=!matches;more.textContent=matches?t('Hide explanation','Скрыть разбор'):t('How it guessed','Как он угадал?');
    more.setAttribute('aria-expanded',String(matches));drawDesk();
  };
  toggle.onclick=()=>{mode=mode==='quiz'?'explore':'quiz';round()};
  audioBtn.onclick=async()=>{
    const row=sample(),strongest=Object.keys(row.peaks).sort((a,b)=>row.peaks[b]-row.peaks[a])[0];
    const sig=row.traces[strongest];
    try {if(await listen(sig, sig.length/.3, 2,()=>audioBtn.classList.remove('sound-on')))audioBtn.classList.add('sound-on')}
    catch{audioBtn.textContent=t('Sound unavailable','Нет звука')}
  };
  function pause(){cancelAnimationFrame(timer);silence();audioBtn.classList.remove('sound-on')}
  round();
  return {resize,pause};
}

function initQuake(el,record,model) {
  const phases=['P','S'], refs=record.arrivals.map(r=>r.seconds), axes=['Z','N','E'], colors=[blue,green,ochre];
  const series=axes.map(k=>record.channels['BH'+k]), hz=record.sampleRateHz, duration=(series[0].length-1)/hz;
  const fmtTime=t=>t.toFixed(2)+' s';
  let mask='ENZ', mode='pick', zoom=-1, active=0, cursor=null, selections=[null,null], pinned=false, span=[0,duration], frame=0, sounding=false;
  let hint=false, run=0, held=false, best=Infinity, edit=false;
  const cuts=[[0,duration],[2,23],[.75,20],[3,28],[1,26]];
  const res=()=>model.results[mask];
  const xAt=(t,w)=>(t-span[0])/(span[1]-span[0])*w;
  const onScreen=t=>t!==null&&t>=span[0]&&t<=span[1];
  const delta=(n,ref)=>Math.abs(n-ref)<.005?'within 0.01 s':fmtTime(Math.abs(n-ref))+(n<ref?' early':' late');
  el.innerHTML=`<div class="quake-head"><strong>Can you beat my AI?</strong><button type="button" class="attempt">See answer</button></div>
    <div id="q-guide" aria-live="polite"></div>
    <div class="q-board" hidden></div>
    <div class="q-tools">
      <div class="sources" role="group" aria-label="Components available to PhaseHunter">${['Vertical','North','East'].map((name,i)=>`<button type="button" data-axis="${axes[i]}" aria-pressed="true">${name}</button>`).join('')}</div>
      <span class="q-where"></span>
      <button type="button" class="sonify" title="Hear the motion at 50 times its original speed">${icon('sound')} Hear quake at 50×</button>
    </div>
    <canvas tabindex="0" class="motion" role="slider" aria-label="Time in the seismic recording. Use arrow keys, then Enter to mark a wave." aria-valuemin="0" aria-valuemax="30" aria-valuenow="0" aria-describedby="q-guide"></canvas>
    <div class="q-actions"><span class="q-position"></span><button type="button" class="q-clue">Hint</button><div class="q-views"></div></div>
    <div class="q-picks"><div></div><button type="button" class="action primary" disabled>Check picks</button></div>
    <div class="q-insight" hidden></div>
    <div class="q-pair" hidden>${phases.map(p=>`<div><div class="q-strip"><strong>${p} wave</strong><span></span></div><canvas role="img" class="spread"></canvas><div class="pick-values"></div></div>`).join('')}</div>
    `+foot('A 30-second window at station CI.WBS',`<p>These traces show two waves from the magnitude 6.4 Ridgecrest earthquake on July 4, 2019. Try to match the analyst who marked them. Your score is the average of your two absolute timing errors, rounded to milliseconds. Lower wins. PhaseHunter always plays with all three channels. Replays show different cuts of the same recording, with the clock still starting at the original zero. The hint shades a broad search area. Hold the trace to magnify three seconds.</p>
    <p>The P wave squeezes the rock along its path. Look for the first small wiggle. The S wave shakes the rock sideways and arrives later. Try marking both on the recording. Drag to refine a pick, or move with the arrow keys and press Enter. Shift moves a second at a time.</p>
    <p>I used the same three traces as in my <a href="${record.provenance.notebook}">PhaseHunter notebook</a>. The display shows original 40 Hz samples. Zooming scales all three by the largest visible amplitude. The analyst marked the arrivals on the same station’s high-rate HHZ and HHN channels. Those picks are a reference, with uncertainty of their own.</p>
    <p>Turn components off to see what the model does with missing data. I ran the <a href="https://huggingface.co/crimeacs/PhaseHunter/tree/main/ckpts">published STEAD checkpoint</a> here seven times, once for each combination. I resampled to 100 Hz, centered each channel, normalized by the overall peak, and zeroed the omitted channels. The page switches between saved results.</p>
    <p>Each blue dot is one of 128 estimates. The blue line marks the peak of their smoothed distribution, the dashed line the analyst. Both plots cover one second. These estimates share model weights. Their spread is not a calibrated probability. Close agreement among the estimates can still leave a large timing error. Sound plays the first active component at 50 times its recorded speed.</p>
    <p><a href="${record.provenance.event}">Event</a> · <a href="/assets/ridgecrest-ci-wbs.json">Traces and picks</a> · <a href="/assets/lab/phasehunter-estimates.json">Model estimates</a> · <a href="/assets/lab/reproduce.py" download>Reproduce in Python</a> · <a href="https://github.com/crimeacs/PhaseHunter">GitHub</a></p>
    <p><a href="https://doi.org/10.7914/SN/CI">Southern California Seismic Network (Caltech/USGS)</a> via the <a href="https://doi.org/10.7909/C3WD3xH1">Southern California Earthquake Data Center</a>.</p>`,location.pathname==='/'?'/writing/phasehunter/':record.provenance.notebook,location.pathname==='/'?'PhaseHunter':'Original notebook');
  const wave=$(el,'.motion'), guide=$(el,'#q-guide'), pair=$(el,'.q-pair'), plots=all(pair,'.spread'), head=$(el,'.attempt');
  const loc=$(el,'.q-position'), views=$(el,'.q-views'), options=all(el,'[data-axis]'), listenBtn=$(el,'.sonify');
  const picks=$(el,'.q-picks'), pointBox=$(picks,'div'), check=$(picks,'.action');
  const title=$(el,'.quake-head strong'), board=$(el,'.q-board'), clue=$(el,'.q-clue');
  const where=$(el,'.q-where'), insight=$(el,'.q-insight'), sources=$(el,'.sources');
  function lens(c,w,h,t) {
    // Keep the enlarged signal clear of the finger, including near either edge.
    const width=Math.min(224,w*.46), height=Math.min(h*.57,134);
    const x=xAt(t,w)<w/2?w-width-3:3, y=(h-height)/2;
    const center=Math.round(t*hz), half=Math.round(hz*1.5);
    const first=Math.max(center-half,Math.round(span[0]*hz)), last=Math.min(center+half,Math.round(span[1]*hz));
    const max=Math.max(1,...series.map(v=>Math.max(...v.slice(first,last+1).map(Math.abs))));
    const dx=(width-12)/(2*half), dy=(height-23)/3;
    c.save();
    c.fillStyle='#ffffff';c.fillRect(x,y,width,height);
    c.strokeStyle='#9eb3db';c.lineWidth=1;c.strokeRect(x,y,width,height);
    c.fillStyle=ink;c.textAlign='center';c.font='12px PlexMono,monospace';
    c.fillText(t.toFixed(3)+' s',x+width/2,y+14);
    line(c,x+width/2,y+19,x+width/2,y+height-3,ochre,1);
    series.forEach((v,i)=>{
      const base=y+19+dy*(i+.5);
      line(c,x+5,base,x+width-5,base,'#e3e7ef');
      c.beginPath();
      for(let j=first;j<=last;j++) c.lineTo(x+width/2+(j-center)*dx,base-v[j]*dy*.49/max);
      c.lineWidth=1.25;c.strokeStyle=colors[i];c.stroke();
    });
    c.restore();
  }
  function drawWave(){
    const s=surface(wave);if(!s)return;
    const {c,w,h}=s, top=25, bottom=h-23, dy=(bottom-top)/3, [lo,hi]=span;
    const start=Math.round(lo*hz), stop=Math.round(hi*hz);
    const max=Math.max(1,...series.map(v=>Math.max(...v.slice(start,stop+1).map(Math.abs))));
    c.font='11px PlexMono,monospace';
    if(hint&&mode==='pick') {
      const [from,to]=active?[10,16]:[3,9], x=xAt(from,w), end=xAt(to,w);
      c.fillStyle='#e8f0ff';c.fillRect(x,top,end-x,bottom-top);
      c.textAlign='center';c.fillStyle=blue;c.font='600 12px Hanken,sans-serif';
      if(end-x>70&&!onScreen(selections[active]))c.fillText('Look here',x+(end-x)/2,15);
      c.font='11px PlexMono,monospace';
    }
    const divisions=w<400?4:w<580?5:10, step=(hi-lo)/divisions;
    for(let j=0;j<=divisions;j++){
      const t=lo+step*j,x=xAt(t,w);
      line(c,x,top,x,bottom,'#dbe2ed',.9,[2,4]);
      c.textAlign=j===0?'left':x>w-15?'right':'center';
      c.fillStyle=subtle;c.fillText(String(+t.toFixed(2))+(x>w-15?' s':''),x,h-5);
    }
    for(const [i,sig] of series.entries()){
      const base=top+dy*(i+.5);
      line(c,0,base,w,base,'#dce4ec',1);
      if(!mask.includes(axes[i])){c.fillStyle=subtle;c.textAlign='left';c.fillText('Off',5,base-6);continue}
      c.beginPath();
      for(let j=start;j<=stop;j++) c.lineTo(xAt(j/hz,w),base-sig[j]*dy*.47/max);
      c.strokeStyle=colors[i];c.lineWidth=w<450?1.08:1.32;c.stroke();
    }
    for(let i=0;i<2;i++) {
      const ref=refs[i], peak=res()[phases[i]].peak, pick=selections[i];
      if(mode!=='pick'&&onScreen(peak))line(c,xAt(peak,w),top-3,xAt(peak,w),bottom,'#184ec69c',1.45);
      if(mode!=='pick'&&onScreen(ref)){
        const x=xAt(ref,w);
        line(c,x,top-4,x,bottom,ink,1.25,[3.5,4]);
        c.fillStyle=ink;c.font='600 14px Hanken,sans-serif';c.textAlign='center';c.fillText(mode==='result'?['First','Second'][i]:phases[i],x,14);
      }
      if(onScreen(pick)){
        const x=xAt(pick,w);
        line(c,x,top-3,x,bottom,ochre,1.65);
        dot(c,x,top,3.3,ochre,'white',.95);
        c.fillStyle=ochre;c.textAlign='center';c.font='600 14px Hanken,sans-serif';
        if(mode==='pick') {
          const px=clamp(x,10,w-10);
          dot(c,px,11,10,ochre);c.fillStyle='white';c.fillText(i+1,px,15.6);
        }
      }
    }
    if(onScreen(cursor)&&(!sounding||!reduced.matches)){
      const x=xAt(cursor,w);
      line(c,x,top,x,bottom,subtle,1);
      series.forEach((sig,i)=>{
        if(mask.includes(axes[i]))dot(c,x,top+dy*(i+.5)-sig[Math.round(cursor*hz)]*dy*.47/max,3.15,colors[i],'white',1);
      });
    }
    if(mode==='pick'&&onScreen(cursor)&&!sounding&&(held||pinned)&&zoom<0)lens(c,w,h,cursor);
    loc.textContent=onScreen(cursor)?cursor.toFixed(3)+' s':mode==='pick'?(zoom===-1?'Hold to magnify':'3 s detail'):'CI.WBS';
    const moment=onScreen(cursor)?cursor:lo;
    wave.setAttribute('aria-valuenow',String(moment));
    // Describe measured local motion while stepping through the 40 Hz traces.
    if(mode==='pick'){
      const j=Math.round(moment*hz);
      const level=series.map(v=>Math.max(...v.slice(Math.max(start,j-3),j+1).map(Math.abs)));
      const intensity=level.map(a=>a<max*.001?'quiet':a<max*.12?'faint':a<max*.62?'moderate':'strong');
      wave.setAttribute('aria-valuetext',moment.toFixed(3)+' seconds. Top to bottom, '+intensity.join(', '));
    }else wave.removeAttribute('aria-valuetext');
    wave.setAttribute('aria-valuemin',String(lo));wave.setAttribute('aria-valuemax',String(hi));
  }
  function drawStrip(canvas,i){
    const s=surface(canvas);if(!s)return;
    const {c,w,h}=s, {peak,samples}=res()[phases[i]], ref=refs[i];
    const x=t=>10+(w-20)*(t-ref+.13);
    line(c,0,h-5,w,h-5,'#dbe4f4');
    for(let j=0;j<=10;j++)line(c,10+j*(w-20)/10,h-5,10+j*(w-20)/10,h-1,'#9dabbe');
    // Stack by local density, preserving the exact horizontal coordinate of each member.
    const bins=new Map();
    for(const t of samples){
      const bin=Math.floor(x(t)/3.4);
      if(!bins.has(bin))bins.set(bin,[]);
      bins.get(bin).push(t);
    }
    const dy=Math.min(3.6,(h-16)/Math.max(...Array.from(bins.values(),v=>v.length)));
    for(const points of bins.values())points.forEach((t,j)=>dot(c,x(t),h-7-(j+.5)*dy,1.58,'#184ec68a'));
    line(c,x(peak),6,x(peak),h-5,blue,1.25);
    line(c,x(ref),4,x(ref),h-5,ink,1.25,[3,3]);
    if(selections[i]!==null&&x(selections[i])>=0&&x(selections[i])<=w){
      const px=x(selections[i]);line(c,px,5,px,h-5,ochre,1.4);dot(c,px,5,3,ochre);
    }
  }
  function resize(){drawWave(); if(!pair.hidden)plots.forEach(drawStrip)}
  const buttons=phases.map((name,i)=>{
    const b=document.createElement('button');
    b.type='button';
    b.onclick=()=>{
      pause();active=i;edit=true;hint=false;pinned=false;cursor=null;
      if(zoom!==-1)view(-1);
      readout();wave.focus({preventScroll:true});
    };
    pointBox.append(b);
    return b;
  });
  function stamp(){
    buttons.forEach((b,i)=>{
      const time=selections[i]===null?['First','Second'][i]:selections[i].toFixed(3)+' s';
      b.innerHTML=`<span>${i+1}</span>${time}`;
      b.classList.toggle('q-set',selections[i]!==null);
      b.setAttribute('aria-label','Move '+['first','second'][i]+' wave'+(selections[i]===null?'':' at '+time));
      b.setAttribute('aria-pressed',String(i===active));
    });
  }
  function score(){
    const errors=times=>times.map((t,i)=>Math.abs(t-refs[i]));
    const meanMs=e=>Math.round((e[0]+e[1])*500);
    const human=errors(selections), machine=errors(phases.map(p=>model.results.ENZ[p].peak));
    const you=meanMs(human), ai=meanMs(machine), prev=best;
    const diff=fmt(Math.abs(you-ai))+' ms';
    best=Math.min(best,you);
    el.dispatchEvent(new CustomEvent('game-score',{bubbles:true,detail:`On a real earthquake, my marks were off by ${fmt(you)} ms on average. PhaseHunter missed by ${fmt(ai)} ms. Can you beat us?`}));
    title.textContent=you===ai?'A tie to the millisecond':(you<ai?'You win by ':'AI wins by ')+diff;
    const width=Math.max(you,ai,1);
    board.innerHTML=[['You',you],['PhaseHunter',ai]].map(([name,n])=>
      `<div><span>${name}</span><i style="width:${100*n/width}%"></i><strong>${fmt(n)} ms</strong></div>`
    ).join('');
    const rescued=human[1]<machine[1];
    const feedback=rescued?'You beat the AI on the second wave.':'The AI caught the first wave within a millisecond.';
    const directions=selections.map((v,i)=>{
      const ms=Math.round(human[i]*10000)/10;
      return (ms<1000?ms+' ms':fmtTime(human[i]))+(v<refs[i]?' early':' late');
    });
    guide.textContent='Average miss from the analyst’s marks in milliseconds. Lower wins.';
    insight.textContent=`${feedback} Your first mark was ${directions[0]} and your second was ${directions[1]}.`;
    if(Number.isFinite(prev)) insight.textContent+=you<prev?' A new personal best.':' Your best so far is '+fmt(best)+' ms.';
    const more=document.createElement('button');
    more.type='button';more.textContent='Explore the model';
    more.onclick=()=>{change('compare');head.focus({preventScroll:true})};
    insight.append(' ',more);
    head.setAttribute('aria-label',title.textContent+'. You missed by '+fmt(you)+' milliseconds on average. PhaseHunter missed by '+fmt(ai)+' milliseconds. Play again');
  }
  function readout(){
    const p=res().P.peak,s=res().S.peak;
    if(mode==='pick'){
      const complete=!selections.includes(null), valid=complete&&selections[0]<selections[1];
      const hintText=active?'Look for a jump in both lower lines inside the blue band.':'Look for the first tiny ripple in the blue band.';
      const ask=active?'Tap where the lower two lines start shaking harder.':'Tap where the first faint ripple breaks the flat line.';
      const invalid=complete&&!valid&&!edit;
      const ready=valid&&!edit&&!hint;
      const text=invalid?'The second wave needs to come later. Move mark 2.':hint?hintText:ready?'Drag a mark to adjust it. Closest to the analyst wins.':ask;
      const step=invalid?2:active+1;
      guide.innerHTML=`<span>${ready?'Ready':'Wave '+step+' of 2'}</span>${text}`;
      check.disabled=!valid;
      clue.setAttribute('aria-pressed',String(hint));
      clue.textContent=hint?'Hide hint':'Hint';
      where.textContent=run?'Same quake, new cut':'Ridgecrest · M6.4';
      stamp();
      const zoomBtn=$(views,'button');
      zoomBtn.hidden=selections[active]===null;
      zoomBtn.textContent=zoom===-1?'Zoom in':'Zoom out';
    }else if(mode==='compare'){
      const a=mask==='ENZ'?'PhaseHunter matched the first wave, but all 128 guesses for the second were over half a second late. Switch off a direction to test it again.':'With '+options.filter(b=>mask.includes(b.dataset.axis)).map(b=>b.textContent.toLowerCase()).join(' and ')+' motion, the model puts P '+delta(p,refs[0])+' and S '+delta(s,refs[1])+'.';
      guide.textContent=a;
      plots.forEach((canvas,i)=>{
        const box=canvas.parentElement, peak=res()[phases[i]].peak;
        $(box,'.q-strip span').textContent=delta(peak,refs[i]);
        $(box,'.pick-values').innerHTML=`<span>Analyst ${fmtTime(refs[i])}</span> <span>Model ${fmtTime(peak)}</span>`+
          (selections[i]!==null?`<span>You ${fmtTime(selections[i])} · ${delta(selections[i],refs[i])}</span>`:'');
        canvas.setAttribute('aria-label',phases[i]+' wave. '+$(box,'.pick-values').textContent);
      });
    }
    resize();
  }
  function pause(){if(sounding)cursor=null;sounding=false;silence();cancelAnimationFrame(frame);listenBtn.classList.remove('sound-on')}
  function view(which){
    zoom=which;
    const game=mode==='pick', bounds=game?cuts[run]:[0,duration];
    if(which===-1)span=bounds;
    else{
      const center=game?selections[active]:refs[which];
      const left=Math.round(clamp(center-1.5,bounds[0],bounds[1]-3)*hz)/hz;
      span=[left,left+3];
    }
    if(!onScreen(cursor))cursor=null;
    all(views,'button').forEach((b,i)=>b.setAttribute('aria-pressed',String(game?zoom!==-1:i===which+1)));
    drawWave();
  }
  function change(next){
    pause();mode=next;active=0;pinned=held=hint=edit=false;cursor=null;
    const game=mode==='pick', comparing=mode==='compare';
    if(game)selections=[null,null];
    if(mode!=='result')el.dispatchEvent(new CustomEvent('game-score',{bubbles:true}));
    mask='ENZ';options.forEach(b=>{b.setAttribute('aria-pressed','true');b.disabled=false});
    pair.hidden=sources.hidden=!comparing;
    where.hidden=comparing;picks.hidden=clue.hidden=!game;
    board.hidden=insight.hidden=mode!=='result';
    head.removeAttribute('aria-label');
    head.textContent=game?'See answer':'Play again';
    head.classList.toggle('action',!game);head.classList.toggle('primary',!game);
    title.textContent=game?'Can you beat my AI?':'How PhaseHunter did';
    if(mode==='result'){
      where.textContent='Analyst’s marks · dashed';
      score();
    }
    wave.setAttribute('aria-label',game?'Time in the earthquake recording. Use arrows to move, Shift for whole seconds and Enter to mark.':'Time in the seismic recording');
    views.innerHTML=(game?['Zoom in']:mode==='result'?['30 s','Zoom 1','Zoom 2']:['30 s','Zoom P','Zoom S']).map(name=>`<button type="button">${name}</button>`).join('');
    all(views,'button').forEach((b,i)=>b.onclick=()=>{
      pause();hint=false;pinned=false;cursor=null;
      view(game?(zoom===-1?active:-1):i-1);
      if(game)readout();
    });
    view(-1);readout();
  }
  head.onclick=()=>{
    if(mode==='pick'){selections=[null,null];change('compare')}
    else{run=(run+1)%cuts.length;change('pick');wave.focus({preventScroll:true})}
  };
  clue.onclick=()=>{
    pause();hint=!hint;pinned=false;cursor=null;
    if(zoom!==-1)view(-1);
    readout();
  };
  check.onclick=()=>{change('result');head.focus({preventScroll:true});title.scrollIntoView({block:'nearest'})};

  options.forEach(b=>b.onclick=()=>{
    const key=b.dataset.axis, set=new Set(mask);
    if(set.has(key))set.delete(key);else set.add(key);
    if(!set.size)return;
    pause();mask=[...'ENZ'].filter(k=>set.has(k)).join('');
    options.forEach(n=>{
      n.setAttribute('aria-pressed',String(set.has(n.dataset.axis)));
      n.disabled=mask===n.dataset.axis;
    });
    readout();
  });
  const seek=t=>Math.round(clamp(t,span[0],span[1])*hz)/hz;
  function under(e){
    const r=wave.getBoundingClientRect();
    return seek(span[0]+(e.clientX-r.left)/r.width*(span[1]-span[0]));
  }
  function setPick(){
    if(mode==='pick'&&cursor!==null&&!sounding){
      selections[active]=cursor;
      if(selections[1-active]===null)active=1-active;
      else if(selections[0]>=selections[1])active=1;
      edit=false;hint=false;pinned=false;cursor=null;
      if(zoom!==-1)view(-1);
      readout();
    }
  }

  drag(wave,e=>{
    pause();cursor=under(e);pinned=true;
    if(!held&&!edit&&!selections.includes(null)&&mode==='pick'){
      const closest=Math.abs(cursor-selections[0])<Math.abs(cursor-selections[1])?0:1;
      if(Math.abs(cursor-selections[closest])<(span[1]-span[0])*.045)active=closest;
    }
    held=true;
    if(mode==='pick'&&selections[active]!==cursor){selections[active]=cursor;stamp()}
    drawWave();
  },()=>{held=false;setPick()});
  wave.onpointermove=e=>{
    if(e.pointerType!=='mouse'||held||sounding)return;
    pinned=false;cursor=under(e);drawWave();
  };
  wave.onpointerleave=()=>{if(!held&&!pinned&&!sounding){cursor=null;drawWave()}};
  wave.onkeydown=e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();setPick();return}
    const keys={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1}, by=keys[e.key];
    if(!by&&!['Home','End'].includes(e.key))return;
    pause();pinned=true;e.preventDefault();
    cursor=by?seek((cursor??(mode==='pick'?selections[active]:null)??span[0])+by*(e.shiftKey?1:1/hz)):span[e.key==='Home'?0:1];
    drawWave();
  };
  listenBtn.onclick=async()=>{
    pause();sounding=true;listenBtn.classList.add('sound-on');
    const [lo,hi]=mode==='pick'?cuts[run]:[0,duration];
    const values=series[axes.findIndex(a=>mask.includes(a))].slice(Math.round(lo*hz),Math.round(hi*hz)+1);
    try {
      if(!await listen(values,hz,50,()=>{pause();cursor=null;drawWave()}))return;
      if(!sounding)return;
      const start=performance.now();
      function move(now){
        if(!sounding)return;
        cursor=Math.min(hi,lo+(now-start)*.05);drawWave();frame=requestAnimationFrame(move);
      }
      if(!reduced.matches&&zoom===-1)frame=requestAnimationFrame(move);
    } catch{pause();listenBtn.textContent='Sound unavailable'}
  };
  change('pick');
  return {pause,resize};
}

const controls=[...root.querySelectorAll('.lab-top nav a[aria-controls]')], panels=all(root,'.experiment'), mount=root.parentElement, instances=new Map();
const reader=document.createElement('dialog');
const russian=root.querySelector('#tabletop')?.lang==='ru';
reader.className='lab-reader';reader.setAttribute('aria-label',russian?'Игра на весь экран':'Expanded experiment');
document.body.append(reader);
const expand=$(root,'.enlarge');
expand.hidden=false;
button(expand,russian?'Развернуть':'Expand','expand',true);
let current;
root.classList.add('play-ready');
function refresh(){instances.get(current)?.resize()}
const redraw=new ResizeObserver(refresh);redraw.observe(root);
// Keep the invitation next to the result, without a modal or an account.
const games = {
  flock:      ['Starlings', 'tabletop'],
  tabletop:   ['Hidden tap', 'ridgecrest'],
  ridgecrest: ['Quake', 'echo'],
  echo:       ['Echo', 'flock']
};
root.addEventListener('game-score',e=>{
  const section=e.target.closest('.experiment');
  if (!section || !games[section.id]) return;
  const tap=section.id==='tabletop';
  if (!controls.length && !tap) return;
  const old=$(section,'.game-ending');
  old?.remove();
  if (!e.detail) return;
  const [name,to]=games[section.id];
  const ending=document.createElement('div');
  ending.className='game-ending';
  const copyLabel=russian?'Скопировать результат':'Copy challenge';
  const next=controls.length?'#'+to:'/#'+to;
  ending.innerHTML='<button type="button"></button>';
  const copy=$(ending,'button');
  copy.textContent=copyLabel;
  const target=new URL(tap?(russian?'/ru/play/tap/':'/play/tap/'):'/#'+section.id,location.origin);
  if(tap){
    target.searchParams.set('beat',section.dataset.score);
    if(section.dataset.mode==='hard')target.searchParams.set('mode','hard');
  }
  const text=e.detail+(tap?(russian?' Ваша очередь!':' Your turn!'):'');
  const message=text+'\n'+(tap?'':'Try '+name+' here ')+target.href;
  const copyMessage=async()=>{
    try {
      await navigator.clipboard.writeText(message);
      copy.textContent=russian?'Скопировано':'Challenge copied';
      setTimeout(()=>copy.textContent=copyLabel,2400);
    } catch {
      const field=$(ending,'textarea')||document.createElement('textarea');
      field.readOnly=true;
      field.setAttribute('aria-label',copyLabel);
      field.value=message;
      ending.append(field);
      field.focus();
      field.select();
    }
  };
  copy.onclick=copyMessage;
  if(tap && navigator.share){
    const share=document.createElement('button');
    share.type='button';
    share.textContent=russian?'Поделиться':'Share score';
    share.onclick=async()=>{
      try{await navigator.share({text,url:target.href})}
      catch(error){if(error.name!=='AbortError')await copyMessage()}
    };
    ending.append(share);
  }
  const play=document.createElement('a');
  play.href=next;
  if (controls.length)play.dataset.swap='';
  play.innerHTML=(russian?'Другие игры':'Play '+games[to][0])+' '+icon('arrow');
  if(russian)play.href='/#flock';
  ending.append(play);
  const anchor=$(section,'.fly-after,.lab-foot');
  section.insertBefore(ending,anchor);
});


function initInline(el) {
  return {
    pause() { $(el,'.b2')?.dispatchEvent(new Event('labpause')) },
    resize() {}
  };
}
function select(id) {
  const panel=panels.find(p=>p.id===id)||panels[0];
  if(current===panel)return;
  if(reader.open)reader.scrollTop=0;
  instances.get(current)?.pause();
  panels.forEach(p=>{p.hidden=p!==panel});
  controls.forEach(a=>a.hash==='#'+panel.id?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
  current=panel;
  if(!instances.has(panel)){
    const init={swarm:initSwarm,tabletop:initTap,ridgecrest:initQuake,flock:initInline,echo:initInline}[panel.id];
    instances.set(panel,init(panel,...(payload[panel.id]||[])));
    if(panel.id==='swarm'&&controls.length){
      const back = document.createElement('a');
      back.href='#flock';
      back.dataset.swap='';
      back.className='return-flock';
      back.textContent='← Back to the puzzle';
      panel.prepend(back);
    }
  }
  refresh();
}
root.addEventListener('click',e=>{
  const tab=e.target.closest('.lab-top nav a[aria-controls],[data-swap]');
  if(!tab||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  e.preventDefault();
  select(tab.hash.slice(1));
  history.replaceState(null,'',tab.hash);
  const swap=tab.hasAttribute('data-swap');
  if(swap){
    current.tabIndex=-1;
    current.focus({preventScroll:true});
  }
  if(!reader.open){
    const rect=root.getBoundingClientRect();
    if(swap||rect.top<0||rect.bottom>innerHeight)
      mount.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
  }
});
let previousY=0;
function leave(){
  if(root.parentElement!==reader)return;
  instances.get(current)?.pause();
  mount.append(root);mount.style.height='';
  button(expand,russian?'Развернуть':'Expand','expand',true);expand.focus({preventScroll:true});window.scrollTo(0,previousY);
  refresh();
}
expand.onclick=()=>{
  if(reader.open){reader.close();return}
  previousY=window.scrollY;
  mount.style.height=mount.getBoundingClientRect().height+'px';
  reader.append(root);reader.showModal();
  reader.scrollTop=0;button(expand,russian?'Закрыть':'Close','close',true);expand.focus({preventScroll:true});refresh();
};
reader.addEventListener('close',leave);
document.addEventListener('visibilitychange',()=>{if(document.hidden)instances.get(current)?.pause()});
window.addEventListener('pagehide',()=>instances.get(current)?.pause());
window.addEventListener('hashchange',()=>{
  const id=location.hash.slice(1);
  if(!panels.some(p=>p.id===id))return;
  select(id);
  if(!reader.open)mount.scrollIntoView({block:'start'});
});
select(location.hash.slice(1));
const initial=location.hash;
let interacted=false;
for(const name of ['wheel','pointerdown','keydown','touchstart']){
  document.addEventListener(name,()=>{interacted=true},{once:true,passive:true});
}
document.fonts.ready.then(()=>{
  refresh();
  if(!interacted&&initial===location.hash&&(initial==='#race'||initial==='#'+current.id)){
    mount.scrollIntoView({block:'start'});
  }
});
})();
