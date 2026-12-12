(() => {
  'use strict';
  const root = document.querySelector('#play.b2');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = '1';
  const find = selector => root.querySelector(selector);
  const pads = [...root.querySelectorAll('[data-midi]')];
  const go = find('.b2-go'), rec = find('.b2-rec'), roll = find('.b2-roll');
  const reset = find('.b2-reset'), clear = find('.b2-clear');
  const tempo = find('.b2-tempo input'), hint = find('.b2-hint'), readout = find('.b2-read');
  const trace = find('.b2-meter path'), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) { readout.textContent = 'Audio unavailable'; return; }

  // Fundamental + resonant modes. Frequency ratio, relative level and ring time in seconds.
  const voices = [
    ['Deep body', [[1,1,.46],[2,.34,.19],[3,.2,.1]], 1.15],
    ['Wood', [[1,1,.27],[2.74,.38,.15],[4.17,.18,.08],[6,.13,.055]], .16],
    ['Membrane', [[1,1,.45],[1.59,.43,.19],[2.14,.3,.14],[2.65,.15,.11]], .34],
    ['Metal', [[1,1,.63],[2.03,.32,.49],[3.86,.19,.32],[5.78,.13,.17]], .01],
    ['Glass', [[1,1,.82],[2.51,.25,.39],[4.18,.15,.22],[6.95,.07,.1]], .004],
    ['Edge', [[1,1,.29],[2,.23,.19],[3.01,.36,.14],[6.71,.12,.08]], .035]
  ];
  let ctx, mix, analyser, samples, noise, frame, until = 0;
  const active = new Set();
  function unlock() {
    try {
      if (!ctx) {
        ctx = new Audio({latencyHint:'interactive'});
        const limit = ctx.createDynamicsCompressor();
        limit.threshold.value = -13;
        limit.knee.value = 9;
        limit.ratio.value = 5;
        limit.attack.value = .003;
        mix = ctx.createGain();
        mix.gain.value = .65;
        analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        samples = new Float32Array(analyser.fftSize);
        mix.connect(limit).connect(analyser).connect(ctx.destination);
        noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * .04), ctx.sampleRate);
        const n = noise.getChannelData(0);
        for (let i = 0; i < n.length; i++) n[i] = Math.random()*2 - 1;
      }
      if (ctx.state !== 'running') ctx.resume().catch(audioError);
      return true;
    } catch { audioError(); return false; }
  }
  function audioError() { stop(); readout.textContent = 'Enable audio to play'; }
  function draw() {
    frame = null;
    if (reduced.matches || ctx.currentTime > until || ctx.state !== 'running') {
      trace.setAttribute('d','M0 25H400');
      return;
    }
    analyser.getFloatTimeDomainData(samples);
    let d = '';
    for (let i = 0; i < 400; i++) {
      const gain = Math.min(i/26,(399-i)/26,1);
      d += (i ? 'L' : 'M') + i + ' ' + (25-23*gain*Math.tanh(samples[i*2]*4)).toFixed(1);
    }
    trace.setAttribute('d', d);
    frame = requestAnimationFrame(draw);
  }
  function sound(i, when) {
    const [,modes,bend] = voices[i];
    const pitch = 440 * 2 ** ((Number(pads[i].dataset.midi)-69)/12);
    const gate = ctx.createGain();
    gate.connect(mix);
    active.add(gate);
    const level = [.33,.28,.25,.19,.17,.15][i];
    function envelope(node, duration, value) {
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0,when);
      amp.gain.linearRampToValueAtTime(value,when+.002);
      amp.gain.exponentialRampToValueAtTime(.0001,when+duration);
      node.connect(amp).connect(gate);
    }
    modes.forEach(([ratio,power,duration], k) => {
      const osc = ctx.createOscillator();
      const hz = pitch * ratio;
      osc.frequency.setValueAtTime(hz*(1+bend),when);
      osc.frequency.exponentialRampToValueAtTime(hz,when+.041);
      envelope(osc,duration,level*power);
      if (!k) osc.onended = () => { gate.disconnect(); active.delete(gate); };
      osc.start(when); osc.stop(when+duration+.005);
    });
    const noiseHit = ctx.createBufferSource(), band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = [750,1450,540,3600,4900,7300][i];
    noiseHit.buffer = noise;
    noiseHit.connect(band);
    envelope(band,.034,i === 5 ? .19 : .095);
    noiseHit.start(when);
    until = when + modes[0][2];
    if (!frame) frame = requestAnimationFrame(draw);
  }
  const rings = [];
  function pulse(i) {
    const pad = pads[i];
    readout.textContent = pad.textContent+' · '+voices[i][0];
    clearTimeout(rings[i]);
    pad.classList.remove('struck');
    void pad.offsetWidth;
    pad.classList.add('struck');
    rings[i] = setTimeout(() => pad.classList.remove('struck'),230);
  }

  // Each bit stores one voice in a step. The opening bar plays the two phrases in the essay.
  const example = [2,2,8,0,8,8,2,0];
  let bar = example.slice(), recording = false, playing = false;
  // The link contains one bar of six-bit chords and the tempo. Nothing is uploaded.
  const copy = find('.b2-copy'), midi = find('.b2-midi'), fallback=find('.b2-url');
  const pattern = new URLSearchParams(location.search).get('loop');
  const saved = /^(\d{2,3})-((?:[0-3][0-9a-f]){8})$/i.exec(pattern||'');
  if(saved && +saved[1]>=+tempo.min && +saved[1]<=+tempo.max){
    bar=saved[2].match(/../g).map(v=>parseInt(v,16));
    tempo.value=saved[1];
    find('.b2-tempo output').textContent=tempo.value+' BPM';
    readout.textContent='Loop loaded';
  }
  copy.onclick=async()=>{
    const url=new URL(location.pathname,location.origin);
    url.searchParams.set('loop',tempo.value+'-'+bar.map(v=>v.toString(16).padStart(2,'0')).join(''));
    url.hash='play';
    try {
      await navigator.clipboard.writeText(url.href);
      copy.textContent='Copied';
      setTimeout(()=>copy.textContent='Copy link',2200);
    } catch {
      fallback.hidden=false;fallback.value=url.href;fallback.focus();fallback.select();
    }
  };
  // Single-track MIDI, 96 ticks per quarter note, one complete 4/4 measure including rests.
  midi.onclick=()=>{
    const us=Math.round(60000000/Number(tempo.value));
    const bytes=[0,255,81,3,us>>16,(us>>8)&255,us&255,0,255,88,4,4,2,24,8];
    let tick=0;
    const delta=to=>{
      const d=to-tick;
      if(d>127)bytes.push(128|(d>>7));
      bytes.push(d&127);
      tick=to;
    };
    bar.forEach((mask,step)=>{
      const pitches=pads.filter((_,i)=>mask & (1<<i)).map(p=>+p.dataset.midi);
      pitches.forEach(n=>{delta(48*step);bytes.push(144,n,92)});
      pitches.forEach(n=>{delta(48*step+42);bytes.push(128,n,0)});
    });
    delta(384);bytes.push(255,47,0);
    const file=new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,0,96,77,84,114,107,0,0,bytes.length>>8,bytes.length&255,...bytes]);
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([file],{type:'audio/midi'}));
    link.download='Beat2Bit-'+tempo.value+'bpm.mid';
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),15000);
  };

  let nextTime = 0, next = 0, timer;
  const updates = new Set(), cells = [];
  function paint() {
    cells.forEach(({node,i,j}) => node.setAttribute('aria-pressed',String(!!(bar[j] & (1 << i)))));
    go.setAttribute('aria-pressed', String(playing));
    go.querySelector('span').textContent = playing ? 'Stop' : 'Play loop';
    rec.setAttribute('aria-pressed', String(recording));
    rec.querySelector('span').textContent = recording ? (playing ? 'Finish' : 'Cancel') : 'Record';
    fallback.hidden=true;
    midi.disabled=!bar.some(Boolean);
    clear.disabled = !bar.some(Boolean) && !recording && !playing;
    hint.textContent = recording ? (playing ? 'Adding taps. Finish to listen.' : 'Play a note to start.') :
      (playing ? 'Tap a square or record a layer.' : 'Tap a square to edit the loop.');
  }
  function highlight(j) {
    cells.forEach(cell => cell.node.classList.toggle('now', cell.j === j));
  }
  const seconds = () => 30 / Number(tempo.value);
  function schedule() {
    if (!playing) return;
    const now = ctx.currentTime;
    if (nextTime < now - .08) nextTime = now;
    while (nextTime < now + .048) {
      const step = next, mask = bar[step] & ~pendingMask;
      pendingMask = 0;
      pads.forEach((_,i) => { if (mask & (1 << i)) sound(i,nextTime); });
      const update = setTimeout(() => {
        updates.delete(update);
        highlight(step);
        pads.forEach((_,i) => { if (mask & (1 << i)) pulse(i); });
      }, Math.max(0,(nextTime-now)*1000));
      updates.add(update);
      next = (next + 1) % bar.length;
      nextTime += seconds();
    }
  }
  function start(live) {
    playing = true;
    next = live ? 1 : 0;
    nextTime = ctx.currentTime + (live ? seconds() : .008);
    if (live) highlight(0);
    schedule();
    timer = setInterval(schedule,18);
    paint();
  }
  function stop() {
    clearInterval(timer);
    for (const id of updates) clearTimeout(id);
    updates.clear();
    playing = recording = false;
    pendingMask = 0;
    if (ctx) for (const gate of active) gate.gain.setTargetAtTime(.0001, ctx.currentTime,.006);
    highlight(-1);
    paint();
  }
  function strike(i) {
    if (!unlock()) return;
    sound(i,ctx.currentTime);
    pulse(i);
    if (recording) {
      if (!playing) { bar.fill(0); start(true); }
      // Snap to the nearest eighth note. Preview the note directly, without doubling it.
      const step = (next + Math.round((ctx.currentTime-nextTime)/seconds()) + 8) % 8;
      bar[step] |= 1 << i;
      if (step === next && nextTime > ctx.currentTime) {
        pendingMask |= 1 << i;
      }
    }
    paint();
  }
  let pendingMask = 0;
  pads.forEach((pad,i) => {
    pad.disabled = false;
    pad.title = voices[i][0]+' · key '+(i+1);
    pad.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      pad.focus({preventScroll:true});
      strike(i);
    });
    pad.addEventListener('click', e => { if (!e.detail || !window.PointerEvent) strike(i); });
  });
  for (let i = 5; i >= 0; i--) {
    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'b2-voice';
    label.innerHTML = '<kbd>'+(i+1)+'</kbd>'+pads[i].textContent;
    label.setAttribute('aria-label','Play '+pads[i].textContent+', '+voices[i][0]);
    label.addEventListener('click',() => strike(i));
    roll.append(label);
    for (let j = 0; j < 8; j++) {
      const node = document.createElement('button');
      node.className = 'b2-cell';
      node.type = 'button';
      node.tabIndex = cells.length ? -1 : 0;
      node.setAttribute('aria-label',pads[i].textContent+', step '+(j+1));
      node.addEventListener('click',() => {
        bar[j] ^= 1 << i;
        if (!playing && (bar[j] & (1 << i)) && unlock()) { sound(i,ctx.currentTime); pulse(i); }
        paint();
      });
      node.addEventListener('focus',() => cells.forEach(c => c.node.tabIndex = c.node === node ? 0 : -1));
      node.addEventListener('keydown',e => {
        const delta = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-8, ArrowDown:8}[e.key];
        if (delta === undefined) return;
        e.preventDefault();
        cells[((5-i)*8+j+delta+48)%48].node.focus();
      });
      cells.push({node,i,j});
      roll.append(node);
    }
  }
  root.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target === tempo) return;
    if (e.key === 'Escape') { stop(); return; }
    if (!/^[1-6]$/.test(e.key)) return;
    e.preventDefault();
    if (!e.repeat) strike(Number(e.key)-1);
  });
  go.addEventListener('click',() => {
    if (playing) stop();
    else if (unlock()) { recording = false; start(false); }
  });
  rec.addEventListener('click',() => {
    if (!unlock()) return;
    recording = !recording;
    paint();
  });
  tempo.addEventListener('input',() => {
    fallback.hidden=true;
    find('.b2-tempo output').textContent = tempo.value+' BPM';
  });
  clear.addEventListener('click',() => { stop(); bar.fill(0); paint(); });
  reset.addEventListener('click',() => {
    stop(); bar = example.slice(); tempo.value = 96;
    find('.b2-tempo output').textContent = '96 BPM';
    readout.textContent = 'Tap a note above'; paint();
  });
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',() => { if (document.hidden) stop(); });
  if(location.hash==='#play')document.fonts.ready.then(()=>{
    if(location.hash==='#play'&&!root.contains(document.activeElement))root.scrollIntoView({block:'start'});
  });
  find('.b2-controls').hidden = false;
  paint();
})();
