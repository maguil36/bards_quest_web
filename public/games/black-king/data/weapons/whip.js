// Move fields (see docs/game-black-king-contracts.md): clip, startup/active/recovery (s), damage, reach (m), arc (degrees),
// knock (m/s away), lift (m/s up), lunge (m), hitstop (s), next: { light, heavy }, grab.
export const whip = {
  id: 'whip', name: 'Whip', start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW' },
  moves: {
    L1: { clip: 'whip_L1', startup: 0.14, active: 0.1, recovery: 0.24, damage: 8, reach: 5, arc: 70, knock: 1, lift: 0, lunge: 0.4, hitstop: 0.03, next: { light: 'L2', heavy: 'E1' } },
    L2: { clip: 'whip_L2', startup: 0.12, active: 0.1, recovery: 0.24, damage: 8, reach: 5, arc: 70, knock: 1, lift: 0, lunge: 0.4, hitstop: 0.03, next: { light: 'L3', heavy: 'E1' } },
    L3: { clip: 'whip_L3', startup: 0.14, active: 0.14, recovery: 0.28, damage: 9, reach: 4.5, arc: 360, knock: 2, lift: 0, lunge: 0, hitstop: 0.04, next: { light: 'L4', heavy: 'E2' } },
    L4: { clip: 'whip_L4', startup: 0.22, active: 0.12, recovery: 0.42, damage: 16, reach: 6, arc: 40, knock: 7, lift: 2, lunge: 0.6, hitstop: 0.07, next: {} },
    H1: { clip: 'whip_H1', startup: 0.24, active: 0.12, recovery: 0.36, damage: 10, reach: 8, arc: 30, knock: 0, lift: 0, lunge: 0, hitstop: 0.06, grab: 'pull', next: { heavy: 'H2' } },
    H2: { clip: 'whip_H2', startup: 0.26, active: 0.14, recovery: 0.46, damage: 20, reach: 4, arc: 90, knock: 14, lift: 4, lunge: 0, hitstop: 0.08, grab: 'throw', next: {} },
    E1: { clip: 'whip_E1', startup: 0.2, active: 0.12, recovery: 0.4, damage: 14, reach: 5, arc: 120, knock: 0, lift: 0, lunge: 0, hitstop: 0.06, grab: 'pull', next: { heavy: 'H2' } },
    E2: { clip: 'whip_E2', startup: 0.24, active: 0.2, recovery: 0.46, damage: 18, reach: 5.5, arc: 360, knock: 6, lift: 3, lunge: 0, hitstop: 0.07, next: {} },
    LA: { clip: 'whip_LA', startup: 0.2, active: 0.1, recovery: 0.36, damage: 10, reach: 5, arc: 50, knock: 0, lift: 9, lunge: 0, hitstop: 0.06, next: { light: 'A1' } },
    A1: { clip: 'whip_A1', startup: 0.1, active: 0.1, recovery: 0.2, damage: 8, reach: 5, arc: 90, knock: 0, lift: 3, lunge: 0.5, hitstop: 0.04, next: { light: 'A2', heavy: 'AS' } },
    A2: { clip: 'whip_A2', startup: 0.1, active: 0.12, recovery: 0.24, damage: 9, reach: 5, arc: 360, knock: 1, lift: 3, lunge: 0, hitstop: 0.04, next: { light: 'A1', heavy: 'AS' } },
    AS: { clip: 'whip_AS', startup: 0.18, active: 0.16, recovery: 0.4, damage: 16, reach: 5, arc: 90, knock: 2, lift: -14, lunge: 0, hitstop: 0.08, next: {} },
    SW: { clip: 'whip_SW', startup: 0.08, active: 0.12, recovery: 0.26, damage: 10, reach: 5.5, arc: 180, knock: 1, lift: 0, lunge: 0.3, hitstop: 0.04, next: { light: 'L2', heavy: 'E1' } }
  }
};
