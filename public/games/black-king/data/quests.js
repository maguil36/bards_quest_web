// quests.js: Alexis's quests, laid out like the Switch game's (switch/map/mapQuestData.js): each quest is a row of steps done in
// order. ui/questLog.js follows them during the fight, ui/questPanel.js shows them.
//
// A step:
//   name, text   what the log says. '{abuse}' and the like become the player's own key
//   when(e, w)   looks at one sim event `e` and the world `w` after that step. Truthy: it counts
//   count        how often it has to count (default 1)
//   each         true: `when` gives a name, and every name counts once (seven weapons, five fraymotifs)
import { WEAPON_ORDER } from './weapons.js';
import { FRAYMOTIFS } from './fraymotifs.js';
import { WAVES } from './waves.js';
import { TUNING } from './tuning.js';
import { rushes } from '../sim/ninja.js';
import { KIT } from './kit.js';

const is = (type) => (e) => e.type === type;
const foeOf = (e, w) => w.enemies.find((x) => x.id === e.enemyId);
// The enemy a knock-out was, or null when the event is none.
const downed = (e, w) => (e.type === 'enemyDied' && foeOf(e, w)) || null;
const downedType = (type) => (e, w) => downed(e, w)?.type === type;
const abused = (e) => e.type === 'enemyDied' && e.abused;
const parried = (e) => e.type === 'parry' && !!e.weapon;   // Vengeful Vibrato's own parries name no weapon

// "With every weapon" means the seven she can choose, not her bare hands.
const chosen = (id) => (WEAPON_ORDER.includes(id) ? id : false);

export const QUESTS = [
  {
    id: 'king', name: 'Fight the Black King',
    steps: [
      { name: 'Opening move', text: 'Clear a wave', when: is('waveClear') },
      { name: 'Off with its crown', text: 'Knock out a lead pawn, the one with the crown', when: downedType('leadPawn') },
      { name: 'Siege', text: 'Bring down a rook', when: downedType('rook') },
      { name: 'Last rites', text: 'Bring down a bishop', when: downedType('bishop') },
      { name: 'Skaia is clear', text: `Clear all ${WAVES.length} waves`, when: is('gameWon') }
    ]
  },
  {
    id: 'strife', name: 'Strife Specialist',
    steps: [
      { name: 'Show your work', text: 'Do 5 different combos', count: 5, each: true, when: (e) => e.type === 'combo' && e.id },
      { name: 'Missing link', text: 'Land 3 Links: open an enemy with one weapon, hit it with another', count: 3, when: is('link') },
      { name: 'In the pocket', text: `Get Timing up to ${TUNING.flow.max}: press each attack as the last blow lands`, when: (e) => e.type === 'flow' && e.n >= TUNING.flow.max },
      { name: 'Full portfolio', text: 'Knock out an enemy with every weapon', count: WEAPON_ORDER.length, each: true, when: (e, w) => downed(e, w) && chosen(w.player.weapon) },
      { name: 'Combo platter', text: 'Do 30 different combos', count: 30, each: true, when: (e) => e.type === 'combo' && e.id }
    ]
  },
  {
    id: 'anger', name: 'Anger Mismanagement',
    steps: [
      { name: 'Say that again', text: 'Antagonize an enemy with {antagonize}, and finish the taunt', when: (e) => e.type === 'tauntEnd' && e.done && e.enemyId !== null },
      { name: 'Now it is personal', text: 'Knock out 5 enemies who lost their temper', count: 5, when: (e, w) => downed(e, w)?.antagonized },
      { name: 'Seeing red', text: 'Fill the Rage bar', when: is('rageFull') },
      // The same place in the row for both, so that saved progress (a step number) still fits when the kit changes.
      KIT.invincible
        ? { name: 'Do your worst', text: 'Turn invincible with {invincible}', when: (e) => e.type === 'invincible' && e.on }
        : { name: 'Deep breaths', text: 'Get some health back: hold {abuse} between waves, or eat something', when: is('heal') },
      { name: 'Boiling point', text: 'Knock out 5 enemies with the Rage bar full', count: 5, when: (e, w) => downed(e, w) && w.player.rage >= TUNING.rage.max }
    ]
  },
  {
    id: 'abuse', name: 'Abuse of Power',
    steps: [
      { name: 'Kick them when they are down', text: 'Abuse an enemy with a purple outline: {abuse}', when: abused },
      { name: 'Overkill', text: 'Mash one Abuse all the way', when: (e, w) => e.type === 'abuseLoop' && w.player.abuse?.loops >= TUNING.abuse.loops },
      { name: 'Repeat offender', text: 'Abuse 10 enemies', count: 10, when: abused },
      { name: 'Equal opportunity', text: 'Abuse an enemy with every weapon', count: WEAPON_ORDER.length, each: true, when: (e, w) => abused(e) && chosen(w.player.weapon) },
      { name: 'The collection', text: 'See 30 different Abuses', count: 30, each: true, when: (e) => e.type === 'abuseStart' && e.name && e.clip }
    ]
  },
  {
    id: 'avenge', name: 'Avenger',
    steps: [
      { name: 'Nope', text: 'Parry a blow: move toward the attacker and press {light} on the red glint', when: parried },
      { name: 'Return to sender', text: 'Parry 3 shots', count: 3, when: (e) => parried(e) && e.projectile },
      { name: 'My turn', text: 'Counter a rook or a bishop after a parry', when: is('counter') },
      { name: 'Seven kinds of no', text: 'Parry with every weapon', count: WEAPON_ORDER.length, each: true, when: (e) => parried(e) && chosen(e.weapon) },
      { name: 'Do not even try', text: 'Parry 25 times', count: 25, when: parried }
    ]
  },
  {
    id: 'gravity', name: 'Falling Up',
    steps: [
      { name: 'Weightless', text: 'Drift in zero gravity: double-tap {jump} and hold', when: (e) => e.type === 'drift' && e.on },
      { name: 'Wrong way up', text: 'Stand on the ceiling', when: (e) => e.type === 'surface' && e.up.y < -0.9 },
      { name: 'Hook and eye', text: 'Hook an enemy with the whip in zero gravity', when: (e, w) => e.type === 'tow' && e.on && w.player.drifting },
      { name: 'Rocket science', text: 'Fire a rocket in zero gravity and fly on the recoil', when: (e, w) => e.type === 'shot' && e.shotType === 'rocket' && w.player.drifting && rushes(w.player) },
      { name: 'Air superiority', text: 'Knock out 5 enemies in zero gravity', count: 5, when: (e, w) => downed(e, w) && w.player.drifting }
    ]
  },
  {
    id: 'band', name: 'One-Woman Band',
    steps: [
      { name: 'Tuning up', text: 'Fill the Anthem bar', when: is('anthemFull') },
      { name: 'First chair', text: 'Play a fraymotif: hold {anthem} and pick one', when: is('motifStart') },
      { name: 'Encore', text: 'Do what a fraymotif asks before its time runs out', when: (e) => e.type === 'motifEnd' && e.success },
      { name: 'The set list', text: 'Play every fraymotif', count: Object.keys(FRAYMOTIFS).length, each: true, when: (e) => e.type === 'motifStart' && e.id },
      { name: 'Standing ovation', text: 'Do what every fraymotif asks', count: Object.keys(FRAYMOTIFS).length, each: true, when: (e) => e.type === 'motifEnd' && e.success && e.id }
    ]
  }
];
