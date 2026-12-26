// flow.js: the steps every fraymotif module calls: arm, disarm, begin the ending, and end the motif.
// Kept apart from index.js so a module can import it without an import cycle. index.js hands over the registry at load.
const emit = (world, type, data) => world.events.push({ type, time: world.time, ...data });

let registry = {};
export function setRegistry(map) { registry = map; }

// Arms the prompt (PERFECT DODGE NOW and so on). motifArmed fires once for each arming, not each step.
export function arm(world) {
  const m = world.motif;
  if (!m || m.armed || m.ending) return false;
  m.armed = true;
  emit(world, 'motifArmed', { id: m.id });
  return true;
}

export function disarm(world) {
  const m = world.motif;
  if (m) m.armed = false;
}

// Starts the ending. It lasts `seconds`, then the motif ends with success. The module's beginEnding runs first.
export function beginEnding(world, seconds) {
  const m = world.motif;
  if (!m || m.ending) return false;
  m.ending = true;
  m.endingTime = seconds;
  m.endingDuration = seconds;
  const mod = registry[m.id];
  if (mod && mod.beginEnding) mod.beginEnding(world, m);
  emit(world, 'motifEnding', { id: m.id });
  return true;
}

// Ends the running motif. It is cleared before finish runs, so finish runs once and nothing can end it twice.
export function endMotif(world, success) {
  const m = world.motif;
  if (!m) return false;
  world.motif = null;
  const mod = registry[m.id];
  if (mod && mod.finish) mod.finish(world, m);
  emit(world, 'motifEnd', { id: m.id, success: !!success });
  return true;
}
