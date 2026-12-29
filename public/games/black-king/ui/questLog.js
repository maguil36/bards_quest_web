// questLog.js: Alexis's quests, the logic only (no DOM). Each quest is a row of steps done in order, and only the
// current step counts. The progress is saved under QUESTS_KEY; a missing or bad save starts the quest over.
// ui/pages/quests.js shows it, ui/hud.js announces the steps.
import { QUESTS } from '../data/quests.js';

export const QUESTS_KEY = 'mspa:black-king:quests';

// A saved number as a whole number from 0 up to `hi`; anything else is 0.
const whole = (v, hi = Infinity) => (Number.isInteger(v) ? Math.max(0, Math.min(hi, v)) : 0);

// Reads the saved progress. Unknown quests are ignored; a bad value is 0 (or no names). Never throws.
function load(storage, quests) {
  const state = Object.fromEntries(quests.map((q) => [q.id, { step: 0, n: 0, seen: [] }]));
  let data = null;
  try {
    data = storage ? JSON.parse(storage.getItem(QUESTS_KEY)) : null;
  } catch {
    data = null;
  }
  if (!data || typeof data !== 'object') return state;
  for (const q of quests) {
    const s = data[q.id];
    if (!s || typeof s !== 'object') continue;
    state[q.id] = {
      step: whole(s.step, q.steps.length),
      n: whole(s.n),
      seen: Array.isArray(s.seen) ? s.seen.filter((x) => typeof x === 'string') : []
    };
  }
  return state;
}

// storage: anything with getItem and setItem, or null (nothing is kept). It may throw; then the log goes on without
// saving. quests: the data (data/quests.js) unless a test gives its own.
export function createQuestLog(storage, quests = QUESTS) {
  const state = load(storage, quests);
  let moved = null;   // the id of the quest that moved last in this session

  // Writes the progress. A storage that refuses is not an error here.
  function save() {
    if (!storage) return;
    try {
      storage.setItem(QUESTS_KEY, JSON.stringify(state));
    } catch {
      // Private mode or a full disk: the progress lasts for this session only.
    }
  }

  // The view of one quest: its name, its steps done, the steps, and the current one as a line for the page.
  function viewOf(quest) {
    const s = state[quest.id];
    const total = quest.steps.length;
    const done = s.step >= total;
    const step = quest.steps[s.step];
    let text = '';
    if (!done) {
      const need = step.count || 1;
      const have = step.each ? s.seen.length : s.n;
      text = `Step ${s.step + 1}: ${step.text}`;
      if (need > 1) text += ` (${have}/${need})`;
    }
    return { id: quest.id, name: quest.name, at: s.step, total, done, steps: quest.steps.map((x) => x.name), text };
  }

  return {
    // Counts the events for every quest's current step. Returns the steps that finished, usually none.
    handle(events, world) {
      const finished = [];
      let changed = false;
      for (const quest of quests) {
        const s = state[quest.id];
        if (s.step >= quest.steps.length) continue;
        for (const e of events) {
          const step = quest.steps[s.step];
          const r = step.when(e, world);
          if (!r) continue;
          if (step.each) {
            const key = String(r);
            if (s.seen.includes(key)) continue;
            s.seen.push(key);
          } else {
            s.n += 1;
          }
          changed = true;
          const have = step.each ? s.seen.length : s.n;
          if (have < (step.count || 1)) continue;
          s.step += 1;
          s.n = 0;
          s.seen = [];
          moved = quest.id;
          finished.push({ quest: quest.name, step: step.name, at: s.step, total: quest.steps.length });
          break;   // one step per call
        }
      }
      if (changed) save();
      return finished;
    },
    // Every quest, in data order.
    view() { return quests.map(viewOf); },
    // The quest that moved last in this session if it is not done, else the first one not done, else null.
    current() {
      const all = quests.map(viewOf);
      const last = all.find((x) => x.id === moved);
      if (last && !last.done) return last;
      return all.find((x) => !x.done) || null;
    }
  };
}
