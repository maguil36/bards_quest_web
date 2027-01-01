// pageData.js: what the pages of the window say (ui/window.js, ui/pages/).
// Pure: no DOM, so Node tests read it. Every number comes from data/, read when it is asked for.
// '{abuse}' and the like become the player's own keys (input/bindings.js fill) when drawn.
import { TUNING } from '../data/tuning.js';
import { FRAYMOTIFS, RITARDANDO, EXTEND, FINALE, COUNTER } from '../data/fraymotifs.js';
import { LINK } from '../data/links.js';
import { AMMO } from '../data/ranged.js';
import { WAVES } from '../data/waves.js';
import { WEAPONS, WEAPON_ORDER } from '../data/weapons.js';
import { rageFor, rageSpeed } from '../sim/rage.js';
import { ammoOf } from '../sim/ammo.js';
import { inKit } from '../data/kit.js';

// The pages in tab order (keys 1 to 6): the Switch game's six. The quests are a page of their own (ui/questPanel.js).
// `about` is the line under her name while the page shows.
export const PAGES = [
  { id: 'stats', tab: 'Stats', about: 'How full each bar is, and what it is for.' },
  { id: 'strife', tab: 'Strife Options', about: 'The six things she can do in a strife.' },
  { id: 'fraymotifs', tab: 'Fraymotifs', about: 'Fill Anthem, play one, do its task in time.' },
  { id: 'sylladex', tab: 'Sylladex', about: 'With a card in her hands she has only her fists.' },
  { id: 'portfolio', tab: 'Strife Portfolio', about: 'Pick a weapon to see its combos.' },
  { id: 'grist', tab: 'Grist', about: 'Break the statues, then walk up to what falls out.' }
];

const pct = (x) => `${Math.round(x * 100)}%`;
const times = (x) => `x${Math.floor(x * 10 + 1e-6) / 10}`;
const thousands = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

