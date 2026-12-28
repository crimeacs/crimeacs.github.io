// Figures for "We rewound the solar system 3,000 years". The first is a sketch matched to the run's results, the second a toy.
(() => {
  const f = document.getElementById('fig-rewind'); if (!f) return;
  const cv = f.querySelector('canvas'), c = cv.getContext('2d'), s = f.querySelector('input'), o = f.querySelector('output'), bp = f.querySelector('[data-play]'), bt = f.querySelector('[data-turn]');
  const rnd = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }, gau = i => Math.sqrt(-2 * Math.log(rnd(i) + 1e-9)) * Math.cos(6.2832 * rnd(i + .5));
  // meeting dates: the run's own summary (2.5%, 5%, 50%, 95%, 97.5% of meetings), ends extended a little
  const Q = [[0, 2330], [.025, 2403], [.05, 2450], [.5, 2983], [.95, 4054], [.975, 4301], [1, 4560]], inv = u => { for (let k = 1; k < Q.length; k++) if (u <= Q[k][0]) return Q[k - 1][1] + (Q[k][1] - Q[k - 1][1]) * (u - Q[k - 1][0]) / (Q[k][0] - Q[k - 1][0]); return 4560 };
  const N = 300, NM = 130, P = [...Array(N)].map((_, i) => ({ d: .11 * gau(i + 3), r: .5 + .5 * rnd(i + 40) })), order = [...Array(N).keys()].sort((a, b) => rnd(a + 900) - rnd(b + 900));
  order.forEach((i, k) => { if (k < NM) P[i].m = inv((k + .5) / NM); else { P[i].n = 2300 + 2300 * rnd(i + 70); P[i].off = (rnd(i + 80) < .5 ? -1 : 1) * (9 + 16 * rnd(i + 90)) } });
  let turn = false, run = 0;
  const W = 800, CX = 450, CY = 215, A = 300, EC = .2, pos = (M, w = 0, dr = 0) => { const k = 1 + dr / A, x = A * k * (Math.cos(M) - EC), y = A * k * .98 * Math.sin(M); return [CX + x * Math.cos(w) - y * Math.sin(w), CY + .46 * (x * Math.sin(w) + y * Math.cos(w))] };
  const dot = (p, r, col, a = 1) => { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.arc(p[0], p[1], r, 0, 6.2832); c.fill(); c.globalAlpha = 1 };
  function draw() {
    const y = +s.value, k = y / 4600, w = turn ? .9 : 0; c.clearRect(0, 0, W, 860);
    for (let i = 0; i < 90; i++) dot([rnd(i) * W, rnd(i + 200) * 420], 1 + 1.6 * rnd(i + 50), '#dfe6ff', .25 + .4 * rnd(i + 9));
    const ring = (ww, col) => { c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); for (let q = 0; q <= 90; q++) { const p = pos(q / 90 * 6.2832, ww); q ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]) } c.stroke() };
    ring(0, 'rgba(255,154,61,.55)'); if (turn) ring(w, 'rgba(98,230,255,.7)');
    const g = c.createRadialGradient(CX, CY, 0, CX, CY, 60); g.addColorStop(0, 'rgba(255,225,150,1)'); g.addColorStop(.3, 'rgba(255,200,110,.5)'); g.addColorStop(1, 'rgba(255,200,110,0)'); c.fillStyle = g; c.fillRect(CX - 60, CY - 60, 120, 120); dot([CX, CY], 15, '#ffe9a8');
    const M0 = 2.3 - k * 31; let met = 0; const bins = {};
    for (const q of P) {
      const M = M0 + q.d * (1 - .6 * k);
      if (!turn && q.m && y >= q.m) { met++; const b = Math.floor((4700 - q.m) / 100); bins[b] = (bins[b] || 0) + 1; const fall = Math.min(1, (y - q.m) / 90); if (fall < 1) dot(pos(M), 7 * (1 - fall) + 2, '#ffd27a', 1 - fall * .6); continue }
      const tm = q.m || q.n, gap = .55 * (1 - y / tm) * (turn || !q.m ? 1 : 1), far = q.m && !turn ? 0 : q.off || 12;
      dot(pos(M), 4.5, '#ff9a3d', .9); dot(pos(M + (turn ? .55 * (1 - y / 4600) + .1 : gap), w, turn ? 0 : far * Math.min(1, y / tm + .2)), 3.6, '#62e6ff', .9);
    }
    // chart of meeting dates
    const ax = 60, aw = 680, ay = 800, X = yr => ax + aw * (4700 - yr) / 2700, bw = aw / 27; c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(ax, ay, aw, 2);
    c.font = '600 22px system-ui,sans-serif'; c.textAlign = 'center'; c.fillStyle = '#dfe6ff'; for (const [yr, l] of [[4026, '2000 BC'], [3026, '1000 BC'], [2026, '1 BC']]) { c.fillRect(X(yr) - 1, ay, 2, 12); c.fillText(l, X(yr), ay + 38) }
    c.fillStyle = '#ffd27a'; for (const b in bins) for (let h = 0; h < bins[b]; h++) { c.beginPath(); c.arc(ax + (+b + .5) * bw, ay - 12 - h * 19, 8, 0, 6.2832); c.fill() }
    c.strokeStyle = '#fff'; c.globalAlpha = .7; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(X(Math.max(2000, y)), ay - 330); c.lineTo(X(Math.max(2000, y)), ay); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    c.font = '700 26px system-ui,sans-serif'; c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(turn ? 'Turned orbit' : 'Real orbits', 24, 44);
    const yr = y - 2026, when = y == 0 ? 'today' : yr > 0 ? yr.toLocaleString('en-US') + ' BC' : 'AD ' + (2026 - y);
    o.textContent = y.toLocaleString('en-US') + ' years back (' + when + '): ' + met + ' of 300 pairs have met' + (y >= 4560 ? (turn ? '. None. In the run: 0 in a million.' : ', 43%. In the run: 43%.') : '');
  }
  const stop = () => { cancelAnimationFrame(run); run = 0; bp.textContent = '▶ Rewind' };
  bp.addEventListener('click', () => { if (run) return stop(); if (+s.value >= 4600) s.value = 0; bp.textContent = '❚❚ Pause'; let last = performance.now(); const step = now => { s.value = Math.min(4600, +s.value + (now - last) * .42); last = now; draw(); if (+s.value >= 4600) return stop(); run = requestAnimationFrame(step) }; run = requestAnimationFrame(step) });
  bt.addEventListener('click', () => { turn = !turn; bt.setAttribute('aria-pressed', turn); bt.textContent = turn ? 'Back to the real orbit' : 'Turn one orbit aside'; s.value = 0; draw() });
  s.addEventListener('input', () => { if (run) stop(); draw() }); draw();
})();
(() => {
  const f = document.getElementById('fig-spin'); if (!f) return;
  const cv = f.querySelector('canvas'), o = f.querySelector('output'), b = f.querySelector('[data-shine]'), again = f.querySelector('[data-again]'), gl = cv.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!gl) { f.hidden = true; return }
  const FS = `precision highp float;uniform vec2 uC,uF;uniform float uR,uRot,uPRot,uMode,uLit,uMark,uH;
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mix(mix(mix(h3(i).x,h3(i+vec3(1,0,0)).x,f.x),mix(h3(i+vec3(0,1,0)).x,h3(i+vec3(1,1,0)).x,f.x),f.y),mix(mix(h3(i+vec3(0,0,1)).x,h3(i+vec3(1,0,1)).x,f.x),mix(h3(i+vec3(0,1,1)).x,h3(i+vec3(1,1,1)).x,f.x),f.y),f.z);return a;}
vec2 cell(vec3 p){vec3 i=floor(p),f=fract(p);float d=9.,id=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),o=h3(i+g),r=g+.15+.7*o-f;float q=dot(r,r);if(q<d){d=q;id=o.x;}}return vec2(sqrt(d),id);}
mat2 rt(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float body(vec3 p,float rad,float seed,out float tone){vec3 q=p/rad+seed;float d=length(p*vec3(1.,1.,1.18))-rad*(.86+.2*vn(q*1.25)+.1*vn(q*2.7+3.));
 vec2 c1=cell(q*3.6),c2=cell(q*9.+5.);d-=rad*(.17*(.55-c1.x)+.07*(.55-c2.x)+.02*(vn(q*30.)-.5));d+=rad*.05*smoothstep(.22,.0,abs(c1.x-.62))*0.;tone=.6*c1.y+.25*c2.y+.3*vn(q*9.)-.15;return d;}
vec2 off;float tA,tB;
float map(vec3 p,out float which){float a=9.,b=9.;if(uMode<1.5){vec3 q=p-vec3(off,0.);q.xy=rt(-uPRot)*q.xy;b=body(q,.33,7.3,tB);}if(uMode<.5||uMode>1.5){vec3 q=p;q.xy=rt(-uRot)*q.xy;a=body(q,1.,0.,tA);}
 float k=.07,h=clamp(.5+.5*(b-a)/k,0.,1.);which=1.-h;return mix(b,a,h)-k*h*(1.-h);}
float mp(vec3 p){float w;return map(p,w);}
void main(){vec2 px=vec2(gl_FragCoord.x,uH-gl_FragCoord.y);vec2 P=(px-uC)/uR;off=(uF-uC)/uR;
 if(length(P)>1.75&&length(P-off)>.62)discard;
 vec3 ro=vec3(P,1.9),rd=vec3(0,0,-1);float t=0.,md=9.,mt=0.,d=1.;bool hit=false;
 for(int i=0;i<64;i++){d=mp(ro+rd*t);if(d<md){md=d;mt=t;}if(d<.002){hit=true;break;}t+=d*.7;if(t>3.8)break;}
 float al=1.;if(!hit){al=clamp(1.-md*uR/1.4,0.,1.);if(al<=0.)discard;t=mt;}
 vec3 p=ro+rd*t;float w;vec2 e=vec2(.006,0);float d0=map(p,w);float ta=tA,tb=tB;
 vec3 n=normalize(vec3(mp(p+e.xyy)-d0,mp(p+e.yxy)-d0,mp(p+e.yyx)-d0));
 vec3 L=normalize(vec3(cos(uLit),sin(uLit),.2));float df=max(dot(n,L),0.);
 float sh=1.,st=.03;for(int i=0;i<12;i++){float h=mp(p+n*.012+L*st);sh=min(sh,14.*h/st);st+=clamp(h,.02,.12);if(sh<.02||st>1.8)break;}sh=clamp(sh,0.,1.);
 float ao=clamp(.35+6.*mp(p+n*.09),0.,1.);float tone=mix(ta,tb,w);
 vec3 alb=mix(vec3(.20,.155,.125),vec3(.56,.45,.35),clamp(tone,0.,1.));alb=mix(alb,alb.bgr*vec3(.82,1.02,1.22)+vec3(0.,.04,.10),uMark*w*.8);
 float wrap=max(dot(n,L)*.5+.5,0.);vec3 col=alb*(vec3(3.4,2.95,2.3)*df*sh+vec3(.5,.36,.24)*wrap*wrap*sh*.5+vec3(.10,.15,.34)*(.35+.65*n.z)*ao);
 col+=vec3(.35,.5,1.)*pow(1.-max(n.z,0.),3.)*.12*ao;col=col/(1.+.35*col);col=pow(col,vec3(.4545));gl_FragColor=vec4(col*al,al);}`;
  const mk = (ty, src) => { const sh = gl.createShader(ty); gl.shaderSource(sh, src); gl.compileShader(sh); return sh }, p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { f.hidden = true; return } gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(p, n), S = 560, R = 150, X = 250, Y = 290;
  let per = 12, rot = .4, hold = false, free = -1, a0 = 0, last = 0, raf = 0;
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (hold && free < 0) { per = Math.max(2.2, per - dt * per * .42); if (per <= 2.2) { free = 0; a0 = rot } }
    const w = 5.4 / per; rot += w * dt; let fx, fy, pr = rot;
    if (free >= 0) { free += dt; const e = free + .5 * (1 - Math.exp(-free * 2)), cx = X + .82 * R * Math.cos(a0), cy = Y + .82 * R * Math.sin(a0); fx = cx + 30 * e * (Math.cos(a0) - .75 * Math.sin(a0)); fy = cy + 30 * e * (Math.sin(a0) + .75 * Math.cos(a0)); pr = a0 + .6 * (1 - Math.exp(-free * 1.5)) + .12 * free }
    else { fx = X + .82 * R * Math.cos(rot); fy = Y + .82 * R * Math.sin(rot) }
    gl.viewport(0, 0, S, S); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U('uC'), X, Y); gl.uniform2f(U('uF'), fx, fy); gl.uniform1f(U('uR'), R); gl.uniform1f(U('uRot'), rot); gl.uniform1f(U('uPRot'), pr); gl.uniform1f(U('uMode'), 0); gl.uniform1f(U('uLit'), 3.6); gl.uniform1f(U('uMark'), 1); gl.uniform1f(U('uH'), S); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    o.textContent = free >= 0 ? 'One turn every 2.2 hours: a piece drifts free.' : 'One turn every ' + (per > 3 ? Math.round(per) : per.toFixed(1)) + ' hours' + (hold ? '' : per < 12 ? '. Keep going.' : '');
    b.classList.toggle('hot', hold && free < 0); raf = requestAnimationFrame(frame);
  }
  const on = e => { e.preventDefault(); hold = true }, off = () => { hold = false };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off); b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('keydown', e => { if (e.key == ' ' || e.key == 'Enter') on(e) }); b.addEventListener('keyup', off);
  again.addEventListener('click', () => { per = 12; free = -1 });
  new IntersectionObserver(es => { for (const e of es) { cancelAnimationFrame(raf); if (e.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(frame) } } }).observe(cv);
})();
