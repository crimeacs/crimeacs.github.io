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
  const stations=Object.entries(records.positions_mm).map(([name,[x,y]])=>({name,x,y}));
  const sequence=[2,4,0,5,7,1,3,6];
  const observations=[
    'Here the largest jolt really did come from the nearest sensor, A. The matcher pulled the estimate back toward the middle of the counter.',
    'B was right beside the tap. Its peak beat A’s by only 0.33 m/s².',
    'I tapped beside C. The biggest jolt was at A, nearly 25 cm away. Picking the loudest sensor would put you on the wrong side of the table.',
    'Halfway from A to B, all three peaks fall in the same time bin. The matcher also uses the vibrations that follow.',
    'This tap was exactly halfway between A and C. Their peak sizes differ by about 30%.',
    'B and C were equally close to my finger. A was farthest away and still had the largest peak.',
    'A and C nearly agree. Their peaks differ by less than 3%. The tap was in the middle of the triangle.',
    'This tap was outside the triangle. A weighted average of the three orange points can never get all the way out to it.'
  ];
  let count=0, guess=null, checked=false, row=rounds[2], mode='quiz', explored=2, matches=false;
  let results=[], reveal=0, timer=0;
  el.innerHTML=`<div class="trial-top"><strong>Where did I tap?</strong><button type="button" class="practice"></button></div>
    <div class="bench">
      <canvas class="desk" tabindex="0" role="application" aria-label="Guess a position on the tabletop with arrow keys. Press Enter to check." aria-describedby="desk-help"></canvas>
      <div class="measure">
        <div class="t-mode"></div><canvas class="traces" role="img" aria-label="Simultaneous acceleration traces and peak values"></canvas>
        <div class="listen"><span>300 ms · m/s²</span><button type="button">${icon('sound')} Hear tap</button></div>
      </div>
    </div>
    <div class="t-result"><div id="desk-help" aria-live="polite"></div><button type="button" class="action primary"></button></div>
    <div class="detail-line"><span class="totals"></span><button type="button" class="matches" hidden>Show matches</button></div>
    <div class="near" hidden></div>
    `+foot('Eight taps on a stone counter',`<p>I fixed three accelerometers to the counter. A and C are 24.8 cm apart. Each trace shows how much the magnitude of the acceleration changed from its mean. All three share a scale per tap. The numbers are absolute peaks in m/s².</p>
    <p>Place your guess on the map. The dashed lines join my sensors. The rings mark the true spot after the reveal. They illustrate the tap and do not represent a measured wave speed. To hear a tap, I turn the strongest trace on screen into sound at twice its original speed.</p>
    <p>Your opponent is a simple waveform matcher. I left out <em>every</em> tap from the target location. It slides all three channels together by up to 20 ms, comparing their shapes with 23 or 24 other recordings. The three best matches at different positions give a weighted guess. This baseline is separate from the neural network in the article.</p>
    <p>The eight rounds use eight distinct positions in one test setup. In the blind rounds I show the largest excursion in each of 180 time bins. <a href="/assets/lab/rounds.json">Round data</a> · <a href="/assets/lab/locator.mjs">Matcher code</a> · <a href="https://t.me/nn_for_science/2714">Original demo</a></p>`,'/writing/localizing-a-tap/#pretraining','Training on simulated taps');
  const desk=$(el,'.desk'), waves=$(el,'.traces'), title=$(el,'.trial-top strong'), toggle=$(el,'.practice');
  const info=$(el,'#desk-help'), check=$(el,'.t-result button'), status=$(el,'.totals'), more=$(el,'.matches'), hint=$(el,'.near'), modeBox=$(el,'.t-mode');
  function geometry(w,h){
    const factor=Math.min((w-30)/415,(h-35)/386);
    return {factor,at:p=>[w/2+p.x*factor, h/2-(p.y+12)*factor]};
  }
  function drawDesk(now=performance.now()){
    const s=surface(desk);if(!s)return;
    const {c,w,h}=s, {factor,at}=geometry(w,h);
    const pts=stations.map(at);
    c.save();
    const grad=c.createLinearGradient(0,0,w,h);
    grad.addColorStop(0,'#f7f9fd');grad.addColorStop(1,'#edf3fa');
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    for(let i=w/2%16;i<w;i+=16)for(let j=h/2%16;j<h;j+=16)dot(c,i,j,.73,'#b4c6df');
    c.beginPath();c.moveTo(...pts[0]);c.lineTo(...pts[1]);c.lineTo(...pts[2]);c.closePath();
    c.fillStyle='#184ec608';c.fill();c.lineWidth=1;c.setLineDash([3,4]);c.strokeStyle='#83a5d8';c.stroke();c.setLineDash([]);
    const show=checked||mode==='explore';
    const truth=at(row.truth);
    if(show){
      const seconds=(now-reveal)/1000;
      for(let i=0;i<4;i++){
        const r=seconds*1.1-i*.13;
        if(r>=0&&r<1){
          c.globalAlpha=(1-r)*.67;
          dot(c,...truth,r*w*.92,'transparent',green,1.2); c.globalAlpha=1;
        }
      }
      if(seconds<1.28){cancelAnimationFrame(timer);timer=requestAnimationFrame(drawDesk)}
    }
    if(checked){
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
      dot(c,x,y,6.4,'white',ink,1.5);
      dot(c,x,y,2.65,ink);
      c.font='600 14px Hanken,sans-serif'; c.textAlign='center';c.fillStyle=ink;
      c.fillText(stations[i].name,x,y+(high?-13:24));
    });
    if(show){
      dot(c,...truth,11,'transparent',green,2.2);
      dot(c,...truth,4,green,'white',1);
    }
    if(checked){
      const [x,y]=at(row.prediction);
      c.beginPath(); c.moveTo(x,y-7);c.lineTo(x+7,y);c.lineTo(x,y+7);c.lineTo(x-7,y);
      c.closePath(); c.fillStyle=ochre;c.fill();c.lineWidth=1;c.strokeStyle='white';c.stroke();
    }
    if(guess){
      const [x,y]=at(guess); dot(c,x,y,5,blue,'white');
      if(!show){
        line(c,0,y,w,y,'#184ec677',1,[3,5]);line(c,x,0,x,h,'#184ec677',1,[3,5]);
        dot(c,x,y,10,'transparent',blue,1);
      }
    }
    const len=factor*100;
    line(c,14,h-14,14+len,h-14,subtle,1.15);
    for(const x of [14,14+len])line(c,x,h-17,x,h-11,subtle,1.15);
    c.fillStyle=subtle;c.font='11px PlexMono,monospace';c.textAlign='left';c.fillText('10 cm',19+len,h-10);
    c.restore();
  }
  function drawWaves() {
    const s=surface(waves);if(!s)return;
    const {c,w,h}=s, step=h/3, top=Math.max(...Object.values(row.peaks)), colors=[blue,ochre,green];
    stations.forEach(({name},i)=>{
      const sig=row.traces[name], mid=(i+.5)*step;
      const left=22,right=w-48;
      line(c,left,mid,right,mid,'#c4d1e0',1);
      c.beginPath();
      sig.forEach((v,j)=>c.lineTo(left+j/(sig.length-1)*(right-left),mid-.445*step*v/top));
      c.strokeStyle=colors[i];c.lineWidth=1.35;c.stroke();
      c.font='12px PlexMono,monospace';c.fillStyle=colors[i];c.textAlign='left';c.fillText(name,1,mid+4);
      c.textAlign='right';c.fillText(row.peaks[name].toFixed(2),w,mid+4);
    });
    waves.setAttribute('aria-label','Peak acceleration in metres per second squared. '+Object.entries(row.peaks).map(([k,v])=>k+' '+v.toFixed(2)).join(', '));
  }
  function resize(){drawDesk();drawWaves()}
  function radar(){reveal=reduced.matches?-5000:performance.now();drawDesk()}
  const avg=k=>results.reduce((sum,r)=>sum+r[k],0)/results.length;
  const cm=n=>(n/10).toFixed(1)+' cm';
  function round(){
    const quiz=mode==='quiz';
    desk.setAttribute('aria-label',quiz?'Guess a position on the tabletop with arrow keys. Press Enter to check.':'Tabletop with the known tap marked beside '+stations[explored].name);
    checked=false;guess=null;more.hidden=hint.hidden=true;matches=false;more.textContent='Show matches';
    title.textContent=quiz?'Where did I tap?':'Three taps, one table';
    toggle.textContent=quiz?'Explore known taps':'Try a blind tap';
    check.hidden=!quiz;
    check.disabled=true;check.textContent='Check guess';
    desk.tabIndex=quiz?0:-1;desk.style.cursor=quiz?'crosshair':'default';
    desk.setAttribute('role',quiz?'application':'img');
    if(quiz){
      row=rounds[sequence[count]];
      modeBox.textContent='Tap '+(count+1)+' of 8';
      info.textContent='Read the three traces. Place your guess on the table.';
      status.textContent=count?'Mean miss so far · You '+cm(avg(0))+' · Matcher '+cm(avg(1)):'Can you beat a waveform matcher?';
    } else {
      modeBox.innerHTML='Tap near '+stations.map(({name},i)=>`<button type="button" aria-pressed="${i===explored}">${name}</button>`).join('');
      all(modeBox,'button').forEach((b,i)=>b.onclick=()=>{explored=i;round();all(modeBox,'button')[i].focus({preventScroll:true})});
      row={...rounds[explored],traces:records.signals[stations[explored].name]};
      info.textContent=['A recorded the largest jolt when I tapped next to A.','B peaked at 4.65 m/s². Even with my finger right beside it, A was close.','I tapped beside C. Sensor A, nearly 25 cm away, recorded almost twice the jolt.'][explored];
      status.textContent='';
      radar();
    }
    resize();
  }
  function place(x,y){
    if(checked||mode!=='quiz')return;
    guess={x:clamp(Math.round(x),-203,203),y:clamp(Math.round(y),-202,178)};
    check.disabled=false; info.textContent='Your guess · '+Math.abs(guess.x)+' mm '+(guess.x<0?'west':'east')+', '+Math.abs(guess.y)+' mm '+(guess.y<0?'south':'north')+' of centre.';
    drawDesk();
  }
  drag(desk,e=>{
    const r=desk.getBoundingClientRect(),g=geometry(r.width,r.height);
    place((e.clientX-r.left-r.width/2)/g.factor,(r.height/2-e.clientY+r.top)/g.factor-12);
  });
  desk.onkeydown=e=>{
    if(mode!=='quiz')return;
    if(e.key==='Enter'){e.preventDefault(); if(!guess)place(0,0);else check.click();return}
    const moves={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
    const move=moves[e.key],step=e.shiftKey?1:10;
    if(move){e.preventDefault();place((guess?.x||0)+move[0]*step,(guess?.y||0)+move[1]*step)}
  };
  check.onclick=()=>{
    if(checked){
      if(++count===8){count=0;results=[]}
      round();desk.focus({preventScroll:true});return;
    }
    if(!guess)return;
    checked=true;
    const error=p=>Math.hypot(row.truth.x-p.x,row.truth.y-p.y);
    const user=error(guess), base=error(row.prediction);
    results.push([user,base]);radar();
    check.textContent=count===7?'Play again':'Next tap';
    info.innerHTML=`<span class="mine">● You · ${cm(user)}</span> <span class="est">◆ Matcher · ${cm(base)}</span> <span class="truth">Actual tap</span>`;
    status.textContent=(count===7?'Final mean miss':'Mean miss')+' · You '+cm(avg(0))+' · Matcher '+cm(avg(1));
    more.hidden=false;
    hint.textContent=observations[sequence[count]]+' The three closest matches contributed '+row.neighbors.map(m=>(100*m.weight).toFixed(1)+'%').join(', ')+'. Orange circles mark their locations. Larger circles had more influence.';
  };
  more.onclick=()=>{matches=!matches;hint.hidden=!matches;more.textContent=matches?'Hide matches':'Show matches';drawDesk()};
  toggle.onclick=()=>{
    if(checked){count++;if(count>=8){count=0;results=[]}}
    mode=mode==='quiz'?'explore':'quiz';round();
  };
  const audioBtn=$(el,'.listen button');
  audioBtn.onclick=async()=>{
    const strongest=Object.keys(row.peaks).sort((a,b)=>row.peaks[b]-row.peaks[a])[0];
    const sig=row.traces[strongest];
    try {if(await listen(sig, sig.length/.3, 2,()=>audioBtn.classList.remove('sound-on')))audioBtn.classList.add('sound-on')}
    catch{audioBtn.textContent='Sound unavailable'}
  };
  round();
  return {resize,pause(){cancelAnimationFrame(timer);silence();audioBtn.classList.remove('sound-on')}};
}


