// battleCombatData.js: character stats, strife options (STRIFE_OPTIONS), weapons and enemy data for the battle.
const CHARACTER_STATS = {
  opal: {
    hp: 345,
    maxHp: 345,
    attack: 214,
    defense: 280,
    specialAttack: 280,
    specialDefense: 250,
    speed: 220,
    level: 100
  },
  alexis: {
    hp: 358,
    maxHp: 358,
    attack: 439,
    defense: 270,
    specialAttack: 279,
    specialDefense: 202,
    speed: 306,
    level: 100
  },
  tyson: {
    hp: 331,
    maxHp: 331,
    attack: 199,
    defense: 396,
    specialAttack: 296,
    specialDefense: 224,
    speed: 174,
    level: 100
  },
  chloe: {
    hp: 342,
    maxHp: 342,
    attack: 222,
    defense: 244,
    specialAttack: 237,
    specialDefense: 250,
    speed: 172,
    level: 98
  },
  isabela: {
    hp: 295,
    maxHp: 295,
    attack: 288,
    defense: 214,
    specialAttack: 291,
    specialDefense: 167,
    speed: 243,
    level: 100
  },
  nicholas: {
    hp: 278,
    maxHp: 278,
    attack: 166,
    defense: 168,
    specialAttack: 380,
    specialDefense: 250,
    speed: 248,
    level: 100
  },
  austine: {
    hp: 312,
    maxHp: 312,
    attack: 180,
    defense: 215,
    specialAttack: 225,
    specialDefense: 276,
    speed: 205,
    level: 100
  },
  victor: {
    hp: 265,
    maxHp: 265,
    attack: 136,
    defense: 195,
    specialAttack: 413,
    specialDefense: 213,
    speed: 399,
    level: 100
  },
  derseGuard: {
    hp: 450,
    maxHp: 450,
    attack: 280,
    defense: 200,
    specialAttack: 144,
    specialDefense: 150,
    speed: 87,
    level: 50,
    xpDrop: 125000
  },
  derseAgent: {
    hp: 600,
    maxHp: 600,
    attack: 300,
    defense: 181,
    specialAttack: 125,
    specialDefense: 170,
    speed: 144,
    level: 70,
    xpDrop: 343000
  },
  derseArchagent: {
    hp: 850,
    maxHp: 850,
    attack: 235,
    defense: 196,
    specialAttack: 221,
    specialDefense: 189,
    speed: 203,
    level: 80,
    xpDrop: 512000
  },
    dd: {
    hp: 1100,
    maxHp: 1100,
    attack: 213,
    defense: 210,
    specialAttack: 275,
    specialDefense: 229,
    speed: 298,
    level: 90,
    xpDrop: 1093500
  },
    cd: {
    hp: 1050,
    maxHp: 1050,
    attack: 203,
    defense: 273,
    specialAttack: 266,
    specialDefense: 290,
    speed: 134,
    level: 90,
    xpDrop: 1093500
  },
    hb: {
    hp: 1150,
    maxHp: 1150,
    attack: 319,
    defense: 284,
    specialAttack: 190,
    specialDefense: 259,
    speed: 194,
    level: 90,
    xpDrop: 1093500
  },
    ss: {
    hp: 1100,
    maxHp: 1100,
    attack: 339,
    defense: 236,
    specialAttack: 276,
    specialDefense: 213,
    speed: 306,
    level: 100,
    xpDrop: 1500000
  },

};

