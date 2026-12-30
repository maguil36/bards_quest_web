// questPanel.js: the QUESTS page, the Switch game's quest log: a 640 x 480 panel with a purple header (the title, the
// step count and the X) and the quests below, a row each: its steps as dots, the current step, and the finished steps
// behind a button. The quest that moved last is marked. Looks come from switch/css/switch-menus.css (the quest
// classes); ui/quests.css sizes the panel. Scaled by --fit (the menu). Its way out is the game's (onBack).
import { fill } from '../input/bindings.js';
import { el } from '../../shared/dom.js';
import { createNav } from '../../shared/nav.js';

// parent: the element the panel goes into. quests: the quest log (ui/questLog.js). onBack(byClick): the X.
export function createQuestPanel(parent, { quests, onBack = () => {} } = {}) {
  const root = el('div', 'gs-quests');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Quest Log');
  root.style.display = 'none';
  parent.append(root);
  const nav = createNav(() => root);

  const opened = new Set();   // the quests whose finished steps are open
  let pad = false;
  let back = 'Back to the game';
  let isOpen = false;

  // The panel's contents from the quest log. The list keeps its place while it is drawn again.
  function draw() {
    const old = root.querySelector('[data-scroll]');
    const top = old ? old.scrollTop : 0;
    const views = quests.view();
    const cur = quests.current();
    const stepsDone = views.reduce((n, q) => n + q.at, 0);
    const stepsAll = views.reduce((n, q) => n + q.total, 0);

    const x = el('button', 'gs-button gs-icon', 'X');
    x.type = 'button';
    x.dataset.nav = 'quests-close';
    x.setAttribute('aria-label', back);
    x.addEventListener('click', (e) => { e.stopPropagation(); onBack(true); });
    const right = el('div', 'gs-quests-right');
    right.append(el('div', 'gs-quests-count', `${stepsDone}/${stepsAll} steps`), x);
    const head = el('div', 'gs-quests-head');
    head.append(el('div', 'gs-quests-title', 'Quest Log'), right);

    const list = el('div', 'gs-quests-list quest-chains-container');
    list.dataset.scroll = 'quests';
    for (const q of views) list.append(questNode(q, !!cur && cur.id === q.id));
    root.replaceChildren(head, list);
    list.scrollTop = top;
  }
  // A redraw keeps the focus on the same target.
  function redraw() {
    draw();
    nav.restore();
  }

  // One quest: its progress and title, the current step, and the finished steps.
  function questNode(q, mine) {
    const chain = el('div', 'quest-chain');
    const item = el('div', `quest-item ${q.done ? 'completed-chain' : 'active'}${mine ? ' quest-mine' : ''}`);

    const progress = el('div', 'quest-progress');
    const dots = el('div', 'quest-progress-dots');
    for (let i = 0; i < q.total; i++) {
      const cls = i < q.at ? ' completed' : i === q.at ? ' active' : '';
      dots.append(el('div', `quest-progress-dot${cls}`));
    }
    progress.append(el('div', 'quest-progress-count', `${q.at}/${q.total}`), dots);

    const content = el('div', 'quest-content');
    const row = el('div', 'quest-title-row');
    row.append(el('div', 'quest-title', q.name));
    row.append(q.done ? el('div', 'quest-badge completed', '✓ Done') : el('div', 'quest-badge active', 'Active'));
    content.append(row, el('div', 'quest-desc', q.done ? 'All steps completed!' : fill(q.text, pad)));
    item.append(progress, content);

    const isOpen = opened.has(q.id);
    chain.append(item);
    if (q.at > 0) {
      const btn = el('button', `quest-history-btn${isOpen ? ' expanded' : ''}`,
        `${isOpen ? '▲' : '▼'} ${q.at} step${q.at === 1 ? '' : 's'}`);
      btn.type = 'button';
      btn.dataset.nav = `quest-${q.id}`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (isOpen) opened.delete(q.id); else opened.add(q.id);
        redraw();
      });
      const actions = el('div', 'quest-actions');
      actions.append(btn);
      item.append(actions);

      const history = el('div', `quest-history${isOpen ? ' show' : ''}`);
      for (let i = 0; i < q.at; i++) {
        const line = el('div', 'quest-history-item');
        line.append(el('span', 'quest-history-title', `Step ${i + 1}: ${q.steps[i]}`), el('span', 'quest-history-status', '✓ Completed'));
        history.append(line);
      }
      chain.append(history);
    }
    return chain;
  }

  return {
    // padNow: the controller is in use (control names read as its buttons). fromSettings: where the X leads, for its label.
    open(padNow = false, fromSettings = true) {
      pad = !!padNow;
      back = fromSettings ? 'Back to settings' : 'Back to the game';
      isOpen = true;
      root.style.display = 'flex';
      draw();
      nav.focus('quests-close');
    },
    close() {
      isOpen = false;
      root.style.display = 'none';
      nav.clear();
    },
    setDevice(on) {
      if (!!on === pad) return;
      pad = !!on;
      if (isOpen) redraw();
    },
    get nav() { return nav; },
    get isOn() { return isOpen; }
  };
}
