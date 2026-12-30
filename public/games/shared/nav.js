// nav.js: moving with the arrows and the controller through a menu's buttons and inputs. `nearest` is pure (Node
// tests); createNav walks the visible targets under a root. Scores as moveKbd in the Switch game
// (map/mapStatsAreas.js).

// The index of the rect that lies in direction `dir` ({x, y}, +1 is right or down) from `from`, or -1. Rects: {x, y,
// w, h}. One that lies straight that way (their sides overlap) always wins, the closest first and then the better
// centred, so a wide button leads to the row under it. With none of those, up and down take a diagonal one; left and
// right stay in their row.
export function nearest(from, rects, dir) {
  const c = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  const f = c(from);
  let best = -1, bestScore = Infinity;
  rects.forEach((r, i) => {
    const p = c(r);
    const dx = p.x - f.x, dy = p.y - f.y;
    if (dir.x * dx <= 1 && dir.y * dy <= 1) return;   // not that way
    const along = dir.x ? Math.abs(dx) : Math.abs(dy);
    const off = dir.x ? Math.abs(dy) : Math.abs(dx);
    const straight = off < (dir.x ? r.h + from.h : r.w + from.w) / 2;
    if (!straight && dir.x) return;
    const score = straight ? along + off * 0.1 : 1e6 + along + off * 2;
    if (score < bestScore) { bestScore = score; best = i; }
  });
  return best;
}

const rectOf = (n) => {
  const r = n.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};

const SCROLL_STEP = 60;   // px per press
const MARGIN = 6;         // px kept free around a target in a list, for its outline
let autoId = 0;