const WEAPON_DATABASE = {
  fist: {
    id: 'fist',
    name: 'Fist Kind',
    power: 25,
    accuracy: 95,
    type: 'physical',
    ability: null,
    description: 'Backup weapon'
  },
  dualKnife: {
    id: 'dualKnife',
    name: 'Dual Knife',
    power: 46,
    accuracy: 100,
    type: 'physical',
    ability: 'doubleHit',
    description: 'Always hits twice'
  },
  inferiorPolearm: {
    id: 'inferiorPolearm',
    name: 'Inferior Polearm',
    power: 80,
    accuracy: 100,
    type: 'physical',
    ability: 'doubleHit',
    description: 'Inferior polearm from Opal'
  },
  polearm: {
    id: 'polearm',
    name: 'Polearm',
    power: 120,
    accuracy: 100,
    type: 'physical',
    ability: 'priority',
    juju: true,
    jujuOnHit: true,
    onHit: { enemyStats: { specialDefense: -2 } },
    description: 'Attacks have priority +1 if the enemy uses a physical attack. JUJU: lowers enemy SP. DEF by 2 stages on hit'
  },
  inferiorRifle: {
    id: 'inferiorRifle',
    name: 'Inferior Rifle',
    power: 80,
    accuracy: 90,
    type: 'special',
    ability: 'sniper',
    description: 'Inferior rifle from Nicholas'
  },
  rifle: {
    id: 'rifle',
    name: 'Rifle',
    power: 165,
    accuracy: 100,
    type: 'special',
    ability: 'sniper',
    description: 'Critical hits deal an extra 1.5x damage (2.25x in all)'
  },
  inferiorWhip: {
    id: 'inferiorWhip',
    name: 'Inferior Whip',
    power: 45,
    accuracy: 95,
    type: 'physical',
    ability: 'lowerSpeed',
    description: 'Decreases enemy speed by 1 stage on hit'
  },
  whip: {
    id: 'whip',
    name: 'Whip',
    power: 78,
    accuracy: 95,
    type: 'physical',
    ability: 'lowerSpeed',
    description: 'Decreases enemy speed by 1 stage on hit'
  },
  animalCompanion: {
    id: 'animalCompanion',
    name: 'Animal Companion',
    power: 200,
    accuracy: 85,
    type: 'physical',
    ability: 'awaitingCommand',
    description: '-1 priority'
  },
  // Isabela's axes (made in the Alchemizer, see map/mapAlchemy.js)
  axe: {
    id: 'axe',
    name: 'Axe',
    power: 40,
    accuracy: 100,
    type: 'physical',
    ability: null,
    description: 'Isabela\'s plain axe'
  },
  chainAxe: {
    id: 'chainAxe',
    name: 'Chain Axe',
    power: 90,
    accuracy: 100,
    type: 'physical',
    ability: null,
    onHit: { enemyStats: { defense: -1 } },
    description: 'Lowers enemy DEF by 1 stage on hit'
  },
  diamondAxe: {
    id: 'diamondAxe',
    name: 'Diamond Axe',
    power: 85,
    accuracy: 100,
    type: 'physical',
    ability: null,
    protectStats: ['attack'],
    description: 'The wielder\'s ATK cannot be lowered'
  },
  flameAxe: {
    id: 'flameAxe',
    name: 'Flame Axe',
    power: 70,
    accuracy: 100,
    type: 'physical',
    ability: null,
    onHit: { maxHpDamage: 0.06 },
    description: 'On hit the enemy also burns for 6% of its max HP'
  },
  zillyhooAxe: {
    id: 'zillyhooAxe',
    name: 'The Axe of Zillyhoo',
    power: 120,
    accuracy: 100,
    type: 'physical',
    ability: 'ignorePositiveModifiers',
    onHit: { critStage: 1 },
    description: 'Ignores enemy stat boosts. +1 crit stage on hit'
  },
  inferiorCrossbow: {
    id: 'inferiorCrossbow',
    name: 'Inferior Crossbow',
    power: 75,
    accuracy: 95,
    type: 'physical',
    ability: 'doubleHit',
    description: 'Inferior crossbow from Austine'
  },
  crossbow: {
    id: 'crossbow',
    name: 'Crossbow (red bolts)',
    power: 170,
    accuracy: 95,
    type: 'special',
    ability: 'critBoost',
    description: 'Red bolts: special damage. +1 stage critical hit ratio'
  },
  // Austine's other bolt types (the ALTERNATE menu lists crossbow, crossbowBlue, crossbowGreen). The plain crossbow is the red bolt.
  crossbowBlue: {
    id: 'crossbowBlue',
    name: 'Crossbow (blue bolts)',
    power: 170,
    accuracy: 95,
    type: 'physical',
    ability: 'critBoost',
    description: 'Blue bolts: physical damage. +1 stage critical hit ratio'
  },
  crossbowGreen: {
    id: 'crossbowGreen',
    name: 'Crossbow (green bolts)',
    power: 170,
    accuracy: 95,
    type: 'physical',
    ability: 'hitsSpecialDef',
    description: 'Green bolts: physical damage that is resisted by Sp. Defense instead of Defense'
  },
  // Tyson's weapon (ballandchainkind). windUp: a turn without an attack or a stat change (ABSTAIN, AVENGE) triples the
  // wielder's damage next turn (battleCombatWindUp.js).
  ballAndChain: {
    id: 'ballAndChain',
    name: 'Ball and Chain',
    power: 120,
    accuracy: 100,
    type: 'physical',
    ability: 'windUp',
    description: 'A heavy iron ball on a chain. A turn without attacking or changing stats winds it up: next turn deals x3 damage'
  },
  // Weapons Alexis steals (STOLEN_WEAPONS in map/mapAlchemy.js): a weaker copy of the owner's weapon.
  inferiorDualKnife: {
    id: 'inferiorDualKnife',
    name: 'Inferior Dual Knife',
    power: 30,
    accuracy: 100,
    type: 'physical',
    ability: 'doubleHit',
    description: 'Inferior dual knife from Chloe. Always hits twice'
  },
  inferiorBallAndChain: {
    id: 'inferiorBallAndChain',
    name: 'Inferior Ball and Chain',
    power: 60,
    accuracy: 90,
    type: 'physical',
    ability: 'windUp',
    description: 'Inferior ball and chain from Tyson. Winds up like his: AVENGE with it blocks 50 and triples next turn\'s damage'
  },
  guardBaton: {
    id: 'crossbow',
    name: 'Crossbow',
    power: 50,
    accuracy: 90,
    type: 'physical',
    ability: 'non-leathal',
    description: 'non lethal weapon, made to keep enemies subdued'
  },
  agentPistol: {
    id: 'mace',
    name: 'Mace',
    power: 90,
    accuracy: 95,
    type: 'special',
    ability: null,
    description: 'Ignores positive enemy modifiers'
  },
  agentKnife: {
    id: 'mace',
    name: 'Mace',
    power: 50,
    accuracy: 100,
    type: 'physical',
    ability: null,
    description: 'Ignores positive enemy modifiers'
  },
  archAgentKnife: {
    id: 'mace',
    name: 'Mace',
    power: 55,
    accuracy: 100,
    type: 'physical',
    ability: 'ignorePositiveModifiers',
    description: 'Ignores positive enemy modifiers'
  },
  archAgentTommyGun: {
    id: 'mace',
    name: 'Mace',
    power: 90,
    accuracy: 65,
    type: 'special',
    ability: 'tripleHit', 
    description: 'Ignores positive enemy modifiers'
  },
  ssKnife: {
    id: 'crossbow',
    name: 'Crossbow',
    power: 60,
    accuracy: 100,
    type: 'physical',
    ability: 'tripleHit',
    description: '+1 stage critical hit ratio'
  },
  hbMace: {
    id: 'mace',
    name: 'Mace',
    power: 160,
    accuracy: 85,
    type: 'physical',
    ability: 'ignorePositiveModifiers',
    description: 'Ignores positive enemy modifiers'
  },
  ddSpear: {
    id: 'mace',
    name: 'Mace',
    power: 100,
    type: 'physical',
    ability: 'ignorePositiveModifiers',
    description: 'Ignores positive enemy modifiers'
  },
  glitchDisc: {
    id: 'glitchDisc',
    name: 'Glitch Disc',
    power: 110,
    accuracy: 100,
    type: 'special',
    ability: null,
    description: 'Victor\'s weapon (disckind). Special damage'
  },
  // Alexis's second weapon of her own (rpgkind), in her strife deck from the start.
  rpg: {
    id: 'rpg',
    name: 'RPG',
    power: 80,
    accuracy: 85,
    type: 'special',
    ability: null,
    description: 'Rocket-propelled grenade launcher. Special damage'
  },
  cdBomb: {
    id: 'mace',
    name: 'Mace',
    power: 30,
    accuracy: 100,
    type: 'physical',
    ability: 'ignorePositiveModifiers',
    description: 'Ignores positive enemy modifiers'
  },


};

