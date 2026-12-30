// pageData.js: what the pages of the window say (ui/window.js, ui/pages/).
// Pure: no DOM, so Node tests read it. Every number comes from data/, read when it is asked for.
// '{abuse}' and the like become the player's own keys (input/bindings.js fill) when drawn.
import { TUNING } from '../data/tuning.js';
import { FRAYMOTIFS, RITARDANDO, EXTEND } from '../data/fraymotifs.js';
import { LINK } from '../data/links.js';
import { AMMO } from '../data/ranged.js';
import { WAVES } from '../data/waves.js';
import { WEAPON_ORDER } from '../data/weapons.js';
import { rageFor } from '../sim/rage.js';
import { ammoOf } from '../sim/ammo.js';

// The pages in tab order (keys 1 to 6): the Switch game's six. The quests are a page of their own (ui/questPanel.js).
// `about` is the line under her name while the page shows.
export const PAGES = [
  { id: 'stats', tab: 'Stats', about: 'How she is doing, and what each number means.' },
  { id: 'strife', tab: 'Strife Options', about: 'The six things she can do in a strife.' },
  { id: 'fraymotifs', tab: 'Fraymotifs', about: 'Fill Anthem, play one, do its task in time.' },
  { id: 'sylladex', tab: 'Sylladex', about: 'What she carries right now. Use it in the fight itself.' },
  { id: 'portfolio', tab: 'Strife Portfolio', about: 'Pick a weapon to see its combos.' },
  { id: 'grist', tab: 'Grist', about: 'Her grist cache. Not used in this fight.' }
];

const pct = (x) => `${Math.round(x * 100)}%`;
const times = (x) => `x${Math.floor(x * 10 + 1e-6) / 10}`;
const thousands = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

// STATS: the numbers now.
export function statNow(world) {
  const p = world.player, r = TUNING.rage;
  return [
    ['Damage', times(rageFor(p, r.damageMax) * (p.motifDamage || 1))],
    ['Attack speed', times(rageFor(p, r.attackSpeedMax))],
    ['Rage', `${Math.floor(p.rage || 0)} / ${r.max}`],
    ['Anthem', pct((p.anthem || 0) / 100)],
    ['Guard', pct(p.guard == null ? 1 : p.guard)],
    ['Timing', `${p.flow || 0} / ${TUNING.flow.max}`]
  ];
}
// The wave box under her picture.
export function waveNow(world) {
  const n = (world.wave && world.wave.n) || 0;
  const left = (world.enemies || []).filter((e) => e.state !== 'dead' && e.hp > 0).length;
  return {
    title: n ? `Wave ${n} of ${WAVES.length}` : 'Skaia',
    text: left ? `${left} left on the field` : 'Nobody left on the field',
  };
}
// What the numbers mean.
export function statTexts() {
  const { rage: r, flow: f, parry: g, abuse: a } = TUNING;
  return [
    ['Health',
      `Each Abuse gives back ${a.heal}. Between waves, hold {abuse} to turn Rage into health: a full bar restores ${pct(r.healPerRage)}.`],
    ['Rage',
      `Makes her hit up to x${r.damageMax} as hard and x${r.attackSpeedMax} as fast. Abuses and Links fill it, but a calm enemy gives only ${pct(r.calm)}: antagonize it first. After ${r.idleBefore} s without a hit it drains, so use it. The RPG gets nothing from it.`],
    ['Spending Rage',
      `Sprinting takes ${TUNING.ninja.rage} a second, and without Rage she cannot sprint. {invincible} makes her untouchable for ${r.invincibleDrain} Rage a second. {extend} gives a fraymotif ${EXTEND.countdown} s more for ${EXTEND.cost}. Annihilate takes ${RITARDANDO.bladeCost} a press.`],
    ['Anthem',
      `Fills with the damage she deals. ${thousands(TUNING.anthem.full)} fills it, and that plays one fraymotif.`],
    ['Guard',
      `A block that comes too early wears it: ${pct(g.block)}, or ${pct(g.big)} from a rook or a bishop. Empty, it breaks and she reels.`],
    ['Timing',
      `Press the next attack as a blow lands. Each clean one adds ${pct(f.damage)} damage, ${f.max} at most. Mashing makes the next blow late and weak.`]
  ];
}

