// index.js: the fraymotif registry and the shared flow. Each built motif is one module in this folder. Timing: a
// motif starts on motif1..5 when Anthem is full, counts down, may enter an ending, and ends once. With its goal met it is
// armed for the last FINALE seconds, and only then can its last deed begin the ending. Module interface
// and events: docs/game-black-king-contracts.md (Fraymotifs).
import { FRAYMOTIFS, EXTEND, DEFAULT_DURATION, FINALE } from '../../data/fraymotifs.js';
import { spendRage } from '../rage.js';
import tempestTonic from './tempest-tonic.js';
import raucousRitardando from './raucous-ritardando.js';
import furyFugue from './fury-fugue.js';
import vengefulVibrato from './vengeful-vibrato.js';
import discordantCrescendo from './discordant-crescendo.js';
import { setRegistry, arm, disarm, beginEnding, endMotif } from './flow.js';
import { emit } from '../common.js';
import { handsFull, refuse } from '../hands.js';

// Built motifs only. An id missing here does nothing when pressed and does not spend Anthem.
export const MOTIFS = {
  'tempest-tonic': tempestTonic,
  'raucous-ritardando': raucousRitardando,
  'fury-fugue': furyFugue,
  'vengeful-vibrato': vengefulVibrato,
  'discordant-crescendo': discordantCrescendo,
};
setRegistry(MOTIFS);
export { arm, beginEnding, endMotif };

// Seconds until the finale, 0 in it.
export const finaleIn = (m) => Math.max(0, m.duration - m.time - FINALE);

const ANTHEM_FULL = 100;
const EPS = 1e-6;
const MOTIF_IDS = Object.keys(FRAYMOTIFS);

// Countdown length: the data's number if it has one, else the track length the page reports, else the default.
function countdownFor(world, id) {
  const fixed = FRAYMOTIFS[id].duration;
  if (typeof fixed === 'number') return fixed;
  const track = world.motifDurations && world.motifDurations[id];
  return typeof track === 'number' && track > 0 ? track : DEFAULT_DURATION;
}

// Some motifs run on Rage: without a little of it they cannot start.
export const lacksRage = (p, id) => (p.rage || 0) < (FRAYMOTIFS[id].rage || 0);
// Some are played with her weapons: with a card in her hands they cannot either.
export const lacksHands = (world, id) => !!FRAYMOTIFS[id].weapons && handsFull(world);

// Starts a motif. Only with Anthem full, no motif running, a living player and a built motif, and Rage and
// free hands if it needs them. What is refused costs no Anthem.
// Returns true when it starts.
export function startMotif(world, id) {
  const p = world.player;
  if (world.motif || !FRAYMOTIFS[id] || !MOTIFS[id]) return false;
  if (p.state === 'dead' || (world.wave && world.wave.won)) return false;
  if (!(p.anthem >= ANTHEM_FULL - EPS)) return false;
  if (lacksHands(world, id)) { refuse(world, null); return false; }
  if (lacksRage(p, id)) { emit(world, 'noRage', { why: 'motif', id }); return false; }
  const data = FRAYMOTIFS[id];
  p.anthem = 0;
  world.motif = {
    id, time: 0, duration: countdownFor(world, id), progress: 0, goal: data.goal,
    armed: false, ending: false, endingTime: 0, endingDuration: 0, data: {}
  };
  emit(world, 'motifStart', { id });
  const mod = MOTIFS[id];
  if (mod.start) mod.start(world, world.motif);
  return true;
}

// Extend: spends Rage. In the countdown it adds time to the countdown; in the ending it adds time to the ending.
function extendMotif(world, m) {
  if (m.film || world.player.rageMode) return false;   // an ending that plays out by itself has the length it has, and so has Rage Mode
  if (!spendRage(world, EXTEND.cost)) return false;
  const seconds = m.ending ? EXTEND.ending : EXTEND.countdown;
  if (m.ending) {
    m.endingTime += seconds;
    m.endingDuration += seconds;
  } else {
    m.duration += seconds;
  }
  emit(world, 'motifExtend', { id: m.id, seconds });
  return true;
}

function startFromPress(world, input) {
  for (let i = 0; i < MOTIF_IDS.length; i++) {
    if (input.pressed['motif' + (i + 1)]) { startMotif(world, MOTIF_IDS[i]); return; }
  }
}

// Runs once per step, before rage and combat. Order: Extend, then the clock, then the module, then the expiry checks.
export function updateMotifs(world, input, dt) {
  const m = world.motif;
  if (!m) { startFromPress(world, input); return; }
  // Death and a win also end the motif where they happen (combat.js, waves.js). This is a safety net.
  if (world.player.state === 'dead' || (world.wave && world.wave.won && !m.film)) { endMotif(world, false); return; }
  const mod = MOTIFS[m.id];
  if (input.pressed.extend) extendMotif(world, m);
  if (m.ending) m.endingTime -= dt;
  else m.time += dt;
  if (mod) {
    if (m.ending) { if (mod.updateEnding) mod.updateEnding(world, m, input, dt); }
    else if (mod.update) mod.update(world, m, input, dt);
  }
  // The finale. An Extend that pushes the end away again closes it.
  if (!m.ending) { if (m.progress >= m.goal && finaleIn(m) <= 0) arm(world); else disarm(world); }
  if (m.ending) {
    if (m.endingTime <= 0) endMotif(world, true);
  } else if (m.time >= m.duration) {
    endMotif(world, false);
  }
}

// Forwards a combat event to the running motif's module and returns its answer. Names and answers: the contracts doc.
export function motifHook(world, name, data) {
  const m = world.motif;
  const mod = m && MOTIFS[m.id];
  return mod && mod.hook ? mod.hook(world, m, name, data) : undefined;
}

// Ends the running motif without success. For restart, where the old world is thrown away and finish must still run.
export function abortMotif(world) {
  endMotif(world, false);
}
