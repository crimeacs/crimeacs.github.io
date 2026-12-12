/* Progressive enhancement: all evidence remains readable without this script. */
(() => {
  'use strict';
  const lab = document.getElementById('critic-lab');
  if (!lab) return;
  const tabs = [...lab.querySelectorAll('[role="tab"]')];
  const panels = [...lab.querySelectorAll('.clab-panel')];
  const video = document.getElementById('clab-video');
  const status = document.getElementById('clab-media-status');
  const question = document.getElementById('clab-question');
  const requiredIds = ['clab-answer-label', 'clab-answer-score', 'clab-answer-rule', 'clab-confidence-fill', 'clab-clock'];
  if (tabs.length !== 4 || panels.length !== 4 || !video || !status || !question
      || !lab.querySelector('.clab-tabs')
      || !lab.querySelector('.clab-confidence') || !requiredIds.every(id => document.getElementById(id))) return;
  const track = (event, props) => window.SweatAnalytics?.track(event, {article: 'our-puppet-studio-on-modal', ...props});
  let ensureMotion = () => {};
  const showStep = index => {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    if (panels[index].id === 'clab-motion') ensureMotion();
    track('studio_critic_step', {step: panels[index].id.replace('clab-', '')});
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => showStep(index));
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      showStep(next);
      tabs[next].focus();
    });
  });
  lab.querySelectorAll('[data-step]').forEach(button => button.addEventListener('click', () => {
    const next = panels.findIndex(panel => panel.id === `clab-${button.dataset.step}`);
    if (next >= 0) { showStep(next); tabs[next].focus(); }
  }));
  panels.forEach((panel, index) => {
    panel.setAttribute('role', 'tabpanel');
    panel.tabIndex = 0;
    panel.hidden = index !== 0;
  });
  lab.querySelector('.clab-tabs').hidden = false;
  lab.querySelectorAll('.clab-jumps,.clab-next').forEach(node => { node.hidden = false; });
  lab.classList.add('is-enhanced');
  question.disabled = false;
  const updateAnswer = () => {
    const option = question.selectedOptions[0];
    const confidence = Number(option.dataset.confidence);
    const failed = confidence >= 0.2;
    document.getElementById('clab-answer-label').textContent = option.textContent;
    document.getElementById('clab-answer-score').textContent = confidence.toFixed(4);
    document.getElementById('clab-answer-rule').textContent = failed
      ? 'Crosses the whole-clip failure rule: ≥ 0.20.'
      : 'Below the whole-clip failure rule of 0.20. Other answers can still fail the take.';
    document.getElementById('clab-confidence-fill').style.width = `${confidence * 100}%`;
    lab.querySelector('.clab-confidence').classList.toggle('is-below', !failed);
  };
  question.addEventListener('change', () => { updateAnswer(); track('studio_critic_question', {question: Number(question.value)}); });
  updateAnswer();
  let pendingTime = null;
  const seek = () => {
    if (pendingTime === null || video.readyState < 1) return;
    const time = pendingTime;
    pendingTime = null;
    try {
      video.currentTime = Math.max(0, Math.min(time, video.duration - 1 / 24));
      status.textContent = `Paused at ${time.toFixed(3)} s. Press play to watch from here.`;
    } catch {
      status.textContent = 'Could not jump to that moment. Use the video controls or open the take directly.';
    }
  };
  lab.querySelectorAll('[data-clip-time]').forEach(button => button.addEventListener('click', () => {
    video.pause();
    video.scrollIntoView({block: 'center', behavior: 'instant'});
    pendingTime = Number(button.dataset.clipTime);
    status.textContent = `Loading the take at ${pendingTime.toFixed(3)} s…`;
    if (video.readyState >= 1) seek();
    else if (video.networkState !== 2) video.load();
    track('studio_critic_seek', {time_s: Number(button.dataset.clipTime)});
  }));
  // Load one source-bound scan and one sheet, then update every view synchronously.
  // No seek/decode request is made while the reader drags through frame pairs.
  const timeline = document.getElementById('clab-timeline');
  const motionIds = ['clab-frame-pair', 'clab-frame-before', 'clab-frame-after', 'clab-before-label', 'clab-after-label', 'clab-pair-value', 'clab-lpips', 'clab-occlusion', 'clab-scan-z', 'clab-motion-status', 'clab-motion-plot', 'clab-plot-trace', 'clab-plot-rule', 'clab-plot-cursor', 'clab-plot-point', 'clab-plot-top', 'clab-watch-pair'];
  if (timeline && motionIds.every(id => document.getElementById(id)) && typeof fetch === 'function' && typeof Image === 'function') {
    const nodes = Object.fromEntries(motionIds.map(id => [id, document.getElementById(id)]));
    const pairButtons = [...lab.querySelectorAll('[data-frame-pair]')];
    let scan = null;
    let loading = false;
    let plotMax = 0.4;
    const spriteUrl = '/assets/editions/sweat/blog/media/modal-studio/critic-lab/champagne-frames.jpg';
    const validScan = data => data?.kind === 'recomputed_dense_scan'
      && data.source_sha256 === 'db98bf2331d7ac5bd19972a4ce5ef2686fb3702bf8e4c03f592aa9d910570e4d'
      && data.fps === 24 && data.frame_count === 121
      && data.sprite?.url === spriteUrl && data.sprite.columns === 11 && data.sprite.rows === 11
      && data.sprite.frame_width === 180 && data.sprite.frame_height === 312
      && /^[a-f0-9]{64}$/.test(data.sprite.sha256)
      && Array.isArray(data.pairs) && data.pairs.length === 120
      && data.pairs.every((pair, index) => pair.frame === index + 1
        && Number.isFinite(pair.warp_lpips) && pair.warp_lpips >= 0
        && Number.isFinite(pair.occlusion) && pair.occlusion >= 0 && pair.occlusion <= 1
        && Number.isFinite(pair.z));
    const renderPair = () => {
      if (!scan) return;
      const index = Math.max(1, Math.min(120, Math.round(Number(timeline.value) || 1)));
      timeline.value = String(index);
      const pair = scan.pairs[index - 1];
      for (const [side, frame] of [['before', index - 1], ['after', index]]) {
        const picture = nodes[`clab-frame-${side}`];
        picture.style.left = `${-(frame % 11) * 100}%`;
        picture.style.top = `${-Math.floor(frame / 11) * 100}%`;
        picture.alt = `Source frame ${frame} at ${(frame / 24).toFixed(3)} seconds in the champagne take.`;
        nodes[`clab-${side}-label`].textContent = `Frame ${frame} · ${(frame / 24).toFixed(3)} s`;
      }
      nodes['clab-pair-value'].value = `Pair ${index} / 120`;
      timeline.setAttribute('aria-valuetext', `Frames ${index - 1} to ${index}; ${((index - 1) / 24).toFixed(3)} to ${(index / 24).toFixed(3)} seconds; aligned mismatch ${pair.warp_lpips.toFixed(4)}; unmatched pixels ${(pair.occlusion * 100).toFixed(2)} percent`);
      nodes['clab-lpips'].textContent = pair.warp_lpips.toFixed(4);
      nodes['clab-occlusion'].textContent = `${(pair.occlusion * 100).toFixed(2)}%`;
      nodes['clab-scan-z'].textContent = pair.z.toFixed(2);
      const motionStatus = pair.warp_lpips >= 0.4 || pair.occlusion >= 0.9
        ? 'This pair crosses a hard-cut line. These are motion measurements, not an object diagnosis.'
        : 'This pair stays below both hard-cut lines. The take still failed the separate Qwen check.';
      if (nodes['clab-motion-status'].textContent !== motionStatus) nodes['clab-motion-status'].textContent = motionStatus;
      const x = 30 + (index - 1) / 119 * 560;
      nodes['clab-plot-cursor'].setAttribute('x1', x.toFixed(2));
      nodes['clab-plot-cursor'].setAttribute('x2', x.toFixed(2));
      nodes['clab-plot-point'].setAttribute('cx', x.toFixed(2));
      nodes['clab-plot-point'].setAttribute('cy', (130 - pair.warp_lpips / plotMax * 112).toFixed(2));
    };
    ensureMotion = async () => {
      if (loading || scan) return;
      loading = true;
      nodes['clab-motion-status'].textContent = 'Loading the interactive scan. The saved pair remains available.';
      try {
        const response = await fetch(timeline.dataset.record, {credentials: 'same-origin'});
        if (!response.ok) throw new Error('Scan unavailable');
        const data = await response.json();
        if (!validScan(data)) throw new Error('Scan contract mismatch');
        const sheet = new Image();
        sheet.src = `${spriteUrl}?v=${data.sprite.sha256}`;
        await sheet.decode();
        if (sheet.naturalWidth !== 1980 || sheet.naturalHeight !== 3432) throw new Error('Sprite dimensions mismatch');
        scan = data;
        plotMax = Math.max(0.4, ...scan.pairs.map(pair => pair.warp_lpips)) * 1.08;
        nodes['clab-plot-trace'].setAttribute('points', scan.pairs.map((pair, i) => `${(30 + i / 119 * 560).toFixed(2)},${(130 - pair.warp_lpips / plotMax * 112).toFixed(2)}`).join(' '));
        const ruleY = (130 - 0.4 / plotMax * 112).toFixed(2);
        nodes['clab-plot-rule'].setAttribute('y1', ruleY);
        nodes['clab-plot-rule'].setAttribute('y2', ruleY);
        nodes['clab-plot-top'].textContent = plotMax.toFixed(2);
        for (const side of ['before', 'after']) nodes[`clab-frame-${side}`].src = sheet.src;
        nodes['clab-frame-pair'].classList.add('has-sprite');
        renderPair();
        nodes['clab-motion-plot'].hidden = false;
        timeline.disabled = false;
        pairButtons.forEach(button => { button.disabled = false; });
        nodes['clab-watch-pair'].disabled = false;
      } catch {
        scan = null;
        loading = false;
        nodes['clab-motion-status'].textContent = 'The interactive scan could not load. The saved pair remains above; download the series below or reopen this step to retry.';
      }
    };
    timeline.addEventListener('input', renderPair);
    timeline.addEventListener('change', () => { if (scan) track('studio_motion_pair', {frame: Number(timeline.value)}); });
    pairButtons.forEach(button => button.addEventListener('click', () => {
      timeline.value = button.dataset.framePair;
      renderPair();
    }));
    nodes['clab-watch-pair'].addEventListener('click', () => {
      if (!scan) return;
      video.pause();
      video.scrollIntoView({block: 'center', behavior: 'instant'});
      pendingTime = Number(timeline.value) / 24;
      status.textContent = `Loading the take at ${pendingTime.toFixed(3)} s…`;
      if (video.readyState >= 1) seek();
      else if (video.networkState !== 2) video.load();
      track('studio_critic_seek', {time_s: pendingTime ?? Number(timeline.value) / 24});
    });
  }
  video.addEventListener('loadedmetadata', seek);
  video.addEventListener('play', () => { status.textContent = ''; });
  video.addEventListener('error', () => { pendingTime = null; status.textContent = 'The take could not load. Open it directly using the link below the player.'; });
  video.addEventListener('timeupdate', () => {
    document.getElementById('clab-clock').textContent = `${video.currentTime.toFixed(2)} / 5.04 s`;
  });
  const choiceBox = document.querySelector('.clab-choice');
  const reveal = document.getElementById('clab-ranker');
  if (choiceBox && reveal && document.getElementById('clab-choice-status')) {
    choiceBox.hidden = false;
    const choices = [...choiceBox.querySelectorAll('[data-take-choice]')];
    choices.forEach(button => {
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        choices.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
        const chosen = button.dataset.takeChoice;
        document.getElementById('clab-choice-status').textContent = chosen === 'preview'
          ? "You chose Take A. Claude chose Take B; its sampled view missed Take A's later action."
          : "You and Claude chose Take B. Its sampled view still missed Take A's later action.";
        reveal.open = true;
        track('studio_take_choice', {choice: chosen});
      });
    });
  }
})();
