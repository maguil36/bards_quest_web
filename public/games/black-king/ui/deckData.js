// deckData.js: the strife deck's facts, all derived from data/weapons, data/links.js and data/combos.js. Pure: no DOM,
// so Node tests read it. Nothing here is a number typed by hand, except the one-line purposes and the speed cut-offs.
import { WEAPONS, WEAPON_ORDER, weaponPower } from '../data/weapons.js';
import { LINKS, OPENINGS, LINK } from '../data/links.js';
import { COMBOS, combosFor } from '../data/combos.js';
import { fill } from '../input/bindings.js';

export const WEAPON_NAMES = {
  whip: 'Whip', polearm: 'Polearm', dualKnife: 'Dual Knife', rpg: 'RPG', bow: 'Bow', ballAndChain: 'Ball & Chain', axe: 'Axe'
};
// The kind word printed on the card, and the kind picture in its window (public/images/rage, as the Switch game uses).
export const KIND_LABEL = {
  whip: 'whip', polearm: 'polearm', dualKnife: 'knife', rpg: 'rpg', bow: 'bow', ballAndChain: 'ballandchain', axe: 'axe'
};
export const KIND_ICON = {
  whip: 'Whipkind.webp', polearm: 'Polearmkind.webp', dualKnife: 'Knifekind.webp', rpg: 'Rpgkind.webp',
  bow: 'Bowkind.webp', ballAndChain: 'Ballandchainkind.webp', axe: 'Axekind.webp'
};
// The short caption under each HUD card (the card's own kind word is too small to read at HUD size).
export const DECK_CAPTION = {
  whip: 'whip', polearm: 'pole', dualKnife: 'knife', rpg: 'rpg', bow: 'bow', ballAndChain: 'chain', axe: 'axe'
};
// One plain sentence per weapon, from the comments in data/weapons/*.js.
export const PURPOSE = {
  whip: 'Controls one enemy and finishes none: it leaves them broken, and your Abuse reaches 7 m with it. Lashes on the beat hit harder and harder.',
  polearm: 'Long sweeps through everything in reach. The only weapon that hits a crowd, and no use against a rook or a bishop.',
  dualKnife: 'The fastest weapon, with the longest strings of cuts, on one enemy at arm\u2019s length.',
  rpg: 'Loud and wild, six rockets. The blast hurts the nearest enemy and throws the rest; whoever lives is confused and hits its own side.',
  bow: 'Precise arrows at one small target, twelve of them, and no more. They stay where they hit, or drop from the dead: {abuse} picks them up again.',
  ballAndChain: 'Works only by charging. Spin the ball, release to throw it, and let the momentum carry into the next.',
  axe: 'The feller. Splits a shield and whoever is behind it in one blow. Every enemy or shield it cuts down speeds up the next swing, and the third notch brings down anything.'
};

// Speed cut-offs for the first light attack's length, in seconds.
const FAST_BELOW = 0.5, MEDIUM_BELOW = 0.8;

export const ids = () => WEAPON_ORDER.slice();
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
export function moveName(weapon, key) {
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
  return Math.max(...moveList(weapon).map(([, m]) => m.reach));
}

// A thrown axe (toss) goes through a few, but the weapon still fights one at a time.
export const targetsOf = (weapon) => (moveList(weapon).some(([, m]) => (m.targets || 1) > 1 && !m.toss) ? 'Everyone in reach' : 'One');

// How the weapon's attacks are made: Click, or Hold and release when a light or heavy attack charges.
export function attackOf(weapon) {
  const word = (m) => (m.charge ? 'Hold and release' : 'Click');
  const light = word(WEAPONS[weapon].moves.L1), heavy = word(WEAPONS[weapon].moves.H1);
  return light === heavy ? light : `Light: ${light.toLowerCase()}. Heavy: ${heavy.toLowerCase()}.`;
}

// The openings this weapon's moves leave, as labels, once each.
export function opensOf(weapon) {
  const seen = [];
  for (const [, m] of moveList(weapon)) if (m.opens && !seen.includes(m.opens)) seen.push(m.opens);
  return seen.map((o) => OPENINGS[o].label);
}

// The openings this weapon cashes, with the Link's name for each.
export function linksFrom(weapon) {
  return Object.entries(LINKS[weapon] || {}).map(([o, name]) => ({ opening: OPENINGS[o].label, name }));
}

// Everything the HOLDING column shows for one weapon.
export function weaponFacts(weapon) {
  const speed = speedOf(weapon);
  return {
    id: weapon,
    name: WEAPON_NAMES[weapon],
    kind: KIND_LABEL[weapon],
    purpose: fill(PURPOSE[weapon]),
    speed: speed.text,
    reach: `${reachOf(weapon).toFixed(1)} m`,
    targets: targetsOf(weapon),
    attack: attackOf(weapon),
    opens: opensOf(weapon),
    linksFrom: linksFrom(weapon)
  };
}

// Damage of a combo's last move: the hits times the damage, or the shot's damage (with the blast noted), and the
// range up to the charge's top factor when it charges. A string such as "25 (blast 60)", "16 to 48".
// Every number shown is times the weapon's base and `power` first (weaponPower), then the charge factor, and rounded once when shown.
export function comboDamage(combo) {
  const w = WEAPONS[combo.weapon];
  const m = w.moves[combo.move];
  const power = weaponPower(combo.weapon);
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
  const main = high !== low ? `${low} to ${high}` : `${low}`;
  // A thrown axe hits again on its way back (toss.back): that damage, at the same factor, after a plus.
  if (!m.toss || !m.toss.back) return main;
  const back = m.toss.back * power;
  const backLow = Math.round(back), backHigh = Math.round(back * mult);
  return `${main} + ${backHigh !== backLow ? `${backLow} to ${backHigh}` : backLow}`;
}

// Combos of a weapon, ready to draw: name, input tokens, text, damage.
export function comboRows(weapon) {
  return combosFor(weapon).map((c) => ({
    id: c.id, name: c.name, inputs: c.inputs.slice(), text: c.text, damage: comboDamage(c)
  }));
}

// LINKS tab: for an opening, the moves that cause it and the weapons that cash it.
export function openingCauses(opening) {
  const out = [];
  for (const w of WEAPON_ORDER) {
    for (const [key, m] of moveList(w)) if (m.opens === opening) out.push({ weapon: w, name: moveName(w, key) });
  }
  return out;
}
export const LINK_TIME = LINK.time;
export const LINK_EXPLAINER = `A Link: leave an opening with one weapon, swap within ${LINK.time} seconds, and hit with another.`;

// Combo name by id, for the HUD callout.
export const COMBO_NAMES = Object.fromEntries(COMBOS.map((c) => [c.id, c.name]));
