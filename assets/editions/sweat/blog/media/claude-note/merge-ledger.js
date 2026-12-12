// Enhance the five already-public ledger examples. No private vault records are fetched.
(function () {
  const ledger = document.getElementById('cn-ledger');
  if (!ledger) return;
  const buttons = [...ledger.querySelectorAll('.cn-ledger-counts button')];
  const rows = [...ledger.querySelectorAll('.cn-ledger-row')];
  const reset = ledger.querySelector('.cn-ledger-reset');
  const hint = ledger.querySelector('.cn-ledger-hint');
  const status = ledger.querySelector('.cn-ledger-status');
  if (!buttons.length || !rows.length || !reset || !hint || !status) return;
  const track = (event, props) => {
    try { window.SweatAnalytics?.track?.(event, {
      article: 'claude-note-recall', interaction_measurement_version: 'explicit_actions_v1', ...props
    }); } catch { /* analytics never interrupts the ledger */ }
  };

  function select(move, source) {
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.move === move)));
    rows.forEach((row) => {
      row.hidden = Boolean(move) && row.dataset.move !== move;
      row.open = Boolean(move) && row.dataset.move === move;
    });
    reset.disabled = !move;
    status.textContent = move
      ? 'Showing one ' + rows.find((row) => row.dataset.move === move).querySelector('.cn-ledger-badge').textContent.toLowerCase() + ' example. Counts above cover the full ledger.'
      : 'Showing all five examples. Counts above cover the full ledger.';
    track('merge_ledger_filter', { move: move || 'all', interaction_source: source });
  }

  buttons.forEach((button) => {
    button.addEventListener('click', () => select(button.getAttribute('aria-pressed') === 'true' ? null : button.dataset.move, 'count_button'));
    button.disabled = false;
  });
  reset.addEventListener('click', () => {
    // The reset becomes disabled, so keep keyboard focus on an enabled control.
    buttons[0].focus();
    select(null, 'reset_button');
  });
  rows.forEach((row) => row.querySelector('summary')?.addEventListener('click', () => {
    // Summary clicks include native keyboard activation; filter-driven opens are not usage.
    if (!row.open) track('merge_ledger_row_opened', { move: row.dataset.move, interaction_source: 'row_summary' });
  }));
  reset.hidden = false;
  reset.disabled = true;
  hint.textContent = 'Choose a count to inspect one example, or open a row.';
  status.hidden = false;
  status.textContent = 'Showing all five examples. Counts above cover the full ledger.';
})();
