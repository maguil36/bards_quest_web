// battleBossData.js: the bosses that fight with the item system and phases (docs/game-switch-battle-enemies.md, "Bosses").
// Each boss has an item list (BOSS_ITEMS) and phases [{ name, line, items: [ids], flags }]. A phase holds exactly its five items,
// and a phase change swaps the whole loadout (battleControllerBoss.js: "<Boss> swaps out his loadout!"). Uses carry across phases.
// Phase 2 starts at 66% HP, phase 3 at 33% (BOSS_THRESHOLDS). The phase engine is battleCombatBoss.js, the choices battleBossAI.js,
// the cut-in battleBossCutin.js; the DD and HB squad rules are battleBossDD.js and battleControllerBoss.js.
//
// Item fields the engine reads (battleCombatBoss.js, battleCombatMoves.js, battleCombatDamage.js):
//   charge: true, windup: '...'      a charge turn first (the line), then the hit on the next turn at the target picked then
//   flags.charge (HB phase 2)        every damage item charges first; flags.chargeMult: the charged hit's power multiplier
//   flags.escalate (HB phase 3)      on his n-th turn of the phase he strikes n + 1 times, each strike a damage item picked by weight
//   flags.speedMult (HB phase 1)     his speed in the phase (0.75)
//   ko: true (Executioner's Axe)     on a hit the target is KO'd (at most once per turn among the strikes)
//   riders [{ type: 'resetPositive' }]  Crook of Felony: the target's positive stat stages go to 0
//   riders [{ type: 'lower', stat, stages, turns, cap }]  stat drops on a hit (BPC, Spiked Club, Mace; Jack's Switchblade and Wit)
//   riders [{ type: 'flinch', chance }]  Billy club
//   critBonus: 1                     +1 critical stage for that hit (Baseball Bat, Battle Axe, Sniper Rifle)
//   recoil: 10 / missRecoil: 10      percent of his max HP he takes after a hit / after a miss (Double Axe, TNT, War Hammer)
//   ignoresPositiveDefense           the target's positive DEF / SP.DEF stages do not count for this hit (Morning Star)
//   cooldown: true                   after it, he spends his next turn catching his breath (Golf Club)
//   effect { type: 'bomb', turns, power }  C-4: goes off at the end of the round `turns` later
//   effect { type: 'timeBomb', turns, power }  Time Bomb: a countdown on the target (badge), then the hit
//   effect { type: 'resetStages', stats: [...] | 'negative', clearStatus, heal }  Spare Suit / Spare Hat
//   effect { type: 'ladies' } / { type: 'radio' }  dd: ATK +1 (physical minions this round) / SP.ATK +1 (minions call the target)
//   effect { type: 'spray', min, max, perStrikeAccuracy }  dd: the Mounted Machine Gun (battleBossDD.js bossSpray)
//   effect { type: 'multihit', min, max }  dd: Assault Rifle, 2 to 5 hits
//   sweep: true                      hits every living party member (battleBossDD.js bossSweep)
//   (dd: a marked party member takes x1.2 from every enemy, MARKED_SCALE in battleBossDD.js; phase 3 weapons of power 60 or less x1.5)
//   effect { type: 'stance', stance: 'razor' | 'sword' }  ss: Occam's Razor / Double-Edged Sword (battleBossJack.js)
//   effect.strikes (move.effect.perStrikeCrit) ss phase 3: the Cast Iron Horse Hitcher's n+1 strikes
//   priority: 1 / 2 / 4              ss: all actions +1, the stances +4; treats and Wax Lips / Fish +2
//   uses / phaseLimit                treats: total uses, and at most one per phase when phaseLimit is 1
// Phase flags: amulet ('cycle3' | 'random2' | 'stuck', CD), drain (percent of max HP per item, CD phase 3, and ticks stop at
// 1 HP), flatBlock (damage lost per hit, min 1 left, HB phase 1), doubleDefDrop (DEF and SP.DEF drops count twice, HB phase 1),
// speedMult, charge, chargeMult and escalate (HB phases 1 to 3), lazy and mark (DD), stance and strikes (Jack).

export const BOSS_THRESHOLDS = [0.66, 0.33];

