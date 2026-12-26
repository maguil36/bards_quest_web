// visuals.js: colours, camera, budget and clip names for the renderer. Edit here, not in render/.
// The renderer reads these at use time.

export const WEAPON_VISUALS = {
  whip: { color: 0xd9487a, radius: 3.0, arc: 200 },
  polearm: { color: 0x7fb7ff, radius: 3.2, arc: 150 },
  dualKnife: { color: 0xf5f0a0, radius: 1.8, arc: 110 },
  rpg: { color: 0xff8a3d, radius: 2.6, arc: 90 },
  bow: { color: 0x8fe39a, radius: 2.2, arc: 60 },
  ballAndChain: { color: 0xb08cff, radius: 3.4, arc: 260 },
  axe: { color: 0xffd34d, radius: 2.8, arc: 120 }
};

export const ENEMY_COLORS = {
  pawn: 0xe8e2d0,
  shield: 0x9aa7b8,
  ranged: 0x6ec3c9,
  rook: 0x7d6a58,
  bishop: 0x8f6fc4
};

// What each enemy type holds (weapon meshes in render/rig.js).
export const ENEMY_WEAPONS = { pawn: 'pawnSword', shield: 'pawnSword' };

export const PLAYER_COLOR = 0x2a2f4a;
export const PLAYER_ACCENT = 0xffd34d;

export const COLORS = {
  inkOutline: 0x1a1224,
  brokenOutline: 0xb35cff,
  antagonized: 0xff3b3b,
  invincible: 0xffd34d,
  skyTop: 0x4f8fd6,
  skyHorizon: 0xdcecff,
  skyBottom: 0xfff1cf,
  sun: 0xfff4c2,
  fog: 0xcfe6ff,
  checkWarm: 0xf1dfb0,
  checkCool: 0x9cc7e0,
  edgeGlow: 0xffe08a,
  wallGold: 0xffd66b,
  islandStone: 0xb9b0c4,
  islandGrass: 0x8fbf7a,
  cloud: 0xffffff,
  cloudLit: 0xffffff,
  cloudShade: 0x8ea7dc,
  skyZenith: 0x2f6fc4,
  sunHalo: 0xffe9a0,
  spiro: 0xffd76a,
  petal: 0xff8fbf,
  mote: 0xffe066,
  tileWarm: 0xefcd86,
  tileCool: 0x8cc0e8,
  inlayGold: 0xffd45a,
  inlayHi: 0xfff4b8,
  wallPanel: 0xffe39a,
  castleLight: 0xf7e7c4,
  castleDark: 0x6d5f7e,
  hexGreen: 0x7dffb0,
  spellPurple: 0xc77dff,
  statusGold: 0xffe066,
  statusPurple: 0xb35cff,
  statusRed: 0xff5a5a,
  statusBlue: 0x7de8ff,
  smoke: 0xd9d4cc,
  slashHot: 0xfff8d0
};

export const CAMERA = {
  distance: 6.5, height: 1.4, pitch: 0.28, minPitch: -0.2, maxPitch: 0.9,
  fov: 55, near: 0.1, far: 900, lag: 9,
  pullMaxExtra: 3.5, pullEnemies: 12, pullRadius: 12,
  lockYawRate: 6, shakeMax: 0.45, shakeDecay: 2.6
};

// Impulse per event for the camera shake (0..1, scaled by CAMERA.shakeMax).
export const SHAKE = { heavyHit: 0.35, hit: 0.1, playerHurt: 0.3, explosion: 0.6, abuseHit: 0.4, land: 0.12, parry: 0.2, shock: 0.45 };

// Alexis's clip names in anims/index.js.
export const CLIP_NAMES = {
  idle: 'idle', run: 'run', jump: 'jump', airJump: 'airJump', fall: 'fall', land: 'land', hurt: 'hurt', block: 'block',
  parry: 'parry', dodge: 'dodge', dead: 'death', taunt: 'taunt', heal: 'heal'
};

