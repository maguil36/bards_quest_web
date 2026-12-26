// Dual knife: fast and close. Short reach, long lunges that stick her to the target, tiny knock and hit-stop.
// Lights hit twice (`hits: 2`), each hit for `damage`. Fields as in whip.js, plus `hits` (hits per enemy per move).
export const dualKnife = {
  id: 'dualKnife', name: 'Dual Knife', start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW' },
  moves: {
    L1: { clip: 'dualKnife_L1', startup: 0.07, active: 0.12, recovery: 0.18, damage: 5, hits: 2, reach: 1.7, arc: 110, knock: 0.4, lift: 0, lunge: 1.2, hitstop: 0.02, next: { light: 'L2', heavy: 'E1' } },
    L2: { clip: 'dualKnife_L2', startup: 0.06, active: 0.12, recovery: 0.18, damage: 5, hits: 2, reach: 1.7, arc: 110, knock: 0.4, lift: 0, lunge: 1.4, hitstop: 0.02, next: { light: 'L3', heavy: 'E1' } },
    L3: { clip: 'dualKnife_L3', startup: 0.08, active: 0.12, recovery: 0.18, damage: 5, hits: 2, reach: 1.7, arc: 120, knock: 0.4, lift: 0, lunge: 1.6, hitstop: 0.02, next: { light: 'L4', heavy: 'E2' } },
    L4: { clip: 'dualKnife_L4', startup: 0.09, active: 0.12, recovery: 0.22, damage: 5, hits: 2, reach: 1.8, arc: 120, knock: 1.0, lift: 0, lunge: 2.0, hitstop: 0.03, next: {} },
    H1: { clip: 'dualKnife_H1', startup: 0.09, active: 0.14, recovery: 0.3, damage: 10, hits: 2, reach: 2.0, arc: 100, knock: 1.5, lift: 0, lunge: 2.0, hitstop: 0.05, next: { heavy: 'H2' } },
    H2: { clip: 'dualKnife_H2', startup: 0.1, active: 0.3, recovery: 0.4, damage: 4, hits: 5, reach: 1.8, arc: 180, knock: 0.5, lift: 0, lunge: 0.8, hitstop: 0.03, next: {} },
    E1: { clip: 'dualKnife_E1', startup: 0.08, active: 0.14, recovery: 0.24, damage: 5, hits: 2, reach: 1.8, arc: 150, knock: 1, lift: 0, lunge: 1.5, hitstop: 0.03, next: { heavy: 'H2' } },
    E2: { clip: 'dualKnife_E2', startup: 0.1, active: 0.14, recovery: 0.3, damage: 8, hits: 2, reach: 1.9, arc: 90, knock: 2, lift: 0, lunge: 1.4, hitstop: 0.06, next: {} },
    LA: { clip: 'dualKnife_LA', startup: 0.09, active: 0.12, recovery: 0.3, damage: 5, hits: 2, reach: 1.9, arc: 90, knock: 0.2, lift: 8, lunge: 0.8, hitstop: 0.04, next: { light: 'A1' } },
    A1: { clip: 'dualKnife_A1', startup: 0.07, active: 0.12, recovery: 0.18, damage: 5, hits: 2, reach: 1.8, arc: 140, knock: 0.3, lift: 2, lunge: 0.8, hitstop: 0.03, next: { light: 'A2', heavy: 'AS' } },
    A2: { clip: 'dualKnife_A2', startup: 0.07, active: 0.12, recovery: 0.2, damage: 5, hits: 2, reach: 1.8, arc: 140, knock: 0.3, lift: 2, lunge: 0.8, hitstop: 0.03, next: { light: 'A1', heavy: 'AS' } },
    AS: { clip: 'dualKnife_AS', startup: 0.12, active: 0.14, recovery: 0.3, damage: 14, reach: 2.0, arc: 180, knock: 1, lift: -14, lunge: 0, hitstop: 0.08, next: {} },
    SW: { clip: 'dualKnife_SW', startup: 0.05, active: 0.12, recovery: 0.2, damage: 5, hits: 2, reach: 1.8, arc: 180, knock: 0.3, lift: 0, lunge: 1.2, hitstop: 0.02, next: { light: 'L2', heavy: 'E1' } }
  }
};
