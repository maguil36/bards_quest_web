// deckData.js: the strife deck's facts, all derived from data/weapons, data/links.js and data/combos.js. Pure: no
// DOM, so Node tests read it. Nothing here is a number typed by hand, except the one-line purposes and the speed
// cut-offs.
import { WEAPONS, WEAPON_ORDER, HAND, weaponPower } from '../data/weapons.js';
import { LINKS, OPENINGS, LINK } from '../data/links.js';
import { COMBOS, combosFor } from '../data/combos.js';
import { TUNING } from '../data/tuning.js';
import { MOVES, BLAST } from '../data/ranged.js';

// The cards of the portfolio, in the order of keys 1 to 8. The last one is there only while a weapon is missing (sim/hands.js).
export const CARDS = [...WEAPON_ORDER, HAND];
export const WEAPON_NAMES = {
  whip: 'Whip', polearm: 'Polearm', dualKnife: 'Dual Knife', rpg: 'RPG', bow: 'Bow', ballAndChain: 'Ball & Chain', axe: 'Axe', hand: 'Bare Hands'
};
// The kind word printed on the card, and the kind picture in its window (public/images/rage, as the Switch game uses).
export const KIND_LABEL = {
  whip: 'whip', polearm: 'polearm', dualKnife: 'knife', rpg: 'rpg', bow: 'bow', ballAndChain: 'ballandchain', axe: 'axe', hand: 'hand'
};
export const KIND_ICON = {
  whip: 'Whipkind.webp', polearm: 'Polearmkind.webp', dualKnife: 'Knifekind.webp', rpg: 'Rpgkind.webp',
  bow: 'Bowkind.webp', ballAndChain: 'Ballandchainkind.webp', axe: 'Axekind.webp', hand: 'Fistkind.webp'
};
// The picture of the weapon itself (public/images/rage/weapons). The comic page's rage sprite uses the same names.
export const artOf = (weapon) => (weapon === HAND ? 'fist' : weapon);
// One plain sentence per weapon, from the comments in data/weapons/*.js.
export const PURPOSE = {
  whip: 'Controls one enemy at a time: pulls it in, drags it along, takes its weapon. It breaks them earliest of all, and your Abuse reaches 7 m with it.',
  polearm: 'Long sweeps through everything in reach. The only weapon that hits a crowd, and no use against a rook or a bishop.',
  dualKnife: 'The fastest weapon, with the longest strings of cuts, on one enemy at arm\u2019s length. It lifts nobody, but whoever is in the air already stays up there for as long as you keep cutting.',
  rpg: 'Loud and wild, six rockets, and every combo spends them. The blast hurts the nearest enemy and throws the rest; whoever lives is confused and hits its own side.',
  bow: 'Precise arrows at one small target, twelve of them, and no more. Every combo is a shot. They stay where they hit, or drop from the dead: {abuse} picks them up again.',
  ballAndChain: 'Works only by charging. Spin the ball, release to throw it, and let the momentum carry into the next. Fully charged, it is the one thing that can knock out an enemy that is not broken yet. In zero gravity it drags you forward and down.',
  axe: 'Slow, short, and the hardest hits there are. Splits a shield and whoever is behind it in one blow. Every combo wounds: the legs (slow), the arms (weak blows) or the armour (every weapon hurts it more), and all three bring down anything. Hold {heavy} to throw it, {abuse} to take it back.',
  hand: 'What is left when the axe is in somebody, or the arrows and rockets are gone. Quick and weak, on one enemy at arm\u2019s length, and a poor guard. She has her weapon back in hand the moment there is something to hold.'
};

// Speed cut-offs for the first light attack's length, in seconds.
const FAST_BELOW = 0.5, MEDIUM_BELOW = 0.8;

const moveList = (w) => Object.entries(WEAPONS[w].moves);
const total = (m) => m.startup + m.active + m.recovery;

// The line a move gets when it has no combo name.
const MOVE_WORD = (key) => {
  if (key === 'LA') return 'Launcher';
  if (key === 'SW') return 'Swap';
  if (key[0] === 'A') return 'Air';
  if (key[0] === 'L') return 'Light';
  if (key[0] === 'H') return 'Heavy';
  return key;
};

// Named combos carry their own name; a plain move gets its weapon and a word for its key.
function moveName(weapon, key) {
  const m = WEAPONS[weapon].moves[key];
  const combo = m && m.combo && COMBOS.find((c) => c.id === m.combo);
  return combo ? combo.name : MOVE_WORD(key);
}