export const BOSS_ITEMS = {
  // Courtyard Droll (Clubs Deuce, the Battledrobe). Five items out per phase (BOSS_DEFS); uses carry across phases.
  cd: [
    { id: 'crook', name: 'Crook of Felony', kind: 'weapon', aiWeight: 3,
      action: { type: 'physical', power: 95, accuracy: 95, riders: [{ type: 'resetPositive', chance: 1 }] } },
    { id: 'billyClub', name: 'Billy club', kind: 'weapon', aiWeight: 1,
      action: { type: 'physical', power: 60, accuracy: 95, riders: [{ type: 'flinch', chance: 0.3 }] } },
    { id: 'bat', name: 'Baseball Bat', kind: 'weapon', aiWeight: 1,
      action: { type: 'physical', power: 75, accuracy: 95, critBonus: 1 } },
    { id: 'golf', name: 'Golf Club', kind: 'weapon', aiWeight: 1,
      action: { type: 'physical', power: 150, accuracy: 90, cooldown: true } },
    { id: 'bpc', name: 'BPC', kind: 'tool', aiWeight: 1,
      action: { type: 'physical', power: 10, accuracy: 95, riders: [
        { type: 'lower', stat: 'defense', stages: -1, chance: 1, turns: 4 },
        { type: 'lower', stat: 'specialDefense', stages: -1, chance: 1, turns: 4 }] } },
    { id: 'umbrella', name: 'Umbrella', kind: 'tool', aiWeight: 1,
      action: { type: 'status', accuracy: null, effect: { type: 'statChange', target: 'enemy', stats: { attack: -1, specialAttack: -1 },
        line: 'does a funny little dance!' } } },
    { id: 'hat', name: 'Backup Hat', kind: 'tool', aiWeight: 1,
      action: { type: 'status', accuracy: null, effect: { type: 'statChange', target: 'self', stats: { defense: 1, specialDefense: 1 } } } },
    { id: 'c4', name: 'Demolition C4', kind: 'tool', aiWeight: 1,
      action: { type: 'status', accuracy: null, effect: { type: 'bomb', turns: 2, power: 90, damageType: 'physical' } } },
    { id: 'timeBomb', name: 'Time Bomb', kind: 'tool', aiWeight: 1,
      action: { type: 'status', accuracy: null, effect: { type: 'timeBomb', turns: 4, power: 120, damageType: 'physical' } } }, // turns 4: the planting round ticks too, so the chip shows 3, 2, 1, then it goes off
    { id: 'tnt', name: 'Demolition TNT', kind: 'weapon', aiWeight: 1,
      action: { type: 'physical', power: 90, accuracy: null, sweep: true, recoil: 10 } },
    { id: 'gummy', name: 'Licorice Gummy Bears', kind: 'treat', aiWeight: 0, uses: 3,
      action: { type: 'status', accuracy: null, priority: 2, effect: { type: 'heal', percent: 20 } } }
  ],
  // Draconian Dignitary (Diamonds Droog, the Brawlsoleum). His suits and guns never run out, so the Spare Suit is always in his hand.
  dd: [
    { id: 'ladies', name: 'The Gray Ladies', kind: 'tool', aiWeight: 1,
      action: { type: 'status', accuracy: null, effect: { type: 'ladies' } } },
    { id: 'radio', name: 'the Ten-Four Radio', kind: 'tool', aiWeight: 1,
      action: { type: 'status', accuracy: null, effect: { type: 'radio' } } },
    { id: 'spareSuit', name: 'Spare Suit', kind: 'tool', aiWeight: 0,
      action: { type: 'status', accuracy: null, effect: { type: 'resetStages', stats: 'negative', clearStatus: true, heal: 10, line: 'changes into a fresh suit!' } } },
    { id: 'pistol', name: 'Pistol', kind: 'weapon', aiWeight: 2,
      action: { type: 'special', power: 60, accuracy: 95, priority: 1 } },
    { id: 'sniper', name: 'Sniper Rifle', kind: 'weapon', aiWeight: 2,
      action: { type: 'special', power: 120, accuracy: null, critBonus: 1, charge: true, windup: 'takes aim!' } },
    { id: 'assault', name: 'Assault Rifle', kind: 'weapon', aiWeight: 2,
      action: { type: 'physical', power: 30, accuracy: 95, effect: { type: 'multihit', min: 2, max: 5 } } },
    { id: 'machineGun', name: 'Full-Auto Mounted Machine Gun', kind: 'weapon', aiWeight: 0, uses: 1,
      action: { type: 'physical', power: 50, accuracy: 80, charge: true, windup: 'sets up the Mounted Machine Gun!',
        effect: { type: 'spray', min: 5, max: 15, perStrikeAccuracy: true } } },
    { id: 'cuestick', name: 'Ultra-Violence Cuestick', kind: 'weapon', aiWeight: 1,
      action: { type: 'physical', power: 70, accuracy: null, sweep: true } },
    { id: 'fish', name: 'Swedish Fish', kind: 'treat', aiWeight: 0, uses: 3,
      action: { type: 'status', accuracy: null, priority: 2, effect: { type: 'heal', percent: 20 } } }
  ],
  ss: [
    { id: 'switchblade', name: 'Bait and Switchblade', kind: 'weapon', aiWeight: 3,
      action: { type: 'physical', power: 40, accuracy: 95, priority: 1,
        riders: [{ type: 'lower', stat: 'defense', stages: -1, chance: 1, turns: 4, cap: 3 }] } },
    { id: 'wit', name: 'Rapier Wit', kind: 'weapon', aiWeight: 1,
      action: { type: 'special', power: 30, accuracy: 95, priority: 1,
        riders: [{ type: 'lower', stat: 'specialDefense', stages: -1, chance: 1, turns: 4 }] } },
    { id: 'scotty', name: 'Licorice Scotty Dogs', kind: 'treat', aiWeight: 0, uses: 2, phaseLimit: 1,
      action: { type: 'status', accuracy: null, priority: 1, effect: { type: 'heal', percent: 15 } } },
    { id: 'razor', name: "Occam's Razor", kind: 'tool', aiWeight: 0,
      action: { type: 'status', accuracy: null, priority: 4, effect: { type: 'stance', stance: 'razor', line: "readies Occam's Razor." } } },
    { id: 'sword', name: 'Double-Edged Sword', kind: 'tool', aiWeight: 0,
      action: { type: 'status', accuracy: null, priority: 4, effect: { type: 'stance', stance: 'sword', line: 'readies the Double-Edged Sword.' } } },
    { id: 'hitcher', name: 'Cast Iron Horse Hitcher', kind: 'weapon', aiWeight: 1,
      action: { type: 'physical', power: 32, accuracy: 90, priority: 1 } }
  ],
  // Hegemonic Brute (Hearts Boxcars, the Wrathtub). Phase 2: every damage item charges first (BOSS_DEFS flags). Phase 3: escalating strikes.
  hb: [
    { id: 'antenna', name: 'TV Antenna', kind: 'weapon', aiWeight: 2,
      action: { type: 'physical', power: 90, accuracy: 95, priority: 1, windup: 'winds up the TV Antenna!' } },
    { id: 'spikedClub', name: 'Spiked Club', kind: 'weapon', aiWeight: 1,
      action: { type: 'physical', power: 60, accuracy: 80, riders: [{ type: 'lower', stat: 'defense', stages: -1, chance: 1, turns: 4 }] } },
    { id: 'battleAxe', name: 'Battle Axe', kind: 'weapon', aiWeight: 1,
      action: { type: 'physical', power: 100, accuracy: 80, critBonus: 1 } },
    { id: 'doubleAxe', name: 'Double Axe', kind: 'weapon', aiWeight: 1,
      action: { type: 'physical', power: 120, accuracy: 95, recoil: 10 } },
    { id: 'mace', name: 'Mace', kind: 'weapon', aiWeight: 1,
      action: { type: 'physical', power: 80, accuracy: 85, riders: [{ type: 'lower', stat: 'speed', stages: -1, chance: 1, turns: 4 }] } },
    { id: 'warHammer', name: 'War Hammer', kind: 'weapon', aiWeight: 1,
      action: { type: 'physical', power: 150, accuracy: 50, missRecoil: 10 } },
    { id: 'morningStar', name: 'Morning Star', kind: 'weapon', aiWeight: 1,
      action: { type: 'physical', power: 80, accuracy: 85, ignoresPositiveDefense: true } },
    { id: 'executionersAxe', name: "Executioner's Axe", kind: 'weapon', aiWeight: 1,
      action: { type: 'physical', power: 0, accuracy: 30, ko: true } },
    { id: 'spareHat', name: 'Spare Hat', kind: 'tool', aiWeight: 0,
      action: { type: 'status', accuracy: null, effect: { type: 'resetStages', stats: ['defense', 'specialDefense'], line: 'puts on a spare hat!' } } },
    { id: 'waxLips', name: 'Wax Lips', kind: 'treat', aiWeight: 0, uses: 3,
      action: { type: 'status', accuracy: null, priority: 2, effect: { type: 'heal', percent: 20 } } },
    { id: 'redCheeks', name: 'Red Cheeks', kind: 'tool', aiWeight: 0,
      action: { type: 'status', accuracy: null, effect: { type: 'statChange', target: 'self', stats: { attack: 1, accuracy: 1 } } } }
  ]
};

