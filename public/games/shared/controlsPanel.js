// controlsPanel.js: the CONTROLS page, shared by the games. Every control of the game's table with its keys (and pad
// buttons) as caps: click one, press the new key, and the two swap if the key was another control's. RESET CONTROLS
// puts the table's keys back. The game passes its tables and its bindings (shared/bindings.js); `capture` is the
// game's input layer. With pad: false there is no Keyboard/Controller switch and the bar holds RESET CONTROLS only.
// A control may have `label`: a fixed text, shown as its one cap (no capture, no keys). When every control has one
// (a touch screen's list of buttons), there is no bar and no foot line either.
// Its way out is the game's (onBack).
import { el } from './dom.js';
import { createNav } from './nav.js';

const BLINK_MS = 600;
const SHAKE_MS = 400;

// parent: the element the panel goes into. capture(fn, box) -> cancel: fn({ code }) | fn({ pad }) | fn(null).
// useKeyboard(): the player clicked Keyboard with the mouse (the pad's list then goes back to the keyboard's).
export function createControlsPanel(parent, {
  controls, groups, tricks = [], bindings, capture, pad: hasPad = true, useKeyboard = () => {}, onBack = () => {},
} = {}) {
  const { keysOf, padOf, codeLabel, padLabel, fill, rebind, rebindPad, isDefault, resetBindings } = bindings;

  const root = el('div', 'gs-panel gs-cp-panel');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Controls');
  root.style.display = 'none';
  parent.append(root);
  const nav = createNav(() => root);

  let dev = 'kb';          // the device the list shows: 'kb' or 'pad'
  let waiting = null;      // { cancel, cap, text }: the capture in progress
  let back = 'Back to settings';

  const button = (cls, text, navName, onClick) => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.dataset.nav = navName;
    b.addEventListener('click', (e) => { e.stopPropagation(); onClick(e); });
    return b;
  };

  // The capture is over: its cap reads as before. Returns what waited, or null.
  function rest() {
    const w = waiting;
    waiting = null;
    if (!w) return null;
    w.cap.classList.remove('is-wait');
    w.cap.textContent = w.text;
    return w;
  }
  // Stops a capture that waits.
  function stop() {
    const w = rest();
    if (w) w.cancel();
  }

  const allFixed = controls.every((c) => c.label);
  const visible = (c, pad) => !!c.label || (pad ? padOf(c.id) !== undefined : keysOf(c.id).length > 0);
  const fixedOn = (c, pad) => (pad ? c.fixed === true || c.fixed === 'pad' : c.fixed === true);
  const trickText = (t, pad) => {
    const s = pad ? (t.pad !== undefined ? t.pad : t.keys) : t.keys;
    return s ? fill(s, pad) : '';
  };

  // One key or button: a plain text when the player cannot change it, else a cap that starts a capture.
  function cap(c, slot, pad) {
    if (c.label) return el('span', 'gs-cp-cap is-fixed', c.label);
    const text = pad ? padLabel(padOf(c.id)) : codeLabel(keysOf(c.id)[slot]);
    if (fixedOn(c, pad)) return el('span', 'gs-cp-cap is-fixed', text);
    const key = `cap-${pad ? 'pad' : 'kb'}-${c.id}-${slot}`;
    const b = el('button', 'gs-cp-cap', text);
    b.type = 'button';
    b.dataset.nav = key;
    b.dataset.id = c.id;
    b.title = `${c.row}: click to change`;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (waiting && waiting.cap === b) { stop(); return; }
      start(c, slot, pad, b, key);
    });
    return b;
  }

  function start(c, slot, pad, b, key) {
    stop();
    const text = b.textContent;
    b.classList.add('is-wait');
    b.textContent = pad ? 'Press a button' : 'Press a key';
    nav.focus(key);
    const cancel = capture((res) => take(res, c, slot, pad, key), b);
    waiting = { cancel, cap: b, text };
  }

  // The result: a key or a button, or null (Escape, or a click outside the cap). A refused one shakes its cap.
  function take(res, c, slot, pad, key) {
    rest();
    if (!res) return;   // no redraw: the click that cancelled would lose the button under it
    const r = pad
      ? (res.pad !== undefined ? rebindPad(c.id, res.pad) : { ok: false })
      : (res.code ? rebind(c.id, slot, res.code) : { ok: false });
    render();
    nav.focus(key);
    if (!r.ok) { flash(key, 'is-shake', SHAKE_MS); return; }
    if (r.swapped) {
      const ids = new Set([c.id, r.swapped]);
      for (const b of root.querySelectorAll('.gs-cp-cap')) if (ids.has(b.dataset.id)) flash(b.dataset.nav, 'is-blink', BLINK_MS);
    }
  }

  function flash(key, cls, ms) {
    const b = [...root.querySelectorAll('.gs-cp-cap')].find((n) => n.dataset.nav === key);
    if (!b) return;
    b.classList.add(cls);
    setTimeout(() => b.classList.remove(cls), ms);
  }

  function row(name, controls, pad) {
    const line = el('div', 'gs-cp-row');
    line.dataset.row = '';
    const caps = el('div', 'gs-cp-caps');
    for (const c of controls) {
      if (c.label) caps.append(cap(c, 0, pad));
      else if (pad) caps.append(cap(c, 0, true));
      else keysOf(c.id).forEach((_, slot) => caps.append(cap(c, slot, false)));
    }
    line.append(el('div', 'gs-cp-name', name), caps);
    return line;
  }

  function groupBoxes(pad) {
    const out = [];
    for (const g of groups) {
      const names = [];
      for (const c of controls) if (c.group === g.id && visible(c, pad) && !names.includes(c.row)) names.push(c.row);
      const boxTricks = tricks.filter((t) => t.group === g.id && trickText(t, pad));
      if (!names.length && !boxTricks.length) continue;
      const box = el('div', 'gs-cp-group');
      box.append(el('div', 'gs-cp-title', g.name));
      for (const name of names) {
        const rowControls = controls.filter((c) => c.group === g.id && c.row === name && visible(c, pad));
        box.append(row(name, rowControls, pad));
      }
      for (const t of boxTricks) {
        const line = el('div', 'gs-cp-trick');
        line.append(el('div', 'gs-cp-tname', t.name), el('div', 'gs-cp-ttext', trickText(t, pad)));
        box.append(line);
      }
      out.push(box);
    }
    return out;
  }

  // The panel's contents from the table, the device and the bindings. The list keeps its place while the device stays.
  function render() {
    const pad = dev === 'pad';
    const old = root.querySelector('[data-scroll]');
    const top = old && old.dataset.scroll === dev ? old.scrollTop : 0;
    root.replaceChildren();
    const head = el('div', 'gs-head');
    const x = button('gs-button gs-icon', 'X', 'cp-close', () => onBack());
    x.setAttribute('aria-label', back);
    head.append(el('div', 'gs-title', 'Controls'), x);

    const bar = el('div', 'gs-cp-bar');
    bar.classList.toggle('is-solo', !hasPad);
    const seg = el('div', 'gs-cp-seg');
    for (const [id, text] of [['kb', 'Keyboard'], ['pad', 'Controller']]) {
      const b = button(`gs-cp-segbtn${dev === id ? ' is-on' : ''}`, text, `dev-${id}`, (e) => {
        if (dev === id) return;
        stop();
        dev = id;
        render();
        nav.focus(`dev-${id}`);
        // a real click, not the controller's: the next pad press brings its list back
        if (id === 'kb' && e.detail) useKeyboard();
      });
      b.setAttribute('aria-pressed', String(dev === id));
      seg.append(b);
    }
    const reset = button('gs-button gs-cp-reset', 'Reset controls', 'reset', () => {
      stop();
      resetBindings();
      render();
      nav.focus(isDefault() ? (hasPad ? `dev-${dev}` : 'cp-close') : 'reset');
    });
    reset.disabled = isDefault();
    bar.append(...(hasPad ? [seg] : []), reset);

    const list = el('div', 'gs-cp-list');
    list.dataset.scroll = dev;
    const cols = el('div', 'gs-cp-cols');
    cols.append(...groupBoxes(pad));
    list.append(cols);
    if (allFixed) root.append(head, list);
    else root.append(head, bar, list, el('div', 'gs-cp-foot', 'Click a key, then press the new one. Esc cancels.'));
    list.scrollTop = top;
  }

  return {
    // padNow: the controller is in use (its list). fromSettings: where the X leads, for its label.
    open(padNow = false, fromSettings = true) {
      back = fromSettings ? 'Back to settings' : 'Back to the game';
      dev = hasPad && padNow ? 'pad' : 'kb';
      root.style.display = 'flex';
      render();
      nav.focus(hasPad && !allFixed ? `dev-${dev}` : 'cp-close');
    },
    close() {
      stop();
      root.style.display = 'none';
      nav.clear();
    },
    // The device in use changed: the list follows it (a capture is stopped first). The focus goes to the same control
    // in the new list, else to the same button (back, reset), else to the device's own button.
    setDevice(pad) {
      if (!hasPad) return;
      const want = pad ? 'pad' : 'kb';
      if (want === dev) return;
      stop();
      const was = root.contains(document.activeElement) ? document.activeElement.dataset.nav : '';
      const m = /^cap-(kb|pad)-(.+)-(\d+)$/.exec(was);
      dev = want;
      if (root.style.display === 'none') return;
      render();
      const mate = m ? (m[1] === 'kb' ? `cap-pad-${m[2]}-0` : `cap-kb-${m[2]}-${m[3]}`) : '';
      const same = mate || (was && !was.startsWith('dev-') ? was : '');
      if (!(same && nav.focus(same))) nav.focus(`dev-${want}`);
    },
    capturing() { return !!waiting; },
    get nav() { return nav; },
    get isOn() { return root.style.display !== 'none'; }
  };
}
