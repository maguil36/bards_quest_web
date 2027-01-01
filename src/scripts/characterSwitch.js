// characterSwitch.js: the Character Switch page. When the game reports completion, the reader goes on to chapter 1, page 2.
window.addEventListener('message', (event) => {
  if (event.origin !== window.location.origin) return;
  if (event.data === 'gameComplete') window.location.href = '/read/1/2/';
});
