// RPG: slow, loud, area damage. Light is a tube smack; heavy fires. Rockets drift, and each shot kicks her back.
// Shot fields as in bow.js. `recoil` (m/s, opposite the shot) can lift her into a rocket jump in the air.
const ROCKET = {
  type: 'rocket', speed: 22, damage: 10, spread: 5, blast: { radius: 4.5, damage: 35 }, gravity: 0,
  pierce: false, count: 1, headMult: 1, life: 6, drift: 4, recoil: 9
};
const rocket = (o) => ({ ...ROCKET, ...o });
const smack = (o) => ({ reach: 2.4, arc: 120, knock: 6, lift: 0, lunge: 0, ...o });

export const rpg = {
  id: 'rpg', name: 'RPG', ranged: true,
  start: { light: 'L1', heavy: 'H1', launcher: 'LA', airLight: 'A1', airHeavy: 'AS', swap: 'SW' },
  moves: {
    L1: { clip: 'rpg_L1', startup: 0.14, active: 0.1, recovery: 0.26, damage: 9, hitstop: 0.05, ...smack({}), next: { light: 'L2', heavy: 'E1' } },
    L2: { clip: 'rpg_L2', startup: 0.14, active: 0.1, recovery: 0.26, damage: 9, hitstop: 0.05, ...smack({ arc: 140 }), next: { light: 'L3', heavy: 'E1' } },
    L3: { clip: 'rpg_L3', startup: 0.18, active: 0.1, recovery: 0.3, damage: 10, hitstop: 0.06, ...smack({ arc: 100, knock: 8 }), next: { light: 'L4', heavy: 'E2' } },
    L4: { clip: 'rpg_L4', startup: 0.26, active: 0.12, recovery: 0.44, damage: 14, hitstop: 0.1, ...smack({ arc: 160, knock: 12, lift: 3 }), next: {} },
    H1: { clip: 'rpg_H1', startup: 0.3, active: 0.06, recovery: 0.9, damage: 10, reach: 0, arc: 360, knock: 0, lift: 0, lunge: 0, hitstop: 0.06, shot: rocket({}), next: {} },
    H2: { clip: 'rpg_H2', startup: 0.34, active: 0.06, recovery: 0.9, damage: 10, reach: 0, arc: 360, knock: 0, lift: 0, lunge: 0, hitstop: 0.06, shot: rocket({ speed: 26, spread: 3, recoil: 11, drift: 2 }), next: {} },
    E1: { clip: 'rpg_E1', startup: 0.2, active: 0.08, recovery: 0.7, damage: 10, hitstop: 0.08, ...smack({ reach: 2.4, arc: 140, knock: 8 }), shot: rocket({ spread: 0, recoil: 6, drift: 0 }), next: {} },
    E2: { clip: 'rpg_E2', startup: 0.26, active: 0.08, recovery: 0.8, damage: 10, reach: 0, arc: 360, knock: 0, lift: 0, lunge: 0, hitstop: 0.08, shot: rocket({ speed: 20, spread: 3, recoil: 8 }), next: {} },
    LA: { clip: 'rpg_LA', startup: 0.24, active: 0.06, recovery: 0.8, damage: 10, reach: 0, arc: 360, knock: 0, lift: 0, lunge: 0, hitstop: 0.06, shot: rocket({ dir: 'up', speed: 20, gravity: 9.8, spread: 0, recoil: 0, drift: 0 }), next: {} },
    A1: { clip: 'rpg_A1', startup: 0.14, active: 0.1, recovery: 0.28, damage: 10, hitstop: 0.05, ...smack({ lift: 2 }), next: { light: 'A2', heavy: 'AS' } },
    A2: { clip: 'rpg_A2', startup: 0.14, active: 0.1, recovery: 0.28, damage: 10, hitstop: 0.05, ...smack({ lift: 2, arc: 140 }), next: { light: 'A1', heavy: 'AS' } },
    AS: { clip: 'rpg_AS', startup: 0.2, active: 0.06, recovery: 0.8, damage: 10, reach: 0, arc: 360, knock: 0, lift: 0, lunge: 0, hitstop: 0.06, shot: rocket({ dir: 'down', speed: 24, spread: 0, recoil: 8, drift: 0 }), next: {} },
    SW: { clip: 'rpg_SW', startup: 0.12, active: 0.1, recovery: 0.34, damage: 9, hitstop: 0.06, ...smack({ reach: 2.6, arc: 180, knock: 10, lunge: 0.5 }), shot: null, next: { light: 'L2', heavy: 'E1' } }
  }
};
