// Copy buttons for the install commands: one click copies the whole command, the button says so.
(function () {
  document.querySelectorAll('.cn-copy').forEach((box) => {
    const btn = box.querySelector('.cn-copy-btn'), code = box.querySelector('code');
    if (!btn || !code) return;
    btn.addEventListener('click', () => {
      const text = code.textContent;
      const done = (label) => { btn.textContent = label; setTimeout(() => { btn.textContent = 'Copy'; }, 1600); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(() => done('Copied'), () => done('Select and copy'));
      else {
        const r = document.createRange(); r.selectNodeContents(code);
        const s = getSelection(); s.removeAllRanges(); s.addRange(r);
        try { done(document.execCommand('copy') ? 'Copied' : 'Select and copy'); } catch (e) { done('Select and copy'); }
      }
    });
  });
})();
