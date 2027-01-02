// touchControls.js: on-screen controls for phones and touch screens. Each button and the D-pad send the same synthetic
// keydown/keyup events the keyboard sends, dispatched on `document` (so window capture listeners see them too), and the
// game handles them as usual. Classic script, loaded after stageFit.js. Enabled by a coarse pointer (phones, tablets) or
// by ?touch=1 (desktop testing); ?touch=0 turns it off. Off means nothing is built and nothing on the page changes.
(function () {
  var params = new URLSearchParams(window.location.search);
  var override = params.get('touch');
  var coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  // Inside a frame (the /games preview, a comic page) the stage is too small for the controls: there phones get a
  // "Tap to play" button that opens the game full page with ?touch=1 instead.
  var framed = false;
  try { framed = window.self !== window.top; } catch (e) { framed = true; }
  if (!(override === '1' || (override !== '0' && coarse && !framed))) return;

  var root = document.documentElement;
  root.classList.add('sw-touch');

  // Comic page for the Back pill and the next page for gameComplete: addresses on this site only. The URL parser decides,
  // as the browser does ("/<tab>/evil.com" is another site). What comes back is the whole address that was checked: its
  // path alone could be read as another site ("/.//evil.com" has the path "//evil.com").
  function siteAddress(p) {
    if (!p || p[0] !== '/') return null;
    try {
      var url = new URL(p, window.location.origin);
      return url.origin === window.location.origin ? url.href : null;
    } catch (e) { return null; }
  }
  var returnUrl = siteAddress(params.get('return'));
  var nextUrl = siteAddress(params.get('next'));

  // Keys as the game reads them (gameInput.js reads e.code, and e.key for the letter keys and Escape).
  var KEYS = {
    up: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38 },
    down: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40 },
    left: { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 },
    right: { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39 },
    a: { key: ' ', code: 'Space', keyCode: 32 },
    b: { key: 'Escape', code: 'Escape', keyCode: 27 },
    e: { key: 'e', code: 'KeyE', keyCode: 69 },
    q: { key: 'q', code: 'KeyQ', keyCode: 81 },
    g: { key: 'g', code: 'KeyG', keyCode: 71 },
    tab: { key: 'Tab', code: 'Tab', keyCode: 9 },
    shift: { key: 'Shift', code: 'ShiftLeft', keyCode: 16 }
  };

  // Run (the Shift-like toggle). The game's run check reads the ShiftLeft key state (map/mapGridMove.js), so the toggle
  // holds ShiftLeft down, and the direction events carry shiftKey while it is on.
  var runOn = false;

  var REPEAT_DELAY_MS = 320; // a held D-pad direction repeats like a held keyboard key: after this delay, every REPEAT_MS
  var REPEAT_MS = 150;

  function fire(type, k, repeat) {
    var ev = new KeyboardEvent(type, {
      key: k.key, code: k.code, bubbles: true, cancelable: true, shiftKey: runOn, repeat: !!repeat
    });
    Object.defineProperty(ev, 'keyCode', { get: function () { return k.keyCode; } });
    Object.defineProperty(ev, 'which', { get: function () { return k.keyCode; } });
    document.dispatchEvent(ev);
  }

  // Key repeat for the held D-pad direction. Needed by the dialogue menu (Up/Down move on every keydown), and harmless
  // elsewhere: the map reads held keys, and the character window and battle menus ignore repeats like they do for a keyboard.
  var rep = { delay: null, every: null };
  function stopRepeat() {
    clearTimeout(rep.delay);
    clearInterval(rep.every);
    rep.delay = null;
    rep.every = null;
  }
  function startRepeat(k) {
    stopRepeat();
    rep.delay = setTimeout(function () {
      rep.every = setInterval(function () { fire('keydown', k, true); }, REPEAT_MS);
    }, REPEAT_DELAY_MS);
  }

  function el(tag, cls, text, title) {
    var node = document.createElement(tag);
    node.className = cls;
    if (text) node.textContent = text;
    if (title) node.title = title;
    return node;
  }

  var box = el('div', '', '', '');
  box.id = 'touchControls';
  box.setAttribute('aria-hidden', 'true');

  // D-pad: 3x3 grid, arrows in the four outer cells. A pointer on the pad picks a direction from where it is relative to
  // the centre (a 12px dead zone in the middle). Moving to another direction releases the old key and presses the new one.
  var pad = el('div', 'sw-touch-pad', '', '');
  var padDir = null;
  var padPointer = null;
  var arrows = { up: '▲', down: '▼', left: '◀', right: '▶' };
  Object.keys(arrows).forEach(function (name) {
    var b = el('div', 'sw-touch-arrow sw-touch-' + name, arrows[name], '');
    b.setAttribute('data-dir', name);
    pad.appendChild(b);
  });

  function padDirection(e) {
    var r = pad.getBoundingClientRect();
    var dx = e.clientX - (r.left + r.width / 2);
    var dy = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < 12) return null;
    if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
    return dy < 0 ? 'up' : 'down';
  }

  function setDir(name) {
    if (name === padDir) return;
    if (padDir) {
      stopRepeat();
      fire('keyup', KEYS[padDir], false);
    }
    padDir = name;
    if (name) {
      fire('keydown', KEYS[name], false);
      startRepeat(KEYS[name]);
    }
    pad.querySelectorAll('[data-dir]').forEach(function (b) {
      b.classList.toggle('is-down', b.getAttribute('data-dir') === padDir);
    });
  }

  pad.addEventListener('pointerdown', function (e) {
    if (padPointer !== null) return;
    e.preventDefault();
    padPointer = e.pointerId;
    pad.setPointerCapture(e.pointerId);
    setDir(padDirection(e));
  });
  pad.addEventListener('pointermove', function (e) {
    if (e.pointerId !== padPointer) return;
    setDir(padDirection(e));
  });
  function padUp(e) {
    if (e.pointerId !== padPointer) return;
    padPointer = null;
    setDir(null);
  }
  pad.addEventListener('pointerup', padUp);
  pad.addEventListener('pointercancel', padUp);
  pad.addEventListener('lostpointercapture', padUp);

  // Held buttons (A, B and the pills): keydown when the finger goes down, keyup when it lifts. One key at a time per button.
  function bindHold(btn, name) {
    var pid = null;
    btn.addEventListener('pointerdown', function (e) {
      if (pid !== null) return;
      e.preventDefault();
      pid = e.pointerId;
      btn.setPointerCapture(e.pointerId);
      btn.classList.add('is-down');
      fire('keydown', KEYS[name], false);
    });
    function up(e) {
      if (e.pointerId !== pid) return;
      pid = null;
      btn.classList.remove('is-down');
      fire('keyup', KEYS[name], false);
    }
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
  }

  var pills = el('div', 'sw-touch-pills', '', '');
  var alchPill = null;
  var runBtn = null;

  if (returnUrl) {
    var back = el('button', 'sw-touch-btn sw-touch-pill sw-touch-back', 'Back to comic', 'Back to the comic page');
    back.type = 'button';
    back.addEventListener('click', function () { window.location.href = returnUrl; });
    pills.appendChild(back);
  }

  var pillDefs = [
    ['Stats', 'e', 'Character stats and items (E)'],
    ['Quests', 'q', 'Quest log (Q)'],
    ['Switch', 'tab', 'Switch character (TAB)'],
    ['Alchemy', 'g', 'Alchemizer (G, Isabela only)']
  ];
  pillDefs.forEach(function (d) {
    var p = el('button', 'sw-touch-btn sw-touch-pill', d[0], d[2]);
    p.type = 'button';
    bindHold(p, d[1]);
    pills.appendChild(p);
    if (d[1] === 'g') {
      alchPill = p;
      p.classList.add('sw-touch-wide');
    }
  });

  runBtn = el('button', 'sw-touch-btn sw-touch-pill', 'Run', 'Run: on or off');
  runBtn.type = 'button';
  runBtn.setAttribute('aria-pressed', 'false');
  function setRun(on) {
    runOn = on;
    runBtn.classList.toggle('is-on', on);
    runBtn.setAttribute('aria-pressed', String(on));
    fire(on ? 'keydown' : 'keyup', KEYS.shift, false);
  }
  runBtn.addEventListener('click', function () { setRun(!runOn); });
  // The game forgets its held keys when the page loses the focus (gameInput.js), so the buttons let go too.
  function letGo() {
    padPointer = null;
    setDir(null);
    if (runOn) setRun(false);
  }
  window.addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', function () { if (document.hidden) letGo(); });
  pills.appendChild(runBtn);

  // The Alchemy pill follows the HUD button, which the game shows only while Isabela plays (gameUI.js updateAlchemizerButton).
  var alchBtn = document.getElementById('alchemizerButton');
  function syncAlchPill() {
    if (alchPill) alchPill.hidden = !alchBtn || alchBtn.hidden;
  }
  if (alchBtn && alchPill && window.MutationObserver) {
    new MutationObserver(syncAlchPill).observe(alchBtn, { attributes: true, attributeFilter: ['hidden'] });
  }
  syncAlchPill();

  // Action buttons: B (Escape, back or close) and A (Space, talk, interact, OK).
  var actions = el('div', 'sw-touch-actions', '', '');
  var bBtn = el('button', 'sw-touch-btn sw-touch-b', 'B', 'Back');
  bBtn.type = 'button';
  bindHold(bBtn, 'b');
  var aBtn = el('button', 'sw-touch-btn sw-touch-a', 'A', 'Talk / Interact / OK');
  aBtn.type = 'button';
  bindHold(aBtn, 'a');
  actions.appendChild(bBtn);
  actions.appendChild(aBtn);

  box.appendChild(pills);
  box.appendChild(pad);
  box.appendChild(actions);

  // Portrait only (css/switch-touch.css): a line that asks for the sideways view, which the stage gives more room to.
  // While an open window is wider than the screen, the line says how to see the rest of it.
  document.body.appendChild(el('div', 'sw-touch-note sw-touch-turn', 'Turn your phone for a bigger picture', ''));
  document.body.appendChild(el('div', 'sw-touch-note sw-touch-swipe', 'Swipe sideways to see the rest', ''));

  // A tap on the dialogue goes on, like A.
  document.getElementById('dialogueBox').addEventListener('click', function () {
    fire('keydown', KEYS.a, false);
    fire('keyup', KEYS.a, false);
  });
  document.body.appendChild(box);

  // The stage fits the room the controls leave (stageFit.js reads html.sw-touch and sets sw-upright / sw-sideways).
  if (typeof window.swFitStage === 'function') window.swFitStage();

  // For the game's gameComplete: inside the comic page's iframe, tell the page; on its own page, go to the next comic page.
  window.swGameComplete = function () {
    if (window.parent !== window) {
      window.parent.postMessage('gameComplete', window.location.origin);
    } else if (nextUrl) {
      window.location.href = nextUrl;
    }
  };
})();
