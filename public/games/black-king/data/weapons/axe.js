// Solid and weighty: slow start-ups, long hit-stop. `breaksBlock` is on every heavy move. Fields as in whip.js.
export const axe = {
  id: 'axe', name: 'Axe', start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW' },
  moves: {
    L1: { clip: 'axe_L1', startup: 0.22, active: 0.1, recovery: 0.3, damage: 16, reach: 2.6, arc: 110, knock: 3, lift: 0, lunge: 0.9, hitstop: 0.08, next: { light: 'L2', heavy: 'E1' } },
    L2: { clip: 'axe_L2', startup: 0.2, active: 0.1, recovery: 0.3, damage: 16, reach: 2.6, arc: 110, knock: 3, lift: 0, lunge: 0.9, hitstop: 0.08, next: { light: 'L3', heavy: 'E1' } },
    L3: { clip: 'axe_L3', startup: 0.24, active: 0.1, recovery: 0.34, damage: 18, reach: 2.7, arc: 120, knock: 4, lift: 0, lunge: 1, hitstop: 0.09, next: { light: 'L4', heavy: 'E2' } },
    L4: { clip: 'axe_L4', startup: 0.34, active: 0.12, recovery: 0.5, damage: 30, reach: 2.8, arc: 90, knock: 10, lift: 3, lunge: 1.2, hitstop: 0.14, next: {} },
    H1: { clip: 'axe_H1', startup: 0.4, active: 0.12, recovery: 0.46, damage: 34, reach: 2.8, arc: 90, knock: 6, lift: 0, lunge: 1, hitstop: 0.14, breaksBlock: true, next: { heavy: 'H2' } },
    H2: { clip: 'axe_H2', startup: 0.46, active: 0.14, recovery: 0.6, damage: 46, reach: 3, arc: 140, knock: 13, lift: 4, lunge: 1.4, hitstop: 0.18, breaksBlock: true, next: {} },
    E1: { clip: 'axe_E1', startup: 0.34, active: 0.12, recovery: 0.5, damage: 30, reach: 2.8, arc: 160, knock: 8, lift: 0, lunge: 0.8, hitstop: 0.13, breaksBlock: true, next: {} },
    E2: { clip: 'axe_E2', startup: 0.38, active: 0.14, recovery: 0.56, damage: 40, reach: 2.8, arc: 70, knock: 3, lift: -10, lunge: 1, hitstop: 0.17, breaksBlock: true, next: {} },
    LA: { clip: 'axe_LA', startup: 0.28, active: 0.12, recovery: 0.4, damage: 20, reach: 2.6, arc: 70, knock: 0, lift: 10, lunge: 0.6, hitstop: 0.12, next: { light: 'A1' } },
    A1: { clip: 'axe_A1', startup: 0.16, active: 0.1, recovery: 0.26, damage: 15, reach: 2.6, arc: 120, knock: 0, lift: 3, lunge: 0.6, hitstop: 0.08, next: { light: 'A2', heavy: 'AS' } },
    A2: { clip: 'axe_A2', startup: 0.18, active: 0.1, recovery: 0.28, damage: 17, reach: 2.6, arc: 120, knock: 1, lift: 3, lunge: 0.6, hitstop: 0.09, next: { light: 'A1', heavy: 'AS' } },
    AS: { clip: 'axe_AS', startup: 0.26, active: 0.16, recovery: 0.54, damage: 36, reach: 3, arc: 360, knock: 6, lift: -18, lunge: 0, hitstop: 0.16, breaksBlock: true, next: {} },
    SW: { clip: 'axe_SW', startup: 0.14, active: 0.12, recovery: 0.34, damage: 20, reach: 2.8, arc: 180, knock: 4, lift: 0, lunge: 1, hitstop: 0.1, next: { light: 'L2', heavy: 'E1' } }
  }
};