const DEFAULT_WEAPONS = {
  alexis: 'whip',
  opal: 'polearm',
  nicholas: 'rifle',
  chloe: 'dualKnife',
  tyson: 'ballAndChain',
  isabela: 'axe',
  austine: 'crossbow',
  victor: 'glitchDisc',
  derseAgent: 'fist',
  derseGuard: 'fist',
  derseArchagent: 'fist',
  dd: 'fist',
  cd: 'fist',
  hb: 'fist',
  ss: 'fist'
};

const STRIFE_OPTIONS = {
  alexis: [
    { id: 'aggrieve', name: 'AGGRIEVE', category: 'damage', tooltip: 'Standard attack. Gain damage dealt as fraymotif points.' },
    { id: 'alternate', name: 'ALTERNATE', category: 'item', tooltip: 'Choose a weapon from your strife deck to wield. Opens a list; the turn is only used when you pick one.' },
    { id: 'antagonize', name: 'ANTAGONIZE', category: 'status', tooltip: 'Enemy is confused for 3 of its turns (25% chance each turn to hurt itself) and gets +1 ATK for 4 turns. Opportunist gives you +1 ATK.' },
    { id: 'abuse', name: 'ABUSE', category: 'status', tooltip: 'Decrease enemy DEF by 1 stage for 4 turns.' },
    { id: 'avenge', name: 'AVENGE', category: 'combat', tooltip: 'Priority 3. Blocks up to 50 damage this turn. If you are faster, you counter the hit with a 0.5x power attack. 2nd use in a row fails 75% of the time, 3rd always fails. With a ball and chain: always blocks 50, no counter, and next turn deals x3 damage.' },
    { id: 'anthem', name: 'ANTHEM', category: 'fraymotif', tooltip: 'Open the fraymotif menu (any time; each fraymotif needs 1000 charge, a joint one pools its partner\'s).' }
  ],
  opal: [
    { id: 'aggrieve', name: 'AGGRIEVE', category: 'damage', tooltip: 'Standard attack. Gain damage dealt as fraymotif points.' },
    { id: 'aggress', name: 'AGGRESS', category: 'status', tooltip: '+1 ATK for 4 turns. Gain your ATK stat as fraymotif points.' },
    { id: 'accost', name: 'ACCOST', category: 'status', tooltip: 'Lower enemy ATK by 1 stage for 4 turns.' },
    { id: 'assail', name: 'ASSAIL', category: 'damage', tooltip: '0.5x power, hits 2-5 times. Lowers your own DEF by 1 stage for 4 turns.' },
    { id: 'apparate', name: 'APPARATE', category: 'combat', tooltip: 'Priority 3. Leave combat immediately and return to starting location.' },
    { id: 'anthem', name: 'ANTHEM', category: 'fraymotif', tooltip: 'Open the fraymotif menu (any time; each fraymotif needs 1000 charge, a joint one pools its partner\'s).' }
  ],
  nicholas: [
    { id: 'aggrieve', name: 'AGGRIEVE', category: 'damage', tooltip: 'Standard attack. Gain damage dealt as fraymotif points.' },
    { id: 'align', name: 'ALIGN', category: 'status', tooltip: '+1 accuracy for 4 turns.' },
    { id: 'accuse', name: 'ACCUSE', category: 'status', tooltip: '+1 SP.ATK for 4 turns.' },
    { id: 'afflict', name: 'AFFLICT', category: 'status', tooltip: 'Lower enemy SP.DEF by 1 stage for 4 turns.' },
    { id: 'annihilate', name: 'ANNIHILATE', category: 'damage', tooltip: '2x damage, but lowers your own SP.ATK and accuracy by 1 stage for 4 turns.' },
    { id: 'anthem', name: 'ANTHEM', category: 'fraymotif', tooltip: 'Open the fraymotif menu (any time; each fraymotif needs 1000 charge, a joint one pools its partner\'s).' }
  ],
  chloe: [
    { id: 'aggrieve', name: 'AGGRIEVE', category: 'damage', tooltip: 'Standard attack. Gain damage dealt as fraymotif points.' },
    { id: 'aggress', name:'AGGRESS', category: 'status', tooltip: '+1 ATK for 4 turns. Gain your ATK stat as fraymotif points.' },
    { id: 'ameliorate', name: 'AMELIORATE', category: 'status', tooltip: 'Remove every negative stat change on your team.' },
    { id: 'avoid', name: 'AVOID', category: 'combat', tooltip: '+1 evasion for 4 turns. Enemy hit chance is multiplied by 0.67 while it lasts.' },
    { id: 'adjudge', name: 'ADJUDGE', category: 'damage', tooltip: 'Attack with the animal companion (200 power). Removes its -1 priority. Not usable while the companion is exhausted.' },
    { id: 'anthem', name: 'ANTHEM', category: 'fraymotif', tooltip: 'Open the fraymotif menu (any time; each fraymotif needs 1000 charge, a joint one pools its partner\'s).' }
  ],
  tyson: [
    { id: 'aggrieve', name: 'AGGRIEVE', category: 'damage', tooltip: 'Swing the ball and chain. Gain damage dealt as fraymotif points.' },
    { id: 'aggress', name: 'AGGRESS', category: 'status', tooltip: '+1 ATK for 4 turns. Gain your ATK stat as fraymotif points.' },
    { id: 'abstain', name: 'ABSTAIN', category: 'combat', tooltip: 'Priority -1. Skip your turn to wind up the ball and chain: next turn deals x3 damage.' },
    { id: 'apologize', name: 'APOLOGIZE', category: 'status', tooltip: '-1 your ATK, -1 enemy ATK and SP.ATK for 4 turns.' },
    { id: 'abscond', name: 'ABSCOND', category: 'abscond', tooltip: 'Leave combat immediately and return to starting location.' },
    { id: 'anthem', name: 'ANTHEM', category: 'fraymotif', tooltip: 'Open the fraymotif menu (any time; each fraymotif needs 1000 charge, a joint one pools its partner\'s).' }
  ],
  isabela: [
    { id: 'aggrieve', name: 'AGGRIEVE', category: 'damage', tooltip: 'Standard attack. Gain damage dealt as fraymotif points.' },
    { id: 'abjure', name: 'ABJURE', category: 'combat', tooltip: 'Priority 3. Block every attack this turn, taking no damage. 2nd use in a row fails 75% of the time, 3rd always fails.' },
    { id: 'alchemize', name: 'ALCHEMIZE', category: 'item', tooltip: 'Drink a potion from the Alchemizer: +1 to its stat for 4 turns.' },
    { id: 'analyze', name: 'ANALYZE', category: 'status', tooltip: '+1 critical hit ratio for 4 turns.' },
    { id: 'assault', name: 'ASSAULT', category: 'damage', tooltip: '1.5x power. Lowers your own speed by 1 stage for 4 turns.' },
    { id: 'anthem', name: 'ANTHEM', category: 'fraymotif', tooltip: 'Open the fraymotif menu (any time; each fraymotif needs 1000 charge, a joint one pools its partner\'s).' }
  ],
  austine: [
    { id: 'aggrieve', name: 'AGGRIEVE', category: 'damage', tooltip: 'Standard attack. Gain damage dealt as fraymotif points.' },
    { id: 'aggress', name: 'AGGRESS', category: 'status', tooltip: '+1 ATK for 4 turns. Gain your ATK stat as fraymotif points.' },
    { id: 'alternate', name: 'ALTERNATE', category: 'item', tooltip: 'Choose the crossbow bolt type: red (special), blue (physical) or green (physical, resisted by Sp. DEF). Opens a list; the turn is only used when you pick one.' },
    { id: 'accuse', name: 'ACCUSE', category: 'status', tooltip: '+1 SP.ATK for 4 turns.' },
    { id: 'analyze', name: 'ANALYZE', category: 'status', tooltip: '+1 critical hit ratio for 4 turns.' },
    { id: 'anthem', name: 'ANTHEM', category: 'fraymotif', tooltip: 'Open the fraymotif menu (any time; each fraymotif needs 1000 charge, a joint one pools its partner\'s).' }
  ],
  victor: [
    { id: 'aggrieve', name: 'AGGRIEVE', category: 'damage', tooltip: 'Standard attack. Gain damage dealt as fraymotif points.' },
    { id: 'accuse', name: 'ACCUSE', category: 'status', tooltip: '+1 SP.ATK for 4 turns.' },
    { id: 'afflict', name: 'AFFLICT', category: 'status', tooltip: 'Lower enemy SP.DEF by 1 stage for 4 turns.' },
    { id: 'anthem', name: 'ANTHEM', category: 'fraymotif', tooltip: 'Open the fraymotif menu (any time; each fraymotif needs 1000 charge, a joint one pools its partner\'s).' }
  ],
  derseGuard: [
    { id: 'aggrieve', name: 'AGGRIEVE', category: 'damage', tooltip: 'Standard attack. Gain damage dealt as fraymotif points.' },
  ],
  derseAgent: [
    { id: 'aggrieve', name: 'AGGRIEVE', category: 'damage', tooltip: 'Standard attack. Gain damage dealt as fraymotif points.' },
  ],
  derseArchagent: [
    { id: 'aggrieve', name: 'AGGRIEVE', category: 'damage', tooltip: 'Standard attack. Gain damage dealt as fraymotif points.' },
  ],
  derseSS: [
    { id: 'aggrieve', name: 'AGGRIEVE', category: 'damage', tooltip: 'Standard attack. Gain damage dealt as fraymotif points.' },
  ],
  derseHB: [
    { id: 'aggrieve', name: 'AGGRIEVE', category: 'damage', tooltip: 'Standard attack. Gain damage dealt as fraymotif points.' },
  ],
  derseCB: [
    { id: 'aggrieve', name: 'AGGRIEVE', category: 'damage', tooltip: 'Standard attack. Gain damage dealt as fraymotif points.' },
  ],
  derseDD: [
    { id: 'aggrieve', name: 'AGGRIEVE', category: 'damage', tooltip: 'Standard attack. Gain damage dealt as fraymotif points.' },
  ],
};

