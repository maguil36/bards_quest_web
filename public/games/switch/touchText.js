// touchText.js: is this a touch screen, and the one word that differs there. The Black King game shows some of the Switch
// pages too (black-king/ui/switchPages.js), so those pages import this file and never gameKeys.js, which would turn that
// game's key presses into the Switch game's keys.

// True when touchControls.js put the sw-touch class on html. It loads in Node too.
export const TOUCH = typeof document !== 'undefined' && !!document.documentElement?.classList.contains('sw-touch');

// 'Click' at the start of a sentence, 'click' inside one.
export const CLICK = TOUCH ? 'Tap' : 'Click';
export const click = TOUCH ? 'tap' : 'click';
