// world.js: the whole game state and its fixed step. No rendering, audio, DOM or Math.random in sim/. The full
// contract (state, events, who owns what) is docs/game-black-king-contracts.md.
import { v } from './vec.js';
import { createRng } from './rng.js';
import { TUNING } from '../data/tuning.js';
import { WEAPONS } from '../data/weapons.js';
import { updatePlayer } from './player.js';
import { updateCombat } from './combat.js';
import { updateAvenge } from './avenge.js';
import { updateAbuse } from './abuse.js';
import { updateStatus } from './statusEffects.js';
import { updateRage } from './rage.js';
import { updateTaunt } from './taunt.js';
import { updateEnemies } from './enemies/index.js';
import { updateSquad } from './squad.js';
import { updateProjectiles } from './projectiles.js';
import { updateMotifs } from './motifs/index.js';
import { updateWaves } from './waves.js';
import { applyScenario } from './scenarios.js';
import { createField, updateField } from './field.js';
import { createSylladex, updateSylladex } from './sylladex.js';
import { createGrist, updateGrist } from './grist.js';

export const DT = 1 / 60;

export function emptyInput() {
  // move: x right, y forward, -1..1. look: camera forward (world). pressed: true only on the step a button goes down.
  // blade: the blade stick in blade mode (Raucous Ritardando), x right, y up, -1..1; zero outside it.
  return { move: { x: 0, y: 0 }, look: v(0, 0, -1), pressed: {}, held: {}, blade: { x: 0, y: 0 } };
}

function createPlayer() {
  return {
    kind: 'player', id: 0, pos: v(), vel: v(), up: v(0, 1, 0), facing: v(0, 0, -1),
    hp: TUNING.player.hp, maxHp: TUNING.player.hp,
    grounded: true, safePos: v(), state: 'free', stateTime: 0, weapon: 'whip', attack: null,
    buffer: null, lockId: null,
    invuln: 0, blockTime: 0, counter: 0, rage: 0, invincible: false, idleTime: 0,
    rageFading: false, anthem: 0, flying: false,
    abuse: null, lastAbuse: {}, softLand: 0, dodgeTime: 0, dodgeRecover: 0, dodgeUntil: -1,
    canFly: false, instantSwap: null, motifDamage: 1, motifTaken: 1, rageMode: false, evading: [], evaded: [], safeFall: false,
    tetherId: null, guard: 1, stance: null, guardDown: false, flow: 0, stick: null,
    targetId: null, lasso: null, healed: 0, taunt: null, tauntAt: -1, lastTaunts: [],
  };
}

// motifDurations: track length in seconds per fraymotif id, from the page. The sim only reads it.
// weapon: the one she holds from the start (an unknown id gives the whip).
// freeDodge: a dodge takes no Rage (debug mode).
export function createWorld({ seed = 1, scenario = 'sandbox', motifDurations = {}, weapon = 'whip', grist = {}, freeDodge = false } = {}) {
  const world = {
    time: 0, tick: 0, seed, rng: createRng(seed), nextId: 1, player: createPlayer(),
    enemies: [], projectiles: [], startEvents: [],
    motif: null, motifDurations: { ...motifDurations }, wave: null, hitstop: 0,
    timeScale: 1, enemyTimeScale: 1, events: [], stats: { damage: 0, abuses: 0, kills: 0 },
    debug: { god: false, freezeAI: false, freeDodge }, scenario, field: createField(), sylladex: createSylladex(seed),
    grist: createGrist(grist, seed),
  };
  world.player.weapon = WEAPONS[weapon] ? weapon : 'whip';
  applyScenario(world, scenario);
  world.startEvents = world.events.splice(0);
  return world;
}

// One fixed step. The caller reads world.events afterwards; the next step clears them.
export function step(world, input) {
  world.events.length = 0;
  // The scenario's own events (the first waveStart) are delivered with the first step.
  if (world.startEvents.length) world.events.push(...world.startEvents.splice(0));
  world.tick++;
  if (world.hitstop > 0) {
    // Buttons pressed during hit-stop must not be lost.
    world.hitstop = Math.max(0, world.hitstop - DT);
    bufferPress(world, input, 0);   // the wait does not count: a click right as a blow lands goes on with the string
    holdPresses(world, input);
    return world;
  }
  input = withHeldPresses(world, input);
  const dt = DT * world.timeScale;
  const enemyDt = dt * world.enemyTimeScale;
  world.time += dt;
  bufferPress(world, input);
  updateField(world, dt);
  updateMotifs(world, input, dt);
  updateRage(world, input, dt);
  updateTaunt(world, input, dt);
  updateAvenge(world, input, dt);
  updateAbuse(world, input, dt);
  updateStatus(world, dt);
  updateCombat(world, input, dt);
  updatePlayer(world, input, dt);
  updateSquad(world, enemyDt);
  updateEnemies(world, enemyDt);
  updateProjectiles(world, enemyDt);
  updateWaves(world, dt);
  updateSylladex(world, input, dt);
  updateGrist(world, dt);
  return world;
}

// Hit-stop: attack, jump and abuse presses wait in the buffer below. Every other press (weapon swaps, block, gravity,
// lock, fraymotifs...) is kept here and handed over on the first step after it.
const BUFFERED = ['light', 'heavy', 'abuse', 'jump'];
function holdPresses(world, input) {
  for (const [button, value] of Object.entries(input.pressed)) {
    if (value && !BUFFERED.includes(button)) (world.heldPresses ||= {})[button] = value;
  }
}
function withHeldPresses(world, input) {
  if (!world.heldPresses) return input;
  const pressed = { ...world.heldPresses };
  for (const [button, value] of Object.entries(input.pressed)) if (value) pressed[button] = value;
  world.heldPresses = null;
  return { ...input, pressed };
}

// The last attack, jump or abuse press waits up to TUNING.input.buffer seconds for the player to be free.
function bufferPress(world, input, dt = DT) {
  const p = world.player;
  if (p.buffer && (p.buffer.age += dt) > TUNING.input.buffer) p.buffer = null;
  for (const button of BUFFERED) {
    if (input.pressed[button]) p.buffer = { button, age: 0, back: input.move.y < -0.5 };
  }
}