// Enemy move sets, in the same shape executeMove reads for player weapons: name, type
// ('physical' | 'special' | 'status'), power, accuracy (null = always hits), and an optional
// effect. aiWeight is how often the AI picks the move before situational adjustments (battleAI.js).
const ENEMY_MOVES = {
  derseGuard: [
    { name: 'Baton Strike', type: 'physical', power: 100, accuracy: 95, aiWeight: 3 },
    { name: 'Shove', type: 'physical', power: 50, accuracy: 100, aiWeight: 1.5 },
    { name: 'Brace', type: 'status', accuracy: null, aiWeight: 0.6, effect: { type: 'statChange', target: 'self', stats: { defense: 1 } } }
  ],
  derseAgent: [
    { name: 'Pistol Whip', type: 'physical', power: 100, accuracy: 95, aiWeight: 3 },
    { name: 'Suppressing Fire', type: 'special', power: 75, accuracy: 90, aiWeight: 2 },
    { name: 'Lockdown', type: 'status', accuracy: 90, aiWeight: 1, effect: { type: 'statChange', target: 'enemy', stats: { speed: -1 } } },
    { name: 'Adrenaline', type: 'status', accuracy: null, aiWeight: 0.5, effect: { type: 'statChange', target: 'self', stats: { attack: 1 } } }
  ],
  derseArchagent: [
    { name: 'Heavy Strike', type: 'physical', power: 140, accuracy: 85, aiWeight: 2.5 },
    { name: 'Tommy Burst', type: 'special', power: 45, accuracy: 90, aiWeight: 2, effect: { type: 'multihit', min: 2, max: 3 } },
    { name: 'Suppress', type: 'status', accuracy: null, aiWeight: 0.8, effect: { type: 'statChange', target: 'self', stats: { defense: 1, specialDefense: 1 } } },
    { name: 'Pressure', type: 'status', accuracy: 90, aiWeight: 0.8, effect: { type: 'statChange', target: 'enemy', stats: { attack: -1 } } }
  ],
  dd: [
    { name: 'Dreamer Slash', type: 'physical', power: 100, accuracy: 95, aiWeight: 3 },
    { name: 'Void Lance', type: 'special', power: 90, accuracy: 90, aiWeight: 2.5 },
    { name: 'Hone', type: 'status', accuracy: null, aiWeight: 1, effect: { type: 'statChange', target: 'self', stats: { attack: 1, specialAttack: 1 } } },
    { name: 'Mend', type: 'status', accuracy: null, aiWeight: 1, effect: { type: 'heal', percent: 15 } }
  ],
  cd: [
    { name: 'Heavy Blow', type: 'physical', power: 100, accuracy: 85, aiWeight: 2.5 },
    { name: 'Crush', type: 'physical', power: 45, accuracy: 95, aiWeight: 2, effect: { type: 'multihit', min: 2, max: 3 } },
    { name: 'Fortify', type: 'status', accuracy: null, aiWeight: 1, effect: { type: 'statChange', target: 'self', stats: { defense: 2 } } },
    { name: 'Recover', type: 'status', accuracy: null, aiWeight: 1, effect: { type: 'heal', percent: 8 } }
  ],
  hb: [
    { name: 'Hammer Swing', type: 'physical', power: 78, accuracy: 85, aiWeight: 2.5 },
    { name: 'Rebound', type: 'special', power: 60, accuracy: 95, aiWeight: 2 },
    { name: 'Bellow', type: 'status', accuracy: 90, aiWeight: 1, effect: { type: 'statChange', target: 'enemy', stats: { attack: -1, specialAttack: -1 } } },
    { name: 'Recover', type: 'status', accuracy: null, aiWeight: 1, effect: { type: 'heal', percent: 8 } }
  ],
  ss: [
    { name: 'Sword Flurry', type: 'physical', power: 22, accuracy: 95, aiWeight: 2, effect: { type: 'multihit', min: 3, max: 5 } },
    { name: 'Storm Cut', type: 'special', power: 60, accuracy: 90, aiWeight: 2.5 },
    { name: 'Focus', type: 'status', accuracy: null, aiWeight: 1, effect: { type: 'statChange', target: 'self', stats: { attack: 1, specialAttack: 1 } } },
    { name: 'Regenerate', type: 'status', accuracy: null, aiWeight: 1, effect: { type: 'heal', percent: 8 } }
  ]
};

