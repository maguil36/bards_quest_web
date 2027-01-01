// gristHud.js: the grist she takes, in the corner of the fight. Nothing shows until a piece is hers. Then a line per kind:
// its icon, what came in (+45, gold), and her new total. A line adds up while it is up, and goes LINGER s after its last
// piece. Four lines at most; a fifth pushes out the oldest. Reads the events of a step, never changes the world.
import { el } from '../../shared/dom.js';
import { gristType, formatGristShort } from '../../switch/map/mapGrist.js';

export const LINGER = 1.8;   // s a line stays up after its last piece
export const FADE = 0.2;     // s of it fading at the end
const MAX_LINES = 4;

// The bookkeeping, pure: lines is [{ grist, added, held, left }], oldest first. Takes this step's events, then ages the lines
// by dt and drops the ones that are done. Returns the same array.
export function gristLines(lines, events, dt) {
  for (const e of events) {
    if (e.type !== 'gristTaken') continue;
    const line = lines.find((l) => l.grist === e.grist);
    if (line) { line.added += e.amount; line.held = e.held; line.left = LINGER; }
    else {
      lines.push({ grist: e.grist, added: e.amount, held: e.held, left: LINGER });
      if (lines.length > MAX_LINES) lines.shift();
    }
  }
  for (let i = lines.length - 1; i >= 0; i--) {
    lines[i].left -= dt;
    if (lines[i].left <= 0) lines.splice(i, 1);
  }
  return lines;
}

export function createGristHud(parent) {
  const root = el('div', 'bk-grist');
  parent.append(root);
  let lines = [], key = '';

  // Redraws only when a line changed (its amount, its total, or its fade).
  function draw() {
    const next = lines.map((l) => `${l.grist}:${l.added}:${l.held}:${l.left < FADE ? 1 : 0}`).join('|');
    if (next === key) return;
    key = next;
    root.replaceChildren(...lines.map((line) => {
      const type = gristType(line.grist);
      const row = el('div', line.left < FADE ? 'bk-grist-line is-fading' : 'bk-grist-line');
      const icon = el('img', 'bk-grist-icon');
      icon.src = type ? type.icon : '';
      icon.alt = type ? type.name : line.grist;
      row.append(icon, el('span', 'bk-grist-add', `+${formatGristShort(line.added)}`), el('span', 'bk-grist-held', `TOTAL ${formatGristShort(line.held)}`));
      return row;
    }));
  }

  return {
    update(events, dt) {
      if (!events.length && !lines.length) return;
      lines = gristLines(lines, events, dt);
      draw();
    },
    reset() {
      lines = [];
      key = '';
      root.replaceChildren();
    }
  };
}
