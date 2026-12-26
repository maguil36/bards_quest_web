// statusEffects.js: timed effects on an actor (her or an enemy). actor.status is a list of
// { id, left, ...numbers }. Applying an id that is already active refreshes it; it never stacks.
// statusFactor multiplies one kind of number across the active effects (speed, damage).
// Events: status { actorId, id, on }.

const find = (actor, id) => (actor.status || []).find((s) => s.id === id) || null;

export function applyStatus(world, actor, { id, duration, ...numbers }) {
  if (!actor.status) actor.status = [];
  const cur = find(actor, id);
  if (cur) {
    cur.left = duration;
    Object.assign(cur, numbers);
    return cur;
  }
  const s = { id, left: duration, ...numbers };
  actor.status.push(s);
  world.events.push({ type: 'status', time: world.time, actorId: actor.id, id, on: true });
  return s;
}

export function hasStatus(actor, id) {
  return !!find(actor, id);
}

// Counts down every active effect on her and on the enemies. Expired effects are removed with an off event.
export function updateStatus(world, dt) {
  const actors = [world.player, ...world.enemies];
  for (const a of actors) {
    if (!a.status || !a.status.length) continue;
    for (let i = a.status.length - 1; i >= 0; i--) {
      const s = a.status[i];
      s.left -= dt;
      if (s.left > 0) continue;
      a.status.splice(i, 1);
      world.events.push({ type: 'status', time: world.time, actorId: a.id, id: s.id, on: false });
    }
  }
}

// Product of `key` over the active effects that set it. 1 when none do.
export function statusFactor(actor, key) {
  let f = 1;
  for (const s of actor.status || []) if (typeof s[key] === 'number') f *= s[key];
  return f;
}