function initQuake(el,record,model) {
  const phases=['P','S'], refs=record.arrivals.map(r=>r.seconds), axes=['Z','N','E'], colors=[blue,green,ochre];
  const series=axes.map(k=>record.channels['BH'+k]), hz=record.sampleRateHz, duration=(series[0].length-1)/hz;
  const fmtTime=t=>t.toFixed(2)+' s';
  let mask='ENZ', mode='compare', zoom=-1, active=0, cursor=null, selections=[null,null], pinned=false, span=[0,duration], frame=0, sounding=false;
  const res=()=>model.results[mask];
  const xAt=(t,w)=>(t-span[0])/(span[1]-span[0])*w;
  const onScreen=t=>t!==null&&t>=span[0]&&t<=span[1];
  const delta=(n,ref)=>Math.abs(n-ref)<.005?'within 0.01 s':fmtTime(Math.abs(n-ref))+(n<ref?' early':' late');
  el.innerHTML=`<div class="quake-head"><strong>Ridgecrest, California</strong><button type="button" class="attempt">Pick the arrivals</button></div>
    <div class="q-tools">
      <div class="sources" role="group" aria-label="Components available to PhaseHunter">${['Vertical','North','East'].map((name,i)=>`<button type="button" data-axis="${axes[i]}" aria-pressed="true">${name}</button>`).join('')}</div>
      <button type="button" class="sonify">${icon('sound')} Hear 50×</button>
    </div>
    <canvas tabindex="0" class="motion" role="slider" aria-label="Time in the seismic recording. Use arrow keys, then Enter to mark an arrival." aria-valuemin="0" aria-valuemax="30" aria-valuenow="0" aria-describedby="q-guide"></canvas>
    <div class="q-actions"><span class="q-position">M6.4 · July 4, 2019</span><div class="q-views"></div></div>
    <div class="q-picks" hidden><div></div><button type="button" class="action primary" disabled>Check picks</button></div>
    <div id="q-guide" aria-live="polite"></div>
    <div class="q-pair">${phases.map(p=>`<div><div class="q-strip"><strong>${p} wave</strong><span></span></div><canvas role="img" class="spread"></canvas><div class="pick-values"></div></div>`).join('')}</div>
    `+foot('A 30-second window at station CI.WBS',`<p>The P wave squeezes the rock along its path. Look for the first small wiggle. The S wave shakes the rock sideways and arrives later. Try marking both on the recording. Drag to refine a pick, or move with the arrow keys and press Enter. Shift moves a second at a time.</p>
    <p>I used the same three traces as in my <a href="${record.provenance.notebook}">PhaseHunter notebook</a>. The display shows original 40 Hz samples. Zooming scales all three by the largest visible amplitude. The analyst marked the arrivals on the same station’s high-rate HHZ and HHN channels. Those picks are a reference, with uncertainty of their own.</p>
    <p>Turn components off to see what the model does with missing data. I ran the <a href="https://huggingface.co/crimeacs/PhaseHunter/tree/main/ckpts">published STEAD checkpoint</a> here seven times, once for each combination. I resampled to 100 Hz, centered each channel, normalized by the overall peak, and zeroed the omitted channels. The page switches between saved results.</p>
    <p>Each blue dot is one of 128 estimates. The blue line marks the peak of their smoothed distribution, the dashed line the analyst. Both plots cover one second. These estimates share model weights. Their spread is not a calibrated probability. Close agreement among the estimates can still leave a large timing error. Sound plays the first active component at 50 times its recorded speed.</p>
    <p><a href="${record.provenance.event}">Event</a> · <a href="/assets/ridgecrest-ci-wbs.json">Traces and picks</a> · <a href="/assets/lab/phasehunter-estimates.json">Model estimates</a> · <a href="/assets/lab/reproduce.py" download>Reproduce in Python</a> · <a href="https://github.com/crimeacs/PhaseHunter">GitHub</a></p>
    <p><a href="https://doi.org/10.7914/SN/CI">Southern California Seismic Network (Caltech/USGS)</a> via the <a href="https://doi.org/10.7909/C3WD3xH1">Southern California Earthquake Data Center</a>.</p>`,location.pathname==='/'?'/writing/phasehunter/':record.provenance.notebook,location.pathname==='/'?'PhaseHunter':'Original notebook');
  const wave=$(el,'.motion'), guide=$(el,'#q-guide'), pair=$(el,'.q-pair'), plots=all(pair,'.spread'), head=$(el,'.attempt');
  const loc=$(el,'.q-position'), views=$(el,'.q-views'), options=all(el,'[data-axis]'), listenBtn=$(el,'.sonify');
  const picks=$(el,'.q-picks'), pointBox=$(picks,'div'), check=$(picks,'.action');
  function drawWave(){
    const s=surface(wave);if(!s)return;
    const {c,w,h}=s, top=25, bottom=h-23, dy=(bottom-top)/3, [lo,hi]=span;
    const start=Math.round(lo*hz), stop=Math.round(hi*hz);
    const max=Math.max(1,...series.map(v=>Math.max(...v.slice(start,stop+1).map(Math.abs))));
    c.font='11px PlexMono,monospace';
    const step=(hi-lo)/(w<500?5:10);
    for(let j=0;j<=(w<500?5:10);j++){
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
        c.fillStyle=ink;c.font='600 14px Hanken,sans-serif';c.textAlign='center';c.fillText(phases[i],x,14);
      }
      if(onScreen(pick)){
        const x=xAt(pick,w);
        line(c,x,top-3,x,bottom,ochre,1.65);
        dot(c,x,top,3.3,ochre,'white',.95);
        c.fillStyle=ochre;c.textAlign='center';c.font='600 14px Hanken,sans-serif';
        if(mode==='pick')c.fillText(phases[i],clamp(x,7,w-7),14);
      }
    }
    if(onScreen(cursor)&&(!sounding||!reduced.matches)){
      const x=xAt(cursor,w);
      line(c,x,top,x,bottom,subtle,1);
      series.forEach((sig,i)=>{
        if(mask.includes(axes[i]))dot(c,x,top+dy*(i+.5)-sig[Math.round(cursor*hz)]*dy*.47/max,3.15,colors[i],'white',1);
      });
    }
    loc.textContent=onScreen(cursor)?cursor.toFixed(3)+' s · CI.WBS':'M6.4 · July 4, 2019';
    wave.setAttribute('aria-valuenow',String(cursor??lo));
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
  function readout(){
    const p=res().P.peak,s=res().S.peak;
    if(mode==='pick'){
      guide.textContent=selections[active]===null&&active===1?'Mark the start of the later, stronger shaking. That’s the S wave.':selections[0]===null?'Mark the first faint motion on the trace. That’s the P wave.':selections[1]===null?'Select S and mark the start of the later, stronger shaking.':selections[0]>=selections[1]?'The P wave should come first. Select a pick to move it.':'Drag to refine either time, then compare with the analyst.';
      check.disabled=selections.includes(null)||selections[0]>=selections[1];
      all(pointBox,'button').forEach((b,i)=>{
        b.textContent=phases[i]+' · '+(selections[i]===null?'—':fmtTime(selections[i]));
        b.setAttribute('aria-pressed',String(i===active));
      });
    } else {
      const a=mask==='ENZ'?'The model agrees with the analyst on P. All 128 estimates for S land more than half a second late. Try switching off a channel.':'With '+options.filter(b=>mask.includes(b.dataset.axis)).map(b=>b.textContent.toLowerCase()).join(' and ')+' motion, the model puts P '+delta(p,refs[0])+' and S '+delta(s,refs[1])+'.';
      guide.textContent=mode==='result'?'Your picks are '+fmtTime(selections[1]-selections[0])+' apart. The analyst measured '+fmtTime(refs[1]-refs[0])+'. PhaseHunter got '+fmtTime(s-p)+'.':a;
      plots.forEach((canvas,i)=>{
        const box=canvas.parentElement, peak=res()[phases[i]].peak;
        $(box,'.q-strip span').textContent=delta(peak,refs[i]);
        $(box,'.pick-values').innerHTML=`<span>Analyst ${fmtTime(refs[i])}</span> <span>Model ${fmtTime(peak)}</span>`+(mode==='result'?`<span>You ${fmtTime(selections[i])} · ${delta(selections[i],refs[i])}</span>`:'');
        canvas.setAttribute('aria-label',phases[i]+' wave. '+$(box,'.pick-values').textContent);
      });
    }
    resize();
  }

  function pause(){if(sounding)cursor=null;sounding=false;silence();cancelAnimationFrame(frame);listenBtn.classList.remove('sound-on')}
  function view(which) {
    zoom=which;
    const center=mode==='pick'?(selections[active]??cursor??duration/2):refs[which];
    const left=Math.round(clamp(center-1.5,0,duration-3)*10)/10;
    span=which===-1?[0,duration]:[left,left+3];
    if(!onScreen(cursor))cursor=null;
    all(views,'button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===which+1)));
    drawWave();
  }
  function change(next){
    pause();mode=next;active=0;pinned=false;cursor=null;
    if(mode!=='result')selections=[null,null];
    pair.hidden=mode==='pick';picks.hidden=!pair.hidden;
    head.textContent=mode==='pick'?'Reveal model':mode==='result'?'Try again':'Pick the arrivals';
    views.innerHTML=(mode==='pick'?['30 s','Zoom 10×']:['30 s','Zoom P','Zoom S']).map(name=>`<button type="button">${name}</button>`).join('');
    all(views,'button').forEach((b,i)=>b.onclick=()=>{pause();view(i-1)});
    view(-1);readout();
  }
  head.onclick=()=>change(mode==='pick'?'compare':'pick');
  pointBox.innerHTML='<button type="button"></button><button type="button"></button>';
  all(pointBox,'button').forEach((b,i)=>b.onclick=()=>{
    active=i;cursor=selections[i];if(!onScreen(cursor))view(-1);readout();
  });
  check.onclick=()=>{change('result');head.focus({preventScroll:true})};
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
    if(mode==='pick'&&cursor!==null){
      selections[active]=cursor;
      if(selections[1-active]===null){active=1-active;cursor=null;if(zoom!==-1)view(-1)}
      readout();
    }
  }
  let held=false;
  drag(wave,e=>{
    pause();cursor=under(e);pinned=true;
    if(!held&&!selections.includes(null)&&mode==='pick'){
      const closest=Math.abs(cursor-selections[0])<Math.abs(cursor-selections[1])?0:1;
      if(Math.abs(cursor-selections[closest])<(span[1]-span[0])*.045)active=closest;
    }
    held=true;
    if(mode==='pick'){selections[active]=cursor;readout()}else drawWave();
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
    cursor=by?seek((cursor??span[0])+by*(e.shiftKey?1:1/hz)):span[e.key==='Home'?0:1];
    drawWave();
  };
  listenBtn.onclick=async()=>{
    pause();sounding=true;listenBtn.classList.add('sound-on');
    const values=series[axes.findIndex(a=>mask.includes(a))];
    try {
      await listen(values,hz,50,()=>{pause();cursor=null;drawWave()});
      if(!sounding)return;
      const start=performance.now();
      function move(now){
        if(!sounding)return;
        cursor=Math.min(duration,(now-start)*.05);drawWave();frame=requestAnimationFrame(move);
      }
      if(!reduced.matches&&zoom===-1)frame=requestAnimationFrame(move);
    } catch{pause();listenBtn.textContent='Sound unavailable'}
  };
  change('compare');
  return {pause,resize};
}

const controls=[...root.querySelectorAll('.lab-top nav a')], panels=all(root,'.experiment'), mount=root.parentElement, instances=new Map();
const reader=document.createElement('dialog');
reader.className='lab-reader';reader.setAttribute('aria-label','Expanded experiment');
document.body.append(reader);
const expand=$(root,'.enlarge');
expand.hidden=false;
button(expand,'Expand','expand',true);
let current;
function refresh(){instances.get(current)?.resize()}
const redraw=new ResizeObserver(refresh);redraw.observe(root);
function select(id) {
  const panel=panels.find(p=>p.id===id)||panels[0];
  if(current===panel)return;
  if(reader.open)reader.scrollTop=0;
  instances.get(current)?.pause();
  panels.forEach(p=>{p.hidden=p!==panel});
  controls.forEach(a=>a.hash==='#'+panel.id?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
  current=panel;
  if(!instances.has(panel)){
    const init={swarm:initSwarm,tabletop:initTap,ridgecrest:initQuake}[panel.id];
    instances.set(panel,init(panel,...payload[panel.id]));
  }
  refresh();
}
for (const tab of controls)tab.onclick=e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  e.preventDefault();
  select(tab.hash.slice(1));history.replaceState(null,'',tab.hash);
};
let previousY=0;
function leave(){
  if(root.parentElement!==reader)return;
  mount.append(root);mount.style.height='';
  button(expand,'Expand','expand',true);expand.focus({preventScroll:true});window.scrollTo(0,previousY);
  refresh();
}
expand.onclick=()=>{
  if(reader.open){reader.close();return}
  previousY=window.scrollY;
  mount.style.height=mount.getBoundingClientRect().height+'px';
  reader.append(root);reader.showModal();
  reader.scrollTop=0;button(expand,'Close','close',true);expand.focus({preventScroll:true});refresh();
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