export const BOSS_DEFS = {
  dd: {
    name: 'Draconian Dignitary',
    partyHp: { 4: 1.8 },
    phases: [
      { name: 'Lazy', line: 'Boys. Handle this.', items: ['ladies', 'radio', 'spareSuit', 'cuestick', 'fish'], flags: { lazy: true } },
      { name: 'Analytical', line: "Fine. Let's see.", items: ['sniper', 'pistol', 'cuestick', 'spareSuit', 'fish'], flags: { mark: true, innateEvasion: 1 } },
      { name: 'All out', line: 'No more games.', items: ['machineGun', 'assault', 'cuestick', 'pistol', 'spareSuit'], flags: { innateEvasion: 1, lowPowerBoost: 1.5, priorityBoost: 1 } }
    ]
  },
  ss: {
    name: 'Jack Noir',
    phases: [
      { name: 'Surprise attack', line: "Didn't see me, did you.", items: ['switchblade', 'wit', 'scotty'], flags: { speedBonus: 1.0 } },
      { name: 'The counter', line: "I know what you're gonna do.", items: ['razor', 'sword', 'scotty'], flags: { stance: true } },
      { name: 'Escalation', line: 'Enough.', items: ['hitcher'], flags: { strikes: true } }
    ]
  },
  cd: {
    name: 'Courtyard Droll',
    // Supercharge multiplier of a damage item (power) by phase.
    superMult: [2.5, 2.5, 1.8],
    phases: [
      { name: 'Playing around', line: "Heh. Let's play!", items: ['crook', 'billyClub', 'hat', 'bat', 'umbrella'], flags: { amulet: 'cycle3' } },
      { name: "The joke's on you", line: "You're not laughing!", items: ['crook', 'bpc', 'timeBomb', 'c4', 'gummy'], flags: { amulet: 'random2' } },
      { name: 'Overcharged', line: "It won't stop glowing!", items: ['crook', 'bpc', 'c4', 'tnt', 'golf'], flags: { amulet: 'stuck', drain: 7 } }
    ]
  },
  hb: {
    name: 'Hegemonic Brute',
    phases: [
      { name: 'Tough', line: '...', items: ['antenna', 'spareHat', 'waxLips', 'mace', 'battleAxe'], flags: { flatBlock: 25, doubleDefDrop: true, speedMult: 0.75 } },
      { name: 'Enraged', line: 'HNNNG.', items: ['antenna', 'redCheeks', 'waxLips', 'doubleAxe', 'morningStar'], flags: { charge: true, chargeMult: 1.5 } },
      { name: 'Berserk', line: 'RAAAAGH!', items: ['antenna', 'spikedClub', 'morningStar', 'warHammer', 'executionersAxe'], flags: { escalate: true } }
    ]
  }
};

// Party-size HP scale for the bosses that fight with a party (hb, dd; the solo ones are always 1 v 1). The boss's leaderHp
// (the floor data) is multiplied by this for the party's size (the player plus allies). A boss's own `partyHp` replaces an entry.
// Tuned by the squad sim (see docs/game-switch-battle-enemies.md, "Final numbers (stage 4)"): HB at leaderHp 4.2 and DD at 5.5.
export const BOSS_PARTY_HP = { 1: 1, 2: 0.8, 3: 1, 4: 1.3 };

// The scale for a boss fight with `heroCount` party members (player included).
export function bossPartyScale(id, heroCount) {
  const own = BOSS_DEFS[id] && BOSS_DEFS[id].partyHp;
  if (own && own[heroCount] !== undefined) return own[heroCount];
  return BOSS_PARTY_HP[heroCount] ?? 1;
}

export function isBoss(id) {
  return Object.prototype.hasOwnProperty.call(BOSS_DEFS, id);
}
