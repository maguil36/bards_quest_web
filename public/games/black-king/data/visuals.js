// visuals.js: colours, camera, budget and clip names for the renderer. Edit here, not in render/.
// The renderer reads these at use time.

// ribbon: the swing trail. life (s of world time), base (0 grip to 1 tip: where the near edge sits),
// hot (white on the leading edge), taper (how far the near edge pulls in as it ages), style (blade | line | smear).
export const WEAPON_VISUALS = {
  whip: { color: 0xd9487a, radius: 3.0, arc: 200, ribbon: { life: 0.12, base: 0.5, hot: 1, taper: 0.9, style: 'line', crack: true } },
  polearm: { color: 0x7fb7ff, radius: 3.2, arc: 150, ribbon: { life: 0.2, base: 0.66, hot: 0.8, taper: 0.7, style: 'blade' } },
  dualKnife: { color: 0xf5f0a0, radius: 1.8, arc: 110, ribbon: { life: 0.1, base: 0.5, hot: 1, taper: 0.8, style: 'blade' } },
  rpg: { color: 0xff8a3d, radius: 2.6, arc: 90 },
  bow: { color: 0x8fe39a, radius: 2.2, arc: 60 },
  ballAndChain: { color: 0xb08cff, radius: 3.4, arc: 260, ribbon: { life: 0.14, base: 0.5, hot: 0.6, taper: 0.5, style: 'smear' } },
  axe: { color: 0xffd34d, radius: 2.8, arc: 120, ribbon: { life: 0.16, base: 0.5, hot: 0.7, taper: 0.4, style: 'blade' } }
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
  brokenPale: 0xf3d9ff,
  antagonized: 0xff3b3b,
  invincible: 0xffd34d,
  skyTop: 0x4aaef0,
  skyHorizon: 0xfbeed6,
  skyBottom: 0xfbe6c0,
  sun: 0xfff1d0,
  fog: 0xfbeed6,
  checkWarm: 0xf3e2b4,
  checkCool: 0x8fc3ea,
  edgeGlow: 0xffe08a,
  wallGold: 0xffd66b,
  islandStone: 0xd9cfe0,
  islandGrass: 0x9ccf7a,
  cloud: 0xffffff,
  cloudLit: 0xffffff,
  cloudShade: 0xb9d4f5,
  cloudLavender: 0xd5c8ef,
  skyZenith: 0x1d4fb0,
  sunHalo: 0xffe9a0,
  spiro: 0xffd76a,
  petal: 0xffb8d8,
  mote: 0xffe9a0,
  tileWarm: 0xf6e7c0,
  tileCool: 0xb4daf4,
  inlayGold: 0xffd45a,
  inlayHi: 0xfff4b8,
  wallPanel: 0xffe39a,
  castleLight: 0xfff6e0,
  castleGold: 0xffd76a,
  castleDark: 0x4b2f6b,
  castleBlack: 0x221a2e,
  terrainA: 0xf2dea6,
  terrainB: 0xa6d4ee,
  grassTint: 0xb8d98a,
  waterA: 0x7fd6f0,
  waterB: 0x3d9fd6,
  trunk: 0x9a7452,
  crownA: 0x7fc46e,
  crownB: 0xd9c46a,
  pennantGold: 0xffd76a,
  pennantPurple: 0x7a4cc0,
  kerb: 0xf7f3ea,
  emblemGold: 0xffd45a,
  visionBlue: 0x3f74c9,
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
  distance: 6.5, height: 1.4, pitch: 0.28, minPitch: -1.1, maxPitch: 0.9, floor: 0.35,   // floor: m the view stays above the ground, by moving in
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

// Enemy state -> clip. `move` replaces the state's clip while the enemy is moving. A list of clips: one is picked at random
// each time the state starts (each hit of a flinch counts). `landed`: after a launch, from the moment it is on the floor.
export const ENEMY_CLIPS = {
  idle: { clip: ['pawn_idle', 'pawn_idle2'], move: 'pawn_stalk' }, circle: { clip: ['pawn_idle', 'pawn_idle2'], move: 'pawn_stalk' },
  advance: { clip: 'pawn_idle', move: 'pawn_run' }, windup: { clip: 'pawn_idle' }, strike: { clip: 'pawn_idle' }, recover: { clip: 'pawn_idle' },
  flinch: { clip: ['pawn_flinch', 'pawn_flinch2', 'pawn_flinch3'] }, launched: { clip: ['pawn_launched', 'pawn_launched2'], landed: 'pawn_getUp' },
  scared: { clip: 'pawn_scaredHop' }, flee: { clip: ['pawn_flee', 'pawn_flee2'] }, regroup: { clip: 'pawn_regroup', move: 'pawn_run' },
  towed: { clip: 'pawn_towed' }, rally: { clip: 'pawn_rally' }, enraged: { clip: 'pawn_enraged' }, dazed: { clip: 'pawn_dazed' },
  confused: { clip: 'pawn_dazed', move: 'pawn_dazed' },
  broken: { clip: ['pawn_broken', 'pawn_broken2'] }, abused: { clip: 'pawn_broken' }, dead: { clip: ['pawn_death', 'pawn_death2', 'pawn_death3'] }
};

export const BUDGET = {
  targetFrameMs: 16.6, slowFrameMs: 19, fastFrameMs: 17, scaleMin: 0.5, scaleMax: 1,
  scaleStep: 0.05, downCooldown: 1.0, upCooldown: 2.5, sampleFrames: 30, maxSteps: 5, maxDrawCalls: 100
};

export const EFFECTS = {
  sparkCapacity: 320, dustCapacity: 120, smokeCapacity: 120, ringPool: 12, burstPool: 3, starPool: 48, inkPool: 16,
  arcPool: 8, arcFade: 0.14, damageNumberPool: 12, projCapacity: 24, petalCount: 160,
  ribbonSteps: [0.95, 0.55, 0.22] // comic two-step alpha for swing ribbons: solid, half, faint
};

// Sky: colour stops are read when the dome is built. Sky banks drift (rad/s). Arena clouds sit around the battlefield.
export const SKY = {
  zenith: 0x1d4fb0, top: 0x4aaef0, horizon: 0xfbeed6, bottom: 0xfbe6c0,
  sunDir: [-0.5, 0.42, 0.75], sunDistance: 330, sunSize: 170, sunRays: 14,
  // Clouds: how many, how far out, the band their flat bottoms sit in, width (metres), drift, and haze (0..1 toward the horizon).
  banksFar: { count: 17, radius: 400, low: 6, high: 60, size: 190, speed: 0.002, haze: 0.42 },
  banksNear: { count: 11, radius: 320, low: 50, high: 150, size: 170, speed: 0.005, haze: 0.12 },
  arenaClouds: { count: 9, rMin: 170, rMax: 215, low: 42, high: 92, size: 78 },
  visionCount: 6, visionSize: 0.26, visionPeriod: 8,   // visionSize: share of the cloud's width
  gateRadius: 230, gateHeight: 210, gateOpacity: 0.22, gateSpin: 0.0025,
  ringCount: 5, ringRadius: [260, 340], ringOpacity: 0.16
};

// Floor: tile size, colour jitter, inlay bevel (metres) and the moving cloud shadow.
export const FLOOR = {
  tile: 8, jitter: 0.09, inlayWidth: 0.22, inlayBevel: 0.12, inlayHeight: 0.05,
  edgeDarken: 0.45, shadowSpeed: [0.6, 0.25], shadowOpacity: 0.28,
  emblemSize: 22, emblemOpacity: 0.55, scuffs: 0.1, fresnel: 0.35, kerbHeight: 0.3, kerbWidth: 1.0
};

// Walls and ceiling: panel fade band (metres from the focus point), faint base opacity.
export const WALLS = { panel: 3.5, fadeFar: 8, idleAlpha: 0.02, activeAlpha: 0.5 };

// Light motes drifting through the arena.
export const PETALS = { speed: 0.5, drift: 0.2, size: 0.35, spread: 70, height: 26, count: 60 };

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
