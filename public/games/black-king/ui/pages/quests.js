// quests.js: the Quest Log page, the Switch game's quest log (switch/css/switch-menus.css): a row per quest, its
// steps as dots, the current step, and the finished steps behind a button. The quest that moved last is marked.
import { fill } from '../../input/bindings.js';
import { el } from '../strifeCard.js';

const opened = new Set();   // the quests whose finished steps are open

export function draw(ctx) {
  const views = ctx.quests.view();
  const cur = ctx.quests.current();
  const stepsDone = views.reduce((n, q) => n + q.at, 0);
  const stepsAll = views.reduce((n, q) => n + q.total, 0);

  const root = el('div', 'bk-quests');
  const head = el('div', 'bk-quests-head');
  head.append(el('div', 'bk-quests-title', 'Quest Log'), el('div', 'bk-quests-count', `${stepsDone}/${stepsAll} steps`));
  const list = el('div', 'quest-chains-container');
  list.dataset.scroll = 'quests';
  for (const q of views) list.append(questNode(q, !!cur && cur.id === q.id, ctx));
  root.append(head, list);
  return root;
}

// One quest: its progress and title, the current step, and the finished steps.
function questNode(q, mine, ctx) {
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
  content.append(row, el('div', 'quest-desc', q.done ? 'All steps completed!' : fill(q.text, ctx.pad)));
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
      ctx.redraw();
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
