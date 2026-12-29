// controlsPanel.js: the CONTROLS panel, reached from SETTINGS only. Every control of the table (data/controls.js)
// with its keys and pad buttons as caps: click one, press the new key, and the two swap if the key was another
// control's. RESET CONTROLS puts the table's keys back. Its way out is ui/menu.js (onBack).
import { CONTROLS, CONTROL_GROUPS, TRICKS } from '../data/controls.js';
import { keysOf, padOf, codeLabel, padLabel, fill, rebind, rebindPad, isDefault, resetBindings } from '../input/bindings.js';
import { createNav } from './nav.js';
import { el } from './strifeCard.js';

const BLINK_MS = 600;
const SHAKE_MS = 400;

// root: the element the panel goes into. input: the input layer (capture). onBack(): the X.
export function createControlsPanel(parent, { input, onBack = () => {} } = {}) {
  const root = el('div', 'bk-menu-panel bk-cp-panel');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Controls');
  root.style.display = 'none';
  parent.append(root);
  const nav = createNav(() => root);

  let dev = 'kb';          // the device the list shows: 'kb' or 'pad'
  let waiting = null;      // { cancel, cap, text }: the capture in progress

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

  const visible = (c, pad) => (pad ? padOf(c.id) !== undefined : keysOf(c.id).length > 0);
  const fixedOn = (c, pad) => (pad ? c.fixed === true || c.fixed === 'pad' : c.fixed === true);
  const trickText = (t, pad) => {
    const s = pad ? (t.pad !== undefined ? t.pad : t.keys) : t.keys;
    return s ? fill(s, pad) : '';
  };

  // One key or button: a plain text when the player cannot change it, else a cap that starts a capture.
  function cap(c, slot, pad) {
    const text = pad ? padLabel(padOf(c.id)) : codeLabel(keysOf(c.id)[slot]);
    if (fixedOn(c, pad)) return el('span', 'bk-cp-cap is-fixed', text);
    const key = `cap-${pad ? 'pad' : 'kb'}-${c.id}-${slot}`;
    const b = el('button', 'bk-cp-cap', text);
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
    const cancel = input.capture((res) => take(res, c, slot, pad, key), b);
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
      for (const b of root.querySelectorAll('.bk-cp-cap')) if (ids.has(b.dataset.id)) flash(b.dataset.nav, 'is-blink', BLINK_MS);
    }
  }

  function flash(key, cls, ms) {
    const b = [...root.querySelectorAll('.bk-cp-cap')].find((n) => n.dataset.nav === key);
    if (!b) return;
    b.classList.add(cls);
    setTimeout(() => b.classList.remove(cls), ms);
  }

  function row(g, name, controls, pad) {
    const line = el('div', 'bk-cp-row');
    line.dataset.row = '';
    const caps = el('div', 'bk-cp-caps');
    for (const c of controls) {
      if (pad) caps.append(cap(c, 0, true));
      else keysOf(c.id).forEach((_, slot) => caps.append(cap(c, slot, false)));
    }
    line.append(el('div', 'bk-cp-name', name), caps);
    return line;
  }

  function groups(pad) {
    const out = [];
    for (const g of CONTROL_GROUPS) {
      const names = [];
      for (const c of CONTROLS) if (c.group === g.id && visible(c, pad) && !names.includes(c.row)) names.push(c.row);
      const tricks = TRICKS.filter((t) => t.group === g.id && trickText(t, pad));
      if (!names.length && !tricks.length) continue;
      const box = el('div', 'bk-cp-group');
      box.append(el('div', 'bk-cp-title', g.name));
      for (const name of names) {
        const controls = CONTROLS.filter((c) => c.group === g.id && c.row === name && visible(c, pad));
        box.append(row(g, name, controls, pad));
      }
      for (const t of tricks) {
        const line = el('div', 'bk-cp-trick');
        line.append(el('div', 'bk-cp-tname', t.name), el('div', 'bk-cp-ttext', trickText(t, pad)));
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
    const head = el('div', 'bk-menu-head');
    const x = button('bk-sw-button bk-sw-icon', 'X', 'cp-close', () => onBack());
    x.setAttribute('aria-label', 'Back to settings');
    head.append(el('div', 'bk-sw-title', 'Controls'), x);

    const bar = el('div', 'bk-cp-bar');
    const seg = el('div', 'bk-cp-seg');
    for (const [id, text] of [['kb', 'Keyboard'], ['pad', 'Controller']]) {
      const b = button(`bk-cp-segbtn${dev === id ? ' is-on' : ''}`, text, `dev-${id}`, (e) => {
        if (dev === id) return;
        stop();
        dev = id;
        render();
        nav.focus(`dev-${id}`);
        // a real click, not the controller's: the next pad press brings its list back
        if (id === 'kb' && e.detail) input.useKeyboard();
      });
      b.setAttribute('aria-pressed', String(dev === id));
      seg.append(b);
    }
    const reset = button('bk-sw-button bk-cp-reset', 'Reset controls', 'reset', () => {
      stop();
      resetBindings();
      render();
      nav.focus(isDefault() ? `dev-${dev}` : 'reset');
    });
    reset.disabled = isDefault();
    bar.append(seg, reset);

    const list = el('div', 'bk-cp-list');
    list.dataset.scroll = dev;
    const cols = el('div', 'bk-cp-cols');
    cols.append(...groups(pad));
    list.append(cols);
    root.append(head, bar, list, el('div', 'bk-cp-foot', 'Click a key, then press the new one. Esc cancels.'));
    list.scrollTop = top;
  }

  return {
    open(pad) {
      dev = pad ? 'pad' : 'kb';
      root.style.display = 'flex';
      render();
      nav.focus(`dev-${dev}`);
    },
    close() {
      stop();
      root.style.display = 'none';
      nav.clear();
    },
    // The device in use changed: the list follows it (a capture is stopped first). The focus goes to the same control
    // in the new list, else to the same button (back, reset), else to the device's own button.
    setDevice(pad) {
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
