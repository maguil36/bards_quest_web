// Ball and chain: slow, huge, crushing. Lights hit for 30 with long start-ups and wide sweeps. Heavies break blocks.
// Fields as in whip.js. Every move costs 3 shield (shieldCost), and the heavy moves break blocks outright.
export const ballAndChain = {
  id: 'ballAndChain', name: 'Ball and Chain', start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW' },
  moves: {
    L1: { clip: 'ballAndChain_L1', startup: 0.5, active: 0.14, recovery: 0.6, damage: 30, reach: 4.5, arc: 240, knock: 4, lift: 0, lunge: 0.4, hitstop: 0.1, shieldCost: 3, next: { light: 'L2', heavy: 'E1' } },
    L2: { clip: 'ballAndChain_L2', startup: 0.45, active: 0.14, recovery: 0.6, damage: 30, reach: 4.5, arc: 260, knock: 4, lift: 0, lunge: 0.4, hitstop: 0.1, shieldCost: 3, next: { light: 'L3', heavy: 'E1' } },
    L3: { clip: 'ballAndChain_L3', startup: 0.5, active: 0.16, recovery: 0.62, damage: 30, reach: 4.8, arc: 300, knock: 5, lift: 0, lunge: 0.3, hitstop: 0.12, shieldCost: 3, next: { light: 'L4', heavy: 'E2' } },
    L4: { clip: 'ballAndChain_L4', startup: 0.6, active: 0.18, recovery: 0.7, damage: 30, reach: 5, arc: 360, knock: 9, lift: 3, lunge: 0.5, hitstop: 0.16, shieldCost: 3, next: {} },
    H1: { clip: 'ballAndChain_H1', startup: 0.8, active: 0.18, recovery: 0.8, damage: 60, reach: 4.2, arc: 200, knock: 10, lift: 2, lunge: 0.4, hitstop: 0.2, shieldCost: 3, breaksBlock: true, next: { heavy: 'H2' } },
    H2: { clip: 'ballAndChain_H2', startup: 1.1, active: 0.22, recovery: 1.0, damage: 90, reach: 5, arc: 300, knock: 18, lift: 5, lunge: 0.6, hitstop: 0.3, shieldCost: 3, breaksBlock: true, next: {} },
    E1: { clip: 'ballAndChain_E1', startup: 0.85, active: 0.18, recovery: 0.8, damage: 60, reach: 4.5, arc: 300, knock: 10, lift: 0, lunge: 0.4, hitstop: 0.2, shieldCost: 3, breaksBlock: true, next: { heavy: 'H2' } },
    E2: { clip: 'ballAndChain_E2', startup: 0.95, active: 0.2, recovery: 0.9, damage: 75, reach: 4.8, arc: 360, knock: 12, lift: 4, lunge: 0.4, hitstop: 0.25, shieldCost: 3, breaksBlock: true, next: {} },
    LA: { clip: 'ballAndChain_LA', startup: 0.7, active: 0.16, recovery: 0.7, damage: 45, reach: 4.5, arc: 200, knock: 0, lift: 10, lunge: 0.3, hitstop: 0.15, shieldCost: 3, next: { light: 'A1' } },
    A1: { clip: 'ballAndChain_A1', startup: 0.5, active: 0.14, recovery: 0.5, damage: 30, reach: 4.5, arc: 240, knock: 0, lift: 2, lunge: 0.3, hitstop: 0.1, shieldCost: 3, next: { light: 'A2', heavy: 'AS' } },
    A2: { clip: 'ballAndChain_A2', startup: 0.5, active: 0.14, recovery: 0.5, damage: 30, reach: 4.5, arc: 300, knock: 2, lift: 2, lunge: 0.3, hitstop: 0.1, shieldCost: 3, next: { light: 'A1', heavy: 'AS' } },
    AS: { clip: 'ballAndChain_AS', startup: 0.55, active: 0.2, recovery: 0.9, damage: 80, reach: 4, arc: 360, knock: 8, lift: -20, lunge: 0, hitstop: 0.25, shieldCost: 3, breaksBlock: true, next: {} },
    SW: { clip: 'ballAndChain_SW', startup: 0.4, active: 0.16, recovery: 0.6, damage: 30, reach: 4.5, arc: 300, knock: 3, lift: 0, lunge: 0.4, hitstop: 0.1, shieldCost: 3, next: { light: 'L2', heavy: 'E1' } }
  }
};
