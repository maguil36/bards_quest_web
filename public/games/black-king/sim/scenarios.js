// scenarios.js: named starting situations for tests, the debug panel and ?scene=<name>. applyScenario(world, name)
// sets up the world in place. Unknown names throw an Error that lists them all.
import { TUNING } from '../data/tuning.js';
import { WEAPON_ORDER, HAND } from '../data/weapons.js';
import { ABUSES } from '../data/abuses.js';
import { SCENARIO_GROUP, WAVES } from '../data/waves.js';
import { QUIRKS } from '../data/quirks.js';
import { spawnEnemy } from './enemies/index.js';
import { startWave } from './waves.js';
import { startMotif, arm, beginEnding } from './motifs/index.js';
import { antagonize } from './rage.js';
import { rainCards } from './sylladex.js';
import { v } from './vec.js';

// Pawns on a ring around the player's floor position, all facing her.
function ring(world, count, dist) {
  const out = [];
  const p = world.player.pos;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    out.push(spawnEnemy(world, 'pawn', v(p.x + Math.cos(a) * dist, 0, p.z + Math.sin(a) * dist)));
  }
  return out;
}

const plain = (description, setup) => ({ description, setup });

// Discordant Crescendo with all seven weapons done and the motif armed, as if it had been played.
function completeCrescendo(w) {
  const m = w.motif;
  for (const id of WEAPON_ORDER) m.data.byWeapon[id] = 60;
  m.data.done = [...WEAPON_ORDER];
  m.progress = WEAPON_ORDER.length;
  arm(w);
}

