// Polearm: crowd control. Long reach, wide arcs, and 360 degree sweeps that push groups back. Fields as in whip.js.
export const polearm = {
  id: 'polearm', name: 'Polearm', start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW' },
  moves: {
    L1: { clip: 'polearm_L1', startup: 0.17, active: 0.12, recovery: 0.28, damage: 10, reach: 2.9, arc: 150, knock: 2.5, lift: 0, lunge: 0.3, hitstop: 0.03, next: { light: 'L2', heavy: 'E1' } },
    L2: { clip: 'polearm_L2', startup: 0.15, active: 0.12, recovery: 0.28, damage: 10, reach: 2.9, arc: 150, knock: 2.5, lift: 0, lunge: 0.3, hitstop: 0.03, next: { light: 'L3', heavy: 'E1' } },
    L3: { clip: 'polearm_L3', startup: 0.2, active: 0.16, recovery: 0.3, damage: 10, reach: 3.1, arc: 360, knock: 4, lift: 0, lunge: 0, hitstop: 0.04, next: { light: 'L4', heavy: 'E2' } },
    L4: { clip: 'polearm_L4', startup: 0.26, active: 0.14, recovery: 0.4, damage: 18, reach: 3.5, arc: 90, knock: 9, lift: 2, lunge: 0.6, hitstop: 0.08, next: {} },
    H1: { clip: 'polearm_H1', startup: 0.3, active: 0.12, recovery: 0.42, damage: 22, reach: 3.5, arc: 20, knock: 6, lift: 0, lunge: 1.0, hitstop: 0.08, next: { heavy: 'H2' } },
    H2: { clip: 'polearm_H2', startup: 0.34, active: 0.18, recovery: 0.5, damage: 24, reach: 3.1, arc: 360, knock: 10, lift: 0, lunge: 0, hitstop: 0.1, next: {} },
    E1: { clip: 'polearm_E1', startup: 0.3, active: 0.14, recovery: 0.44, damage: 16, reach: 3.1, arc: 180, knock: 6, lift: 0, lunge: 0.2, hitstop: 0.08, next: { heavy: 'H2' } },
    E2: { clip: 'polearm_E2', startup: 0.3, active: 0.2, recovery: 0.46, damage: 16, reach: 3.3, arc: 360, knock: 7, lift: 3, lunge: 0, hitstop: 0.08, next: {} },
    LA: { clip: 'polearm_LA', startup: 0.24, active: 0.12, recovery: 0.38, damage: 12, reach: 2.9, arc: 60, knock: 0, lift: 9, lunge: 0, hitstop: 0.07, next: { light: 'A1' } },
    A1: { clip: 'polearm_A1', startup: 0.12, active: 0.12, recovery: 0.24, damage: 9, reach: 2.9, arc: 120, knock: 1, lift: 3, lunge: 0.5, hitstop: 0.04, next: { light: 'A2', heavy: 'AS' } },
    A2: { clip: 'polearm_A2', startup: 0.12, active: 0.14, recovery: 0.26, damage: 10, reach: 3.1, arc: 360, knock: 2, lift: 3, lunge: 0, hitstop: 0.04, next: { light: 'A1', heavy: 'AS' } },
    AS: { clip: 'polearm_AS', startup: 0.2, active: 0.16, recovery: 0.42, damage: 18, reach: 3.1, arc: 180, knock: 4, lift: -14, lunge: 0, hitstop: 0.09, next: {} },
    SW: { clip: 'polearm_SW', startup: 0.1, active: 0.14, recovery: 0.3, damage: 10, reach: 2.9, arc: 180, knock: 3, lift: 0, lunge: 0.3, hitstop: 0.04, next: { light: 'L2', heavy: 'E1' } }
  }
};