// The speed label and its seconds, from the first light attack.
export function speedOf(weapon) {
  const wp = WEAPONS[weapon];
  const first = wp.moves.L1;
  const secs = total(first);
  const word = secs < FAST_BELOW ? 'Fast' : secs < MEDIUM_BELOW ? 'Medium' : 'Slow';
  if (first.charge) {
    const { min, full } = first.charge;
    return { word, text: `${word}, charges: ${min} s to a hit, ${full} s to full` };
  }
  return { word, text: `${word}, ${secs.toFixed(2)} s a swing` };
}

export function reachOf(weapon) {
  return Math.max(...moveList(weapon).filter(([, m]) => !m.throw).map(([, m]) => m.reach));   // a thrown weapon is not reach
}

// The openings this weapon cashes, with the Link's name for each.
export function linksFrom(weapon) {
  return Object.entries(LINKS[weapon] || {}).map(([o, name]) => ({ opening: OPENINGS[o].label, name }));
}

// Damage of a combo's last move: the hits times the damage, or the shot's damage (with the blast
// noted), and the range up to the charge's top factor when it charges. A string such as
// "25 (blast 60)", "16 to 48".
// Every number shown is times the weapon's base and `power` first (weaponPower), then the charge
// factor, and rounded once when shown.
export function comboDamage(combo) {
  const by = combo.by || combo.weapon;
  const m = WEAPONS[by].moves[combo.move];
  const power = weaponPower(by);
  const mult = m.charge ? m.charge.mult : 1;
  if (m.shot) {
    const s = m.shot;
    const low = Math.round(s.damage * power);
    const top = Math.round(s.damage * power * mult);
    const base = top !== low ? `${low} to ${top}` : `${low}`;
    return s.blast ? `${base} (blast ${Math.round(s.blast.damage * power)})` : base;
  }
  const hits = m.hits || 1;
  const exact = m.damage * hits * power;
  const low = Math.round(exact);
  const high = Math.round(exact * mult);
  return high !== low ? `${low} to ${high}` : `${low}`;
}

// What a combo does to the one it hits besides damage, as { label, text }: what its last move inflicts (the damage above is
// the last move's too). Every number comes from the tables the fight reads.
const seconds = (s) => `${+s.toFixed(2)}\u00a0s`;
const percent = (x) => `${Math.round(Math.abs(x - 1) * 100)}%`;
export function comboConditions(combo) {
  const m = WEAPONS[combo.by || combo.weapon].moves[combo.move], W = TUNING.wounds, out = [];
  const add = (label, text) => out.push({ label, text });
  if (m.daze) add('Stun', `${seconds(m.daze)}, or ${seconds(m.daze * MOVES.dazeFactor.rook)} on a rook or a bishop`);
  if (m.shot?.blast || m.fuse) add('Confusion', `hits its own side for ${seconds(BLAST.confuse)}, or ${seconds(BLAST.confuseBig)} for a rook or a bishop`);
  if (m.wound === 'legs') add('Speed down', `${percent(W.legs.speed)} slower, no leaps or charges, for ${seconds(W.time)}`);
  if (m.wound === 'arms') add('Attack down', `its blows do ${percent(W.arms.damage)} less, for ${seconds(W.time)}`);
  if (m.wound === 'armor') add('Defense down', `takes ${percent(W.armor.taken)} more from every weapon, for ${seconds(W.time)}`);
  if (m.nail) add('Wounds', `every one it has starts over, for ${seconds(W.time)}`);
  if (m.disarm) add('Disarmed', 'has to run and fetch its weapon. Not a rook');
  if (m.tow) add('Leashed', `comes along on the whip for up to ${seconds(m.tow)}. Not a rook`);
  return out;
}
// The conditions a weapon has at all, for its box.
export const weaponConditions = (weapon) => [...new Set(combosFor(weapon).flatMap((c) => comboConditions(c).map((x) => x.label)))];

// Combos of a weapon, ready to draw: name, input tokens, text, damage, conditions.
export function comboRows(weapon) {
  return combosFor(weapon).map((c) => ({
    id: c.id, name: c.name, inputs: c.inputs.slice(), text: c.text, damage: comboDamage(c), conditions: comboConditions(c)
  }));
}

// LINKS tab: for an opening, the moves that cause it and the weapons that cash it.
export function openingCauses(opening) {
  const out = [];
  for (const w of CARDS) {
    const moves = moveList(w).filter(([, m]) => m.opens === opening), named = moves.filter(([, m]) => m.combo);
    // a move on the way to a combo has no name of its own: it is listed only when nothing else does it
    for (const [key] of named.length ? named : moves) out.push({ weapon: w, name: moveName(w, key) });
  }
  return out;
}
export const LINK_EXPLAINER = `A Link: leave an opening with one weapon, swap within ${LINK.time} seconds, and hit with another.`;

// Combo name by id, for the HUD callout.
export const COMBO_NAMES = Object.fromEntries(COMBOS.map((c) => [c.id, c.name]));