const STRIFE_CATEGORIES = {
  damage: { color: '#ff0000', name: 'Damage' },
  status: { color: '#ffff00', name: 'Status Change' },
  combat: { color: '#add8e6', name: 'Other Combat' },
  item: { color: '#00008b', name: 'Item Manipulation' },
  abscond: { color: '#ffc0cb', name: 'Abscond' },
  fraymotif: { color: '#800080', name: 'Fraymotif' }
};


const ABILITIES = {
  opal: { name: 'Teleport', effect: 'evasionBoost', value: 1, description: 'Starts each battle at +1 evasion (enemy hit chance x0.67 for the whole battle)' },
  tyson: { name: 'Doomed', effect: 'noCrits', description: 'Prevents critical hits' },
  nicholas: { name: 'Light Destroyer', effect: 'lowAccuracyHighDamage', description: 'Doubles damage when using rifle weapon, but halves accuracy' },
  alexis: { name: 'Opportunist', effect: 'attackOnEnemyStatChange', description: 'Gains +1 ATK each time she raises or lowers an enemy\'s stats' },
  isabela: { name: 'blood alchemy', effect: 'endTurnHeal', description: 'Heals 1/24 of max HP at the end of every turn' },
  chloe: { name: 'Animal Companion', effect: 'pairbond', description: 'Second attack is made by Chloe with animalCompanion weapon.' },
  austine: { name: 'Tactician', effect: 'doubleStatChanges', description: 'Doubles the effect of stat changes.' }
};