// The navigation of one root. Targets: visible, enabled buttons and inputs, anything with tabindex 0, and every list
// ([data-scroll]) that shows none of those and is longer than its box. A list is walked to its end before up or down
// leave it. data-nav: a target's name, set here if missing (then its place stands in for it after a redraw).
// data-pick: clicked when nav gives it the focus. data-on: the picked one; whoever comes from outside its group lands
// on it, so nothing is picked by accident. data-row: up and down go by the row's box, not the target's. data-cover:
// lies over the rest of its parent, which is out of reach then.
const TARGET = 'button, input, [tabindex="0"]';
export function createNav(getRoot) {
  let current = null;   // the data-nav of the focused target
  let place = -1;       // and its place among the targets
  let under = null;     // while a cover is open: the target that had the focus before it
  const root = getRoot();

  const isList = (n) => n.dataset.scroll !== undefined;
  const coverOf = () => root.querySelector('[data-cover]');
  const outOf = (n, box) => {
    const r = n.getBoundingClientRect(), b = box.getBoundingClientRect(), mid = (r.top + r.bottom) / 2;
    return mid < b.top || mid > b.bottom;
  };
  const targets = () => {
    const cover = coverOf();
    return [...root.querySelectorAll(`${TARGET}, [data-scroll]`)].filter((n) => {
      if (n.disabled || n.getClientRects().length === 0) return false;
      if (cover && !cover.contains(n) && cover.parentNode.contains(n)) return false;
      if (isList(n)) {
        const name = `list-${n.dataset.scroll}`;
        if (n.scrollHeight <= n.clientHeight + 1) return false;
        if (name !== current && [...n.querySelectorAll(TARGET)].some((t) => !outOf(t, n))) return false;
        n.tabIndex = -1;
        n.dataset.nav = name;
      }
      if (!n.dataset.nav) n.dataset.nav = `auto-${++autoId}`;
      return true;
    });
  };
  const boxOf = (n) => (isList(n) ? n : n.closest('[data-scroll]'));
  const lineOf = (n) => n.closest('[data-row]') || n;
  // Scrolled out of its list: from outside that list it cannot be the next target.
  function hiddenFrom(n, cur) {
    const box = boxOf(n);
    return !!box && box !== n && !box.contains(cur) && outOf(n, box);
  }
  // Scrolls a list. False when it is at its end already.
  function scroll(box, dirY) {
    const at = box.scrollTop;
    box.scrollTop = at + SCROLL_STEP * dirY;
    return Math.abs(box.scrollTop - at) > 0.5;
  }
  const find = () => {
    if (!current) return null;
    const list = targets();
    return list.find((n) => n.dataset.nav === current) || (current.startsWith('auto-') && list[place]) || null;
  };
  const mark = (n) => {
    for (const o of root.querySelectorAll('.is-nav')) if (o !== n) o.classList.remove('is-nav');
    n.classList.add('is-nav');
  };
  const clearMark = () => { for (const o of root.querySelectorAll('.is-nav')) o.classList.remove('is-nav'); };
  const remember = (n) => { place = targets().indexOf(n); current = n.dataset.nav; };

  // Keeps the target (its row) inside its scroll box. The menu is drawn scaled (--fit): rects are screen px,
  // scrollTop is not.
  function scrollInto(n) {
    const box = boxOf(n);
    if (!box || box === n) return;
    const r = lineOf(n).getBoundingClientRect(), b = box.getBoundingClientRect();
    const k = box.offsetHeight ? b.height / box.offsetHeight : 1;
    const above = (b.top - r.top) / k + MARGIN, below = (r.bottom - b.bottom) / k + MARGIN;
    if (above > 0) box.scrollTop -= above;
    else if (below > 0) box.scrollTop += below;
  }
  // Gives a target the focus.
  function focusEl(n) {
    if (!coverOf()) under = null;
    remember(n);
    n.focus({ preventScroll: true });
    scrollInto(n);
    mark(n);
    if (n.dataset.pick !== undefined) n.click();
  }
  function adjust(n, by) {
    const min = Number(n.min) || 0, max = n.max === '' ? 100 : Number(n.max);
    const v = Math.max(min, Math.min(max, Number(n.value) + by));
    if (v === Number(n.value)) return;
    n.value = String(v);
    n.dispatchEvent(new Event('input', { bubbles: true }));
  }
  // The next target from `cur` among `list`, or null.
  function next(cur, list, dir) {
    const rect = dir.y ? (n) => rectOf(lineOf(n)) : rectOf;
    const i = nearest(rect(cur), list.map(rect), dir);
    if (i < 0) return null;
    const n = list[i];
    if (n.dataset.pick === undefined || cur.dataset.pick !== undefined) return n;
    return list.find((o) => o.dataset.on !== undefined && o.parentNode === n.parentNode) || n;
  }

  // Keeps the focus of the target the user is on, when the target is clicked or tabbed to.
  root.addEventListener('focusin', (e) => {
    const n = e.target.closest ? e.target.closest('[data-nav]') : null;
    if (n && root.contains(n)) remember(n);
  });
  root.addEventListener('mousemove', clearMark);

  return {
    // dir: { x, y }. Returns true when it did something.
    move(dir) {
      const cur = find();
      const list = targets().filter((n) => !cur || !hiddenFrom(n, cur));
      if (!list.length) return false;
      if (!cur) { focusEl(list[0]); return true; }
      if (cur.type === 'range' && dir.x) { adjust(cur, 5 * dir.x); return true; }
      const box = boxOf(cur);
      // Up and down stay in the list the target is in, then scroll it to its end, then leave.
      const inBox = (n) => n !== box && box.contains(n) && (cur !== box || !outOf(n, box));
      const inside = box && dir.y ? next(cur, list.filter(inBox), dir) : null;
      if (inside) { focusEl(inside); return true; }
      if (box && dir.y && scroll(box, dir.y)) return true;
      const n = next(cur, list, dir);
      if (n) focusEl(n);
      return !!n;
    },
    // Clicks the focused target (Enter, A). A slider does nothing.
    ok() {
      const cur = find();
      if (!cur) return false;
      cur.click();
      return true;
    },
    focus(id) {
      const n = targets().find((t) => t.dataset.nav === id);
      if (!n) return false;
      focusEl(n);
      return true;
    },
    // After a redraw: the focus goes back to the same target. No click. When a cover has opened, into it, and when it
    // has closed, back to the target that opened it, unless she has gone to another one that still exists.
    restore() {
      const cover = coverOf();
      if (cover && under === null) under = current;
      const named = (id) => id !== null && targets().some((t) => t.dataset.nav === id);
      if (!cover && under !== null) {
        if (!named(current) && named(under)) current = under;
        under = null;
      }
      let n = find();
      if (cover && (!n || !cover.contains(n))) n = cover.querySelector('[data-on]') || targets().find((t) => cover.contains(t));
      if (!n) return false;
      remember(n);
      n.focus({ preventScroll: true });
      mark(n);
      return true;
    },
    clear() {
      current = null;
      place = -1;
      under = null;
      clearMark();
    }
  };
}