export const SCENARIOS = {
  demo: plain('All waves in order, then gameWon.', (w) => startWave(w, 1)),
  sandbox: plain('One pawn six metres in front of her. No waves.', (w) => { spawnEnemy(w, 'pawn', v(0, 0, -SCENARIO_GROUP.distance)); }),
  empty: plain('Empty arena. Nothing spawns.', () => {}),
  gravity: plain('She starts 6 m up in an empty arena, to test falling and landing.', (w) => { w.player.pos = v(0, 6, 0); }),
  parry: plain('One pawn two metres away that winds up at once.', (w) => {
    const e = spawnEnemy(w, 'pawn', v(0, 0, -2.4));
    e.state = 'advance';
    e.hasToken = true;
  }),
  'pawn-panic': plain('Six pawns and a rook 5 m in front of her with 1 hp. Kill the rook and the pawns are scared.', (w) => {
    ring(w, SCENARIO_GROUP.panic, SCENARIO_GROUP.distance + 3);
    spawnEnemy(w, 'rook', v(0, 0, -5)).hp = 1;
  }),
  'rage-full': plain('Rage bar full, three pawns to fight.', (w) => {
    w.player.rage = TUNING.rage.max;
    ring(w, SCENARIO_GROUP.rage, 8);
  }),
  'anthem-full': plain('Anthem full, three pawns to fight.', (w) => {
    w.player.anthem = 100;
    ring(w, SCENARIO_GROUP.rage, 8);
  }),
  'motif-tempest-tonic': plain('Anthem full, Tempest Tonic starts at once, three pawns to fight.', (w) => {
    w.player.anthem = 100;
    ring(w, SCENARIO_GROUP.rage, 8);
    startMotif(w, 'tempest-tonic');
  }),
  'motif-tempest-ending': plain('Tempest Tonic four seconds before its end, so it is already armed. Three pawns to fight.', (w) => {
    w.player.anthem = 100;
    ring(w, SCENARIO_GROUP.rage, 8);
    startMotif(w, 'tempest-tonic');
    w.motif.time = w.motif.duration - 4;
  }),
  'motif-raucous-ritardando': plain('Anthem and Rage full, Raucous Ritardando starts at once, six pawns close to fight.', (w) => {
    w.player.anthem = 100;
    w.player.rage = TUNING.rage.max;
    ring(w, 6, 4);
    startMotif(w, 'raucous-ritardando');
  }),
  'motif-ritardando-armed': plain(
    'Raucous Ritardando at 600 damage, so it is armed, with Rage full. Ten enemies, one rook and one bishop among them.',
    (w) => {
    w.player.anthem = 100;
    w.player.rage = TUNING.rage.max;
    ring(w, 8, 8);
    spawnEnemy(w, 'rook', v(0, 0, -12));
    spawnEnemy(w, 'bishop', v(6, 0, -10));
    startMotif(w, 'raucous-ritardando');
    w.motif.progress = w.motif.goal;
    arm(w);
  }),
  'motif-discordant-crescendo': plain('Anthem full, Discordant Crescendo starts at once, six pawns to fight.', (w) => {
    w.player.anthem = 100;
    ring(w, 6, SCENARIO_GROUP.distance);
    startMotif(w, 'discordant-crescendo');
  }),
  'motif-crescendo-armed': plain(
    'Discordant Crescendo with all seven weapons done, 3 s left, so it is armed. Three pawns to fight.',
    (w) => {
    w.player.anthem = 100;
    ring(w, SCENARIO_GROUP.rage, 8);
    startMotif(w, 'discordant-crescendo');
    completeCrescendo(w);
    w.motif.time = w.motif.duration - 3;
  }),
  'rage-mode': plain('Discordant Crescendo in Rage Mode, 15 s to go. Three pawns to fight.', (w) => {
    w.player.anthem = 100;
    ring(w, SCENARIO_GROUP.rage, 8);
    startMotif(w, 'discordant-crescendo');
    completeCrescendo(w);
    beginEnding(w, 15);
  }),
  'motif-fury-fugue': plain('Anthem full, Fury Fugue starts at once, five pawns in its radius, two of them broken.', (w) => {
    w.player.anthem = 100;
    // Confused for good, so they stay put for the clips (a broken enemy would fight on after abuse.reel).
    for (const e of ring(w, 5, 6).slice(0, 2)) { e.hp = e.maxHp * TUNING.abuse.brokenAt; e.broken = true; e.confusedUntil = 1e9; }
    startMotif(w, 'fury-fugue');
  }),
  'motif-fury-armed': plain('Fury Fugue at 5 of 5 Abuses, so it is armed. Five pawns and a rook, all in its radius.', (w) => {
    w.player.anthem = 100;
    ring(w, 5, 6);
    spawnEnemy(w, 'rook', v(0, 0, -8));
    startMotif(w, 'fury-fugue');
    w.motif.progress = 5;
    arm(w);
  }),
  'motif-vengeful-vibrato': plain('Anthem full, Vengeful Vibrato starts at once, five pawns to block.', (w) => {
    w.player.anthem = 100;
    ring(w, 5, 6);
    startMotif(w, 'vengeful-vibrato');
  }),
  'motif-vibrato-armed': plain('Vengeful Vibrato at 150 blocked damage, so it is armed. Three pawns, one of them broken in reach.', (w) => {
    w.player.anthem = 100;
    ring(w, 3, 6);
    const broken = spawnEnemy(w, 'pawn', v(0, 0, -2));
    broken.hp = broken.maxHp * TUNING.abuse.brokenAt;
    broken.broken = true;
    broken.confusedUntil = 1e9;   // stays put for the clips
    startMotif(w, 'vengeful-vibrato');
    w.motif.progress = 150;
    arm(w);
  })
};

for (let n = 1; n <= WAVES.length; n++) {
  SCENARIOS[`wave-${n}`] = plain(`Wave ${n} only. Clearing it does not start the next wave.`, (w) => {
    startWave(w, n);
    w.wave.single = true;
  });
}

// One enemy of each new type, alone, six metres in front of her (ranged: 13 m, outside its spacing ring).
for (const [type, dist] of [['shieldPawn', 6], ['rangedPawn', 13], ['rook', 6], ['bishop', 10]]) {
  SCENARIOS[`spawn-${type}`] = plain(`One ${type}, ${dist} m in front of her. No waves.`, (w) => {
    spawnEnemy(w, type, v(0, 0, -dist));
  });
}

SCENARIOS['spawn-leadPawn'] = plain('One lead pawn 6 m in front of her, with four pawns around it.', (w) => {
  const lead = spawnEnemy(w, 'leadPawn', v(0, 0, -6));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    spawnEnemy(w, 'pawn', v(lead.pos.x + Math.cos(a) * 2.5, 0, lead.pos.z + Math.sin(a) * 2.5));
  }
});