export function getCombatantData(characterId) {
  const stats = CHARACTER_STATS[characterId];
  if (!stats) {
    console.error(`Character stats not found for: ${characterId}`);
    return null;
  }

  const weapon = DEFAULT_WEAPONS[characterId] || 'fist';
  const weaponData = WEAPON_DATABASE[weapon];
  const strifeOptions = STRIFE_OPTIONS[characterId] || [];
  const ability = ABILITIES[characterId] || null;

  const moves = ENEMY_MOVES[characterId] ? ENEMY_MOVES[characterId].map(m => ({ ...m })) : weaponData ? [{
    name: weaponData.name,
    type: weaponData.type,
    power: weaponData.power,
    accuracy: 100,
    effect: weaponData.ability ? { type: weaponData.ability } : null
  }] : [];

  return {
    id: characterId,
    name: characterId.charAt(0).toUpperCase() + characterId.slice(1),
    health: stats.hp,
    maxHealth: stats.maxHp,
    attack: stats.attack,
    defense: stats.defense,
    specialAttack: stats.specialAttack,
    specialDefense: stats.specialDefense,
    speed: stats.speed,
    weapon: weapon,
    weaponData: weaponData,
    moves: moves,
    strifeOptions: strifeOptions,
    ability: ability
  };
}

const ABILITY_DESCRIPTIONS = {
  weaponSteal: 'Can steal weapons from enemies in combat',
  invincibleInCombat: 'Cannot be defeated in battle',
  autoSolvePuzzle: 'Automatically solves puzzles',
  healOthers: 'Can heal other party members',
  healSelf: 'Can heal self during combat',
  gristCreator: 'Can create grist resources',
  buildStructures: 'Can build structures in the game world',
  damageBoost: 'Deals increased damage in combat',
  teleport: 'Can teleport to different locations',
  spatialManipulation: 'Can manipulate space and positioning',
  largeInventory: 'Has expanded inventory capacity',
  gameBreaker: 'Has abilities that break game mechanics'
};

if (typeof window !== 'undefined') {
  window.CHARACTER_STATS = CHARACTER_STATS;
  window.WEAPON_DATABASE = WEAPON_DATABASE;
  window.DEFAULT_WEAPONS = DEFAULT_WEAPONS;
  window.ABILITY_DESCRIPTIONS = ABILITY_DESCRIPTIONS;
  window.STRIFE_OPTIONS = STRIFE_OPTIONS;
  window.STRIFE_CATEGORIES = STRIFE_CATEGORIES;
  window.ENEMY_MOVES = ENEMY_MOVES;
  window.ABILITIES = ABILITIES;
}

export {
  CHARACTER_STATS,
  WEAPON_DATABASE,
  DEFAULT_WEAPONS,
  ABILITY_DESCRIPTIONS,
  STRIFE_OPTIONS,
  STRIFE_CATEGORIES,
  ENEMY_MOVES,
  ABILITIES
};