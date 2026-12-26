// Bow: precise. Quick arrows, a charged aimed shot, and weak-spot headshots (3x).
// Shot fields: type, speed (m/s), damage, spread (degrees), blast, gravity, pierce, count, headMult,
// chargeable (aimed shots scale with charge), dir ('up' | 'down', else along the aim), drift, recoil (m/s), life (s).
// Moves with reach 0 fire only; moves with reach > 0 also swing.
const ARROW = { type: 'arrow', speed: 60, damage: 12, spread: 0, blast: null, gravity: 0, pierce: false, count: 1, headMult: 3, life: 3 };
const arrow = (o) => ({ ...ARROW, ...o });

export const bow = {
  id: 'bow', name: 'Bow', ranged: true,
  start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW' },
  moves: {
    L1: { clip: 'bow_L1', startup: 0.12, active: 0.06, recovery: 0.2, damage: 12, reach: 0, arc: 360, knock: 0, lift: 0, lunge: 0, hitstop: 0.03, shot: arrow({}), next: { light: 'L2', heavy: 'E1' } },
    L2: { clip: 'bow_L2', startup: 0.1, active: 0.06, recovery: 0.18, damage: 12, reach: 0, arc: 360, knock: 0, lift: 0, lunge: 0, hitstop: 0.03, shot: arrow({}), next: { light: 'L3', heavy: 'E1' } },
    L3: { clip: 'bow_L3', startup: 0.12, active: 0.06, recovery: 0.2, damage: 12, reach: 0, arc: 360, knock: 0, lift: 0, lunge: 0, hitstop: 0.03, shot: arrow({}), next: { light: 'L4', heavy: 'E1' } },
    L4: { clip: 'bow_L4', startup: 0.16, active: 0.08, recovery: 0.36, damage: 12, reach: 0, arc: 360, knock: 0, lift: 0, lunge: 0, hitstop: 0.05, shot: arrow({ count: 2, spread: 2, damage: 10 }), next: {} },
    H1: { clip: 'bow_H1', startup: 0.22, active: 0.06, recovery: 0.34, damage: 12, reach: 0, arc: 360, knock: 0, lift: 0, lunge: 0, hitstop: 0.04, shot: arrow({ chargeable: true }), next: { heavy: 'H2' } },
    H2: { clip: 'bow_H2', startup: 0.2, active: 0.06, recovery: 0.4, damage: 10, reach: 0, arc: 360, knock: 0, lift: 0, lunge: 0, hitstop: 0.04, shot: arrow({ count: 2, spread: 2, damage: 10 }), next: {} },
    E1: { clip: 'bow_E1', startup: 0.16, active: 0.08, recovery: 0.3, damage: 14, reach: 0, arc: 360, knock: 0, lift: 0, lunge: 0, hitstop: 0.05, shot: arrow({ damage: 14, pierce: true }), next: {} },
    E2: { clip: 'bow_E2', startup: 0.2, active: 0.08, recovery: 0.36, damage: 8, reach: 0, arc: 360, knock: 0, lift: 0, lunge: 0, hitstop: 0.05, shot: arrow({ count: 3, spread: 4, damage: 8 }), next: {} },
    LA: { clip: 'bow_LA', startup: 0.2, active: 0.12, recovery: 0.36, damage: 12, reach: 2.4, arc: 80, knock: 0, lift: 10, lunge: 0, hitstop: 0.08, next: { light: 'A1' } },
    A1: { clip: 'bow_A1', startup: 0.1, active: 0.06, recovery: 0.2, damage: 12, reach: 0, arc: 360, knock: 0, lift: 2, lunge: 0, hitstop: 0.03, shot: arrow({}), next: { light: 'A2', heavy: 'AS' } },
    A2: { clip: 'bow_A2', startup: 0.1, active: 0.06, recovery: 0.22, damage: 12, reach: 0, arc: 360, knock: 0, lift: 2, lunge: 0, hitstop: 0.03, shot: arrow({}), next: { light: 'A1', heavy: 'AS' } },
    AS: { clip: 'bow_AS', startup: 0.18, active: 0.08, recovery: 0.4, damage: 8, reach: 0, arc: 360, knock: 0, lift: -6, lunge: 0, hitstop: 0.04, shot: arrow({ count: 4, spread: 12, damage: 8, dir: 'down', speed: 50 }), next: {} },
    SW: { clip: 'bow_SW', startup: 0.12, active: 0.1, recovery: 0.3, damage: 8, reach: 2.2, arc: 180, knock: 6, lift: 0, lunge: 0.4, hitstop: 0.06, shot: arrow({ damage: 6 }), next: { light: 'L2', heavy: 'E1' } }
  }
};