// STRIFE OPTIONS: the Switch game's six for Alexis, in its order: the keys, and what they do.
// id is also the picture's name.
const AVENGE = {
  keys: 'Toward the attacker + {light}',
  text: () => `Move toward an attacker and press {light} as it glints red. On time it parries: a pawn goes straight into an Abuse, a shot flies back, a rook takes x${TUNING.avenge.counterFactor}. Too early only blocks, and wears the guard.`
};
export function strifeOptions() {
  const a = TUNING.abuse, t = TUNING.antagonize;
  return [
    { id: 'aggrieve', name: 'Aggrieve', keys: '{light} and {heavy}',
      text: 'Light and heavy attack. They chain into combos, different for every weapon: see the Strife Portfolio. Press the next one as the blow lands, not before.' },
    { id: 'alternate', name: 'Alternate', keys: '1 to 7, or the wheel', pad: 'LT',
      text: `Swap weapon, also in the middle of a combo. One with no ammo is locked, and so is a thrown axe: until it is back she has her bare hands. Hit an enemy that another weapon left open within ${LINK.time} s and it is a Link: x${LINK.damage} damage, and Rage.` },
    { id: 'antagonize', name: 'Antagonize', keys: '{antagonize}',
      text: `Taunt one enemy until it loses its temper. It hits x${t.damage} as hard, but fighting it fills Rage ${Math.round(1 / TUNING.rage.calm)} times as fast.` },
    { id: 'abuse', name: 'Abuse', keys: '{abuse}',
      text: `Finish off an enemy with a purple outline (${pct(a.brokenAt)} health or less), then mash {light} and {heavy}: more Rage, and a bigger OVERKILL. Between waves, hold it to heal.` },
    { id: 'avenge', name: 'Avenge', keys: AVENGE.keys, text: AVENGE.text() },
    { id: 'anthem', name: 'Anthem', keys: 'Hold {anthem}, then 1 to 5',
      pad: 'Hold {anthem}, then A, B, X, Y or RB',
      text: 'Play a fraymotif. It takes a full Anthem bar, and the damage she deals fills it.' }
  ];
}

// FRAYMOTIFS, in the order of keys 1 to 5: what the controls do meanwhile, the task,
// and what doing it brings.
export function fraymotifTexts() {
  const F = FRAYMOTIFS;
  const ff = F['fury-fugue'], tt = F['tempest-tonic'], vv = F['vengeful-vibrato'];
  const rr = F['raucous-ritardando'], dc = F['discordant-crescendo'];
  return [
    { id: 'fury-fugue',
      text: `Everyone near her loses their temper, and Rage fills by itself. Abuse ${ff.goal} of them, and the next {abuse} takes everyone within ${ff.radius} m at once.` },
    { id: 'tempest-tonic',
      text: `{avenge} dodges, also in the middle of a swing, and whoever misses her is open to a counter. Dodge at the last moment in the last ${tt.lastWindow} seconds, and time slows down for ${tt.endingTime} seconds. Not for her.` },
    { id: 'vengeful-vibrato',
      text: `Nothing hurts her, and a pawn whose blow she blocks is Abused on the spot. Block ${vv.goal} damage, and the next {abuse} swings its victim round through the others.` },
    { id: 'raucous-ritardando',
      text: `Tap {abuse} for one cut, or hold it and time almost stops: the mouse (right stick) turns the line, and a swing across cuts. {light} cuts along it, {heavy} straight down. It takes ${RITARDANDO.bladeCost} Rage, and ${RITARDANDO.bladeDrain} a second. Pawns fall apart at once, rooks and bishops at ${pct(TUNING.abuse.brokenAt)} health. Deal ${rr.goal} damage, and the next one is one slash through everyone within ${RITARDANDO.slashRange} m.` },
    { id: 'discordant-crescendo',
      text: `She flies, and weapons swap in no time. Deal ${dc.perWeapon} damage with each of the ${WEAPON_ORDER.length} weapons, and when the music ends she gets Rage Mode for ${dc.rageTime} seconds: x${dc.rageDamage} damage dealt, ${pct(dc.rageTaken)} taken.` }
  ];
}

// STRIFE PORTFOLIO: what can run out.
export function ammoItems(world) {
  const has = (id) => ({ now: ammoOf(world.player, id), max: AMMO[id] });
  return [
    { id: 'bow', name: 'Arrows', ...has('bow'),
      text: 'They stay where they land. {abuse} takes them back, and nothing else does.' },
    { id: 'rpg', name: 'Rockets', ...has('rpg'), text: 'Full again at the start of every wave.' }
  ];
}
// What each weapon does to a raised shield (sim/shield.js).
export const SHIELD_TEXT = {
  whip: 'Lashes do nothing. Six combos tear it off, Come Here first',
  polearm: '12 light hits or 6 heavy. Pole Vault breaks it',
  dualKnife: 'Nothing, except Fan Dance, which breaks it',
  rpg: '2 rockets, or one Danger Close',
  bow: '12 arrows, or one Point Blank',
  ballAndChain: '2 throws',
  axe: 'One blow splits it and goes on into the body',
  hand: 'Blows do nothing. Give Me That tears it off'
};