// Three pawns with one quirk, 6 m away, their first idle act due in 0.5 s.
for (const name of Object.keys(QUIRKS)) {
  SCENARIOS[`quirk-${name}`] = plain(`Three pawns, all ${name}, 6 m in front of her. The first act is due at once.`, (w) => {
    for (const e of ring(w, 3, 6)) { e.quirk = name; e.ai.actT = 0.5; }
  });
}

// One pawn five metres in front of her that only uses this move (shield bash: a shield pawn).
for (const name of ['slash', 'thrust', 'combo', 'spin', 'leap', 'feint']) {
  SCENARIOS[`enemy-${name}`] = plain(`One pawn 5 m in front of her, using only ${name}.`, (w) => {
    const e = spawnEnemy(w, 'pawn', v(0, 0, -5));
    e.ai.onlyMove = name;
    e.state = 'advance';
    e.hasToken = true;
  });
}
SCENARIOS['enemy-bash'] = plain('One shield pawn 5 m in front of her, using only its bash.', (w) => {
  const e = spawnEnemy(w, 'shieldPawn', v(0, 0, -5));
  e.ai.onlyMove = 'bash';
  e.state = 'advance';
  e.hasToken = true;
});
SCENARIOS['enemy-rook-stomp'] = plain('One rook 3 m in front of her, using only its stomp.', (w) => {
  const r = spawnEnemy(w, 'rook', v(0, 0, -3));
  r.ai.onlyMove = 'stomp';
});
SCENARIOS['enemy-bishop-fly'] = plain('One bishop 10 m in front of her, taking off at once for a flight over her.', (w) => {
  const b = spawnEnemy(w, 'bishop', v(0, 0, -10));
  b.ai.flyCd = 0;
});
SCENARIOS['enemy-enraged'] = plain('Three pawns 6 m away, all antagonized at once.', (w) => {
  for (const e of ring(w, 3, 6)) antagonize(w, e);
});
SCENARIOS['enemy-dazed'] = plain('One pawn 2 m in front of her, dazed for 1.5 s.', (w) => {
  const e = spawnEnemy(w, 'pawn', v(0, 0, -2));
  e.state = 'dazed';
  e.stateTime = 0;
  e.dazeTime = 1.5;
});

SCENARIOS.sylladex = plain('Cards come down, three pawns to throw them at. No waves.', (w) => {
  rainCards(w, 8);
  ring(w, SCENARIO_GROUP.weapon, 9);
});

SCENARIOS.mixed = plain('Three pawns, one shield pawn and one ranged pawn, all at once. No waves.', (w) => {
  const spots = [['pawn', 6, 0], ['pawn', 6, 2.1], ['pawn', 6, -2.1], ['shieldPawn', 6, 0.5], ['rangedPawn', 13, -0.5]];
  for (const [type, dist, a] of spots) {
    spawnEnemy(w, type, v(Math.sin(a) * dist, 0, -Math.cos(a) * dist));
  }
});

for (const id of [...WEAPON_ORDER, HAND]) {
  SCENARIOS[`weapon-${id}`] = plain(`Three pawns, held weapon ${id}.`, (w) => {
    w.player.weapon = id;
    ring(w, SCENARIO_GROUP.weapon, SCENARIO_GROUP.distance);
  });
  for (let n = 1; n <= ABUSES[id].length; n++) {
    SCENARIOS[`abuse-${id}-${n}`] = plain(`One broken pawn in reach, held weapon ${id}, Abuse clip ${n} forced.`, (w) => {
      w.player.weapon = id;
      w.debug.forceAbuse = n;
      const e = spawnEnemy(w, 'pawn', v(0, 0, -2));
      e.hp = e.maxHp * TUNING.abuse.brokenAt;
      e.broken = true;
      e.confusedUntil = 1e9;   // stays put for the clip
    });
  }
}

export function applyScenario(world, name) {
  const s = SCENARIOS[name];
  if (!s) {
    throw new Error(`Unknown scenario "${name}". Scenarios: ${Object.keys(SCENARIOS).join(', ')}`);
  }
  s.setup(world);
}
