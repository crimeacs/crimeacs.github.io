// The checkpoints are measurements. The other two examples are local illustrations.
const race = document.querySelector('[data-race]');
if (race) {
  const slider = race.querySelector('input');
  const bars = [...race.querySelectorAll('[data-series]')];
  function updateRace() {
    const slot = Number(slider.value) / 3 - 1;
    const values = bars.map(row => Number(row.dataset.series.split(',')[slot]));
    const maximum = Math.max(...values);
    bars.forEach((row, idx) => {
      row.querySelector('b').textContent = values[idx].toLocaleString('en-US') + ' cycles';
      row.querySelector('i').style.width = (100 * values[idx] / maximum) + '%';
    });
    race.querySelector('output').value = slider.value + ' minutes';
  }
  race.querySelector('.checkpoint').hidden = false;
  slider.addEventListener('input', updateRace);
  updateRace();
}
const queue = document.querySelector('[data-queue]');
if (queue) {
  const ready = queue.querySelector('#ready');
  const existing = queue.querySelector('#existing');
  const slots = queue.querySelector('.queue-slots');
  function showAssignments() {
    const total = Number(ready.value), present = Number(existing.value);
    const goal = Math.min(24, total), add = Math.max(0, goal - present);
    const waiting = total - goal;
    queue.querySelector('output[for=ready]').value = total;
    queue.querySelector('output[for=existing]').value = present;
    slots.replaceChildren();
    for (let idx = 0; idx < total; idx++) {
      const node = document.createElement('i');
      node.className = idx < present ? 'existing' : idx < goal ? 'extra' : 'waiting';
      slots.append(node);
    }
    queue.querySelector('.queue-result').textContent =
      Math.min(present, total) + ' covered · ' + add + ' to add · ' + waiting + ' waiting';
  }
  queue.querySelector('.queue-fields').hidden = false;
  queue.addEventListener('input', showAssignments);
  showAssignments();
}
const lint = document.querySelector('[data-validator]');
if (lint) {
  const field = lint.querySelector('textarea');
  const results = lint.querySelector('.edits');
  const phrases = ['just checking in', 'leverage', 'seamless'];
  function check() {
    const found = phrases.filter(item => new RegExp('\\b' + item + '\\b','i').test(field.value));
    results.textContent = found.length ? 'Review ' + found.map(item => '“'+item+'”').join(', ') + '.' : 'None of the three expressions found.';
  }
  lint.querySelector('.choice').hidden = false;
  lint.querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
    field.value = button.dataset.line || field.defaultValue;
    check();
  }));
  field.addEventListener('input', check);
  check();
}

// Play only on a user gesture. These are the pitch inputs to the physical prototype.
const surface = document.querySelector('.beat-surface');
if (surface) {
  const report = document.querySelector('.beat-report output');
  const engine = window.AudioContext || window.webkitAudioContext;
  const keys = [...surface.querySelectorAll('button')];
  let context, mix;
  const phrase = [];
  if (!engine) report.value = 'This browser does not support Web Audio.';
  if (engine) {
    report.value = 'Tap a blue note to play';
    async function strike(button) {
      try {
        if (!context) {
          context = new engine();
          mix = context.createDynamicsCompressor();
          mix.connect(context.destination);
        }
        if (context.state !== 'running') await context.resume();
        const t = context.currentTime;
        const frequency = 440 * 2 ** ((Number(button.dataset.tone) - 69) / 12);
        for (const [ratio, volume, length] of [[1,.17,.82],[2,.095,.54],[3.02,.047,.28],[6.13,.019,.097]]) {
          const oscillator = context.createOscillator();
          oscillator.frequency.setValueAtTime(frequency * ratio * 1.045,t);
          oscillator.frequency.exponentialRampToValueAtTime(frequency * ratio,t+.045);
          const amp = context.createGain();
          amp.gain.setValueAtTime(0,t);
          amp.gain.linearRampToValueAtTime(volume, t+.006);
          amp.gain.exponentialRampToValueAtTime(.0001, t+length);
          oscillator.connect(amp).connect(mix);
          oscillator.start(t);
          oscillator.stop(t+length+.015);
        }
        phrase.push(button.textContent);
        if (phrase.length > 6) phrase.shift();
        report.value = phrase.join('  ·  ');
        button.classList.remove('ring');
        void button.offsetWidth;
        button.classList.add('ring');
      } catch {
        report.value = 'Audio unavailable in this browser.';
      }
    }
    for (const button of keys) {
      button.disabled = false;
      button.addEventListener('click', () => strike(button));
    }
  }
}