// STATS: the five bars, in this order: health, rage, anthem, guard, timing. Each has how full it is (frac, 0 to 1),
// its line, and rows: what fills it, what uses it, what it loses. Numbers come from data/, read when they are asked for.
export function statBars(world) {
  const p = world.player, r = TUNING.rage, g = TUNING.guard, f = TUNING.flow;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const rage = p.rage || 0, flow = p.flow || 0;
  const damage = times(rageFor(p, r.damageMax) * (p.motifDamage || 1));
  const speed = `x${Math.floor(rageSpeed(p, r.attackSpeedMax, p.weapon) * 100 + 1e-6) / 100}`;   // to the hundredth, as the HUD
  const c = WEAPONS[p.weapon].guard.cost, big = Math.min(1, TUNING.parry.big * c / TUNING.parry.block);
  const anthem = (p.anthem || 0) / 100;   // the sim keeps the anthem in percent
  return [
    { id: 'health', name: 'Health', now: `${Math.max(0, Math.round(p.hp))} / ${p.maxHp}`,
      frac: clamp(p.maxHp ? p.hp / p.maxHp : 0), line: 'At 0 she falls, and the wave starts over.',
      rows: [
        { label: 'Fill', key: 'Hold {abuse}', text: `Between waves: a full Rage bar gives back ${pct(r.healPerRage)}` },
        { label: 'Fill', key: '{item}', text: 'Any time: fetch food from the sylladex, and again to eat it' }
      ] },
    { id: 'rage', name: 'Rage', now: `${Math.floor(rage)} / ${r.max}`, frac: clamp(rage / r.max),
      line: `${damage} damage and ${speed} attack speed. Full: x${r.damageMax} and x${r.attackSpeedMax}.`,
      rows: [
        { label: 'Fill', text: `Abuses and Links, x${Math.round(1 / r.calm)} from an antagonized enemy ({antagonize})` },
        { label: 'Use', key: 'Double-tap a direction and hold', padKey: 'Hold RT', text: 'Sprint', cost: `${TUNING.ninja.rage} a second` },
        { label: 'Use', key: '{avenge}', text: 'Dodge, in Tempest Tonic', cost: `${TUNING.dodge.cost}` },
        { label: 'Use', key: '{invincible}', text: 'Nothing can hurt her', cost: `${r.invincibleDrain} a second`, kit: 'invincible' },
        { label: 'Use', key: '{extend}', text: `${EXTEND.countdown} s more for a fraymotif`, cost: `${EXTEND.cost}` },
        { label: 'Use', key: 'Hold {abuse}', text: 'Heal, between waves', cost: `${r.max} for ${pct(r.healPerRage)}` },
        { label: 'Lose', text: `After ${r.idleBefore} s without a hit it drains, ${r.idleDrain} a second` }
      ].filter(inKit) },
    { id: 'anthem', name: 'Anthem', now: pct(anthem), frac: clamp(anthem),
      line: 'Full, it plays one fraymotif.',
      rows: [
        { label: 'Fill', text: `The damage she deals, ${thousands(TUNING.anthem.full)} in all. Not while a fraymotif runs` },
        { label: 'Use', key: 'Hold {anthem}, then 1 to 5', padKey: 'Hold {anthem}, then A, B, X, Y or RB', text: 'Play it', cost: 'all of it' }
      ] },
    { id: 'guard', name: 'Guard', now: pct(p.guard == null ? 1 : p.guard), frac: clamp(p.guard == null ? 1 : p.guard),
      line: 'What her blocks can take. Empty, it breaks and she reels.',
      rows: [
        { label: 'Fill', text: `By itself, ${g.wait} s after the last blow. A parry fills it at once` },
        { label: 'Use', key: 'Toward the attacker + {light}', text: 'Block', cost: `${pct(c)}` },
        { label: 'Lose', text: `A blow of a rook or a bishop takes ${pct(big)}` }
      ] },
    { id: 'timing', name: 'Timing', now: `${flow} / ${f.max}`, frac: clamp(flow / f.max),
      steps: { on: flow, of: f.max },
      line: `+${pct(flow * f.damage)} damage now. Each clean blow in a row adds ${pct(f.damage)}.`,
      rows: [
        { label: 'Fill', text: 'Press the next attack just as a blow lands' },
        { label: 'Lose', text: `A mashed blow comes late and does ${pct(1 - f.sloppy)} less` },
        { label: 'Lose', text: `Gone after ${f.fade} s without an attack` }
      ] }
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
// and what doing it brings. The last part of each waits for the finale, the last FINALE seconds.
export function fraymotifTexts() {
  const F = FRAYMOTIFS;
  const ff = F['fury-fugue'], tt = F['tempest-tonic'], vv = F['vengeful-vibrato'];
  const rr = F['raucous-ritardando'], dc = F['discordant-crescendo'];
  return [
    { id: 'fury-fugue',
      text: `Everyone near her loses their temper, and Rage fills by itself. Abuse ${ff.goal} of them. Then, in the last ${FINALE} seconds, Abuse one more, and everyone within ${ff.radius} m goes with it.` },
    { id: 'tempest-tonic',
      text: `Needs ${tt.rage} Rage to start. Meanwhile {avenge} dodges, for ${TUNING.dodge.cost} Rage each. Whoever misses her is open to a counter, and it counts. Dodge ${tt.goal} attacks. Then dodge one more in the last ${FINALE} seconds, and time slows down for ${tt.endingTime} seconds. Not for her.` },
    { id: 'vengeful-vibrato',
      text: `Nothing hurts her, and a pawn whose blow she blocks is Abused on the spot. Block ${vv.goal} damage. Then, in the last ${FINALE} seconds, counter one more blow just as it lands: whoever swung it takes ${COUNTER.victimDamage}, and everyone within ${COUNTER.radius} m ${COUNTER.damage}.` },
    { id: 'raucous-ritardando',
      text: `Needs ${rr.rage} Rage. {abuse} cuts once. Hold it and time almost stops: the mouse (right stick) turns the line, a swing across it cuts. {light} cuts along it, {heavy} straight down. A press takes ${RITARDANDO.bladeCost} Rage, holding ${RITARDANDO.bladeDrain} a second. Deal ${rr.goal} damage. Then cut one more down in the last ${FINALE} seconds, and that line runs on through everyone ahead of her.` },
    { id: 'discordant-crescendo',
      text: `She flies, and weapons swap in no time. Deal ${dc.perWeapon} damage with each of the ${WEAPON_ORDER.length} weapons. Then swap once more in the last ${FINALE} seconds and hit someone: Rage Mode, for ${dc.rageTime} seconds. Full Rage that nothing drains and that does double, {abuse} on anyone, and ${pct(dc.rageTaken)} of the damage taken.` }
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