// Enemy state -> clip. `move` replaces the state's clip while the enemy is moving.
export const ENEMY_CLIPS = {
  idle: { clip: 'pawn_idle', move: 'pawn_walk' }, circle: { clip: 'pawn_idle', move: 'pawn_circle' },
  advance: { clip: 'pawn_run' }, windup: { clip: 'pawn_windup' }, strike: { clip: 'pawn_strike' },
  recover: { clip: 'pawn_recover' }, flinch: { clip: 'pawn_flinch' }, launched: { clip: 'pawn_launched' },
  scared: { clip: 'pawn_scaredHop' }, flee: { clip: 'pawn_flee' }, regroup: { clip: 'pawn_regroup', move: 'pawn_run' },
  rally: { clip: 'pawn_rally' }, broken: { clip: 'pawn_broken' }, abused: { clip: 'pawn_broken' }, dead: { clip: 'pawn_death' }
};

export const BUDGET = {
  targetFrameMs: 16.6, slowFrameMs: 19, fastFrameMs: 17, scaleMin: 0.5, scaleMax: 1,
  scaleStep: 0.05, downCooldown: 1.0, upCooldown: 2.5, sampleFrames: 30, maxSteps: 5, maxDrawCalls: 100
};

export const EFFECTS = {
  sparkCapacity: 320, dustCapacity: 120, smokeCapacity: 120, ringPool: 12, burstPool: 3, starPool: 48, inkPool: 16,
  arcPool: 8, arcFade: 0.14, damageNumberPool: 12, projCapacity: 24, petalCount: 160
};

// Sky: colour stops are read when the dome is built. Clouds: banks and their drift speeds (rad/s).
export const SKY = {
  zenith: 0x1f4fae, top: 0x3a78cc, horizon: 0xbfdcff, bottom: 0xffe9b8,
  sunDir: [-0.5, 0.42, 0.75], sunDistance: 330, sunSize: 170, sunRays: 14,
  banksNear: { count: 22, radius: 170, height: 12, size: 24, speed: 0.010 },
  banksFar: { count: 26, radius: 300, height: 40, size: 40, speed: 0.004 },
  ringCount: 5, ringRadius: [260, 340], ringOpacity: 0.16
};

// Floor: tile size, colour jitter, inlay bevel (metres) and the moving cloud shadow.
export const FLOOR = {
  tile: 8, jitter: 0.09, inlayWidth: 0.22, inlayBevel: 0.12, inlayHeight: 0.05,
  edgeDarken: 0.45, shadowSpeed: [0.6, 0.25], shadowOpacity: 0.28
};

// Walls and ceiling: panel fade band (metres from the focus point), faint base opacity.
export const WALLS = { panel: 3.5, fadeFar: 8, idleAlpha: 0.035, activeAlpha: 0.8 };

// Light motes drifting through the arena.
export const PETALS = { speed: 0.6, drift: 0.25, size: 0.55, spread: 70, height: 26 };

// Projectile looks, one InstancedMesh per type.
export const PROJECTILE_VISUALS = {
  arrow: { color: 0xf2e6b0, length: 1.2 },
  rocket: { color: 0xff8a3d, length: 0.9 },
  blaster: { color: 0x7de8ff, length: 0.7 },
  spell: { color: 0xc77dff, length: 0.5 },
  hex: { color: 0x1fbf6b, length: 0.8 },
  shot: { color: 0xf2f2f2, length: 0.4 }
};

// Spell name -> cast colour. Unknown spells use the default.
export const SPELL_COLORS = { buff: 0xffe066, weaken: 0xb35cff, bolt: 0xc77dff, hex: 0x7dffb0, default: 0xffe066 };

// Status ids -> aura colour and whether it reads as good (sparkle up) or bad (sparkle down).
export const STATUS_VISUALS = {
  buff: { color: COLORS.statusGold, good: true },
  invincible: { color: COLORS.statusGold, good: true },
  hasted: { color: COLORS.statusBlue, good: true },
  slow: { color: COLORS.statusPurple, good: false },
  weak: { color: COLORS.statusPurple, good: false },
  bleed: { color: COLORS.statusRed, good: false },
  antagonized: { color: COLORS.statusRed, good: true },
  default: { color: 0xffffff, good: true }
};
