const printButton = document.querySelector('.print-action');
if (printButton) {
  printButton.hidden = false;
  printButton.addEventListener('click', () => window.print());
}
