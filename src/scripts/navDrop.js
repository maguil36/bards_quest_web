// navDrop.js: the MENU button of the mobile layout, and the dropdown in the top nav (FORUM). Hover and focus open it in CSS; this script handles click, Escape, outside clicks and touch.
// .is-open = opened by click; .is-closed = closed on purpose, so hover/focus do not reopen it until the pointer re-enters or focus moves in.
const drops = Array.from(document.querySelectorAll('.mspa-nav-drop'));
const isShown = (drop) => getComputedStyle(drop.querySelector('.mspa-nav-drop-menu')).display !== 'none';
const openDrop = (drop) => {
  drop.classList.remove('is-closed');
  drop.classList.add('is-open');
  drop.querySelector('.mspa-nav-drop-btn').setAttribute('aria-expanded', 'true');
};
const closeDrop = (drop) => {
  drop.classList.remove('is-open');
  drop.classList.add('is-closed');
  drop.querySelector('.mspa-nav-drop-btn').setAttribute('aria-expanded', 'false');
};
drops.forEach((drop) => {
  const btn = drop.querySelector('.mspa-nav-drop-btn');
  btn.addEventListener('click', () => (drop.classList.contains('is-open') ? closeDrop(drop) : openDrop(drop)));
  drop.addEventListener('pointerenter', () => drop.classList.remove('is-closed'));
  drop.addEventListener('focusin', () => drop.classList.remove('is-closed'));
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  drops.forEach((drop) => {
    if (!isShown(drop)) return;
    // Move focus back to the trigger first: focusin clears .is-closed, so closing must come after it.
    if (drop.contains(document.activeElement)) drop.querySelector('.mspa-nav-drop-btn').focus();
    closeDrop(drop);
  });
});
document.addEventListener('pointerdown', (e) => {
  drops.forEach((drop) => {
    if (drop.contains(e.target) || !drop.classList.contains('is-open')) return;
    drop.classList.remove('is-open');
    drop.querySelector('.mspa-nav-drop-btn').setAttribute('aria-expanded', 'false');
  });
});

// MENU: shows the links over the page. Escape and a tap outside close it.
const nav = document.querySelector('.mspa-nav');
const menuButton = nav.querySelector('.mspa-nav-menu');
const showMenu = (open) => {
  nav.classList.toggle('is-menu-open', open);
  menuButton.setAttribute('aria-expanded', String(open));
};
menuButton.addEventListener('click', () => showMenu(!nav.classList.contains('is-menu-open')));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !nav.classList.contains('is-menu-open')) return;
  showMenu(false);
  menuButton.focus();
});
// The layer over the page belongs to the nav, so a tap on it has the nav as target: it only closes the menu.
nav.addEventListener('click', (e) => {
  if (e.target === nav) showMenu(false);
});
